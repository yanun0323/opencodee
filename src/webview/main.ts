import "./styles.css";

import type {
  BackendErrorPayload,
  MessageVM,
  RouteVM,
  SyncStatePayload,
  TaskSummaryVM,
} from "../shared/view-models";
import type { HostEvent, WebviewCommand } from "../shared/bridge-contract";

declare function acquireVsCodeApi(): {
  postMessage(message: WebviewCommand): void;
};

type LocalState = {
  snapshot: SyncStatePayload | null;
  error: BackendErrorPayload | null;
  homeDraft: string;
  threadDrafts: Map<string, string>;
  historyOpen: boolean;
  historyQuery: string;
  modelPopupOpen: boolean;
  reasoningPopupOpen: boolean;
  selectedModelID: string | null;
  selectedReasoning: string | null;
  copiedKey: string | null;
};

class OpenCodeeWebviewApp {
  private readonly vscode = acquireVsCodeApi();
  private readonly root: HTMLElement;
  private readonly state: LocalState = {
    snapshot: null,
    error: null,
    homeDraft: "",
    threadDrafts: new Map(),
    historyOpen: false,
    historyQuery: "",
    modelPopupOpen: false,
    reasoningPopupOpen: false,
    selectedModelID: null,
    selectedReasoning: null,
    copiedKey: null,
  };

  constructor(root: HTMLElement) {
    this.root = root;
    window.addEventListener("message", (event: MessageEvent<HostEvent>) => {
      this.handleHostEvent(event.data);
    });

    this.post({ type: "bootstrap" });
    this.render();
  }

  private handleHostEvent(event: HostEvent): void {
    if (event.type === "syncState") {
      this.state.snapshot = event.snapshot;
      this.state.selectedModelID = syncSelectedModel(
        this.state.selectedModelID,
        event.snapshot,
      );
      this.state.selectedReasoning = syncSelectedReasoning(
        this.state.selectedReasoning,
        event.snapshot,
      );
      this.render();
      return;
    }

    this.state.error = event.error;
    this.render();
  }

  private render(): void {
    const snapshot = this.state.snapshot;
    if (!snapshot) {
      this.root.innerHTML = `
        <div class="vstack app-root" fill>
          <div class="loading-view">Loading OpenCodee...</div>
        </div>
      `;
      return;
    }

    const activeDraft = this.getActiveDraft(snapshot.route);
    const popupTasks = filterTasks(snapshot.popup.tasks, this.state.historyQuery);
    const selectedModelID = this.state.selectedModelID ?? snapshot.composer.currentModelID;
    const selectedModel =
      snapshot.composer.modelOptions.find((option) => option.id === selectedModelID) ??
      snapshot.composer.modelOptions[0] ??
      null;
    const selectedReasoning =
      this.state.selectedReasoning ?? snapshot.composer.currentReasoning ?? "high";
    const canSend = snapshot.composer.canSend && activeDraft.trim().length > 0;

    this.root.innerHTML = `
      <div class="vstack app-root ${snapshot.route.kind === "thread" ? "is-thread" : ""}" fill>
        ${this.renderError()}
        <header class="min-w-panel hstack" alignment="center">
          <div class="zstack header-title-stack">
            <div id="back-homepage" class="tab-next hstack" alignment="center" spacing="s" fill>
              <label class="hovered back-button" data-action="return-home">
                <div class="svg svg-hover-highlight icon-arrow-left" style="height:9px; width:9px;"></div>
              </label>

              <span>${escapeHtml(snapshot.thread.header?.title ?? "OpenCodee")}</span>
            </div>

            <div class="tab-previous hstack" alignment="center" fill>
              <span>Tasks</span>
            </div>
          </div>

          <div class="spacer"></div>

          <section class="header-toolbar hstack" alignment="bottom" spacing="s" style="min-width: 90px;">
            <a class="header-toolbar-button hint-trigger" data-action="toggle-history">
              <div class="svg icon-history" style="height:14px; width:16px;"></div>
              <div class="hint" style="top: 25px; right: -40px">
                <span>Task history</span>
              </div>
            </a>

            <div id="popup:history" class="min-w-panel popup vstack popup-history ${this.state.historyOpen ? "popup-open" : ""}" alignment="leading" spacing="s" style="top: 30px; left: 0px; padding: 0 20px;" fill>
              <div class="vstack popup-panel" spacing="s" fill>
                <div class="hstack" alignment="top" style="padding: 0 8px;" fill>
                  <div style="position: relative; top: -1px;">
                    <div class="svg icon-search" style="height:13px; width:12px;"></div>
                  </div>
                  <input id="history-search" class="search-input" type="search" value="${escapeAttribute(
                    this.state.historyQuery,
                  )}" placeholder="Search recent tasks" />
                  <div class="spacer"></div>
                </div>
                <div class="divider"></div>

                <div class="vstack" style="max-height: 250px; overflow-y: auto;" fill>
                  ${
                    popupTasks.length > 0
                      ? popupTasks.map((task) => this.renderHistoryRow(task, true)).join("")
                      : `<div class="editor-toolbar-popup-row"><span>No matching tasks</span></div>`
                  }
                </div>
              </div>
            </div>

            <a class="header-toolbar-button hint-trigger">
              <div class="svg icon-gear" style="height:14px; width:16px;"></div>
              <div class="hint" style="top: 25px; right: -25px">
                <span>Settings</span>
              </div>
            </a>

            <a class="header-toolbar-button hint-trigger" style="top: 0.5px" data-action="new-chat">
              <div class="svg icon-new" style="height:16px; width:16px;"></div>
              <div class="hint" style="top: 25px; right: -10px">
                <span>New chat</span>
              </div>
            </a>
          </section>
        </header>

        <section class="min-w-panel tab-previous content-homepage">
          <div class="vstack content-history" fill>
            ${
              snapshot.tasks.length > 0
                ? snapshot.tasks.map((task) => this.renderHistoryRow(task, false)).join("")
                : `<div class="content-history-row empty-row"><span>No tasks yet</span></div>`
            }

            <a class="view-all" data-action="toggle-history">
              <span>View all</span>
            </a>
          </div>
        </section>

        <section class="min-w-panel tab-next vstack thread-section" style="overflow-y: visible; padding-top: 30px;">
          ${this.renderThread(snapshot)}
          <div class="spacer"></div>
        </section>

        <footer class="vstack">
          <section class="min-w-panel editor">
            <div
              id="composer-input"
              contenteditable="true"
              class="editor-textarea"
              placeholder="Ask OpenCodee anything, @ to add files, / for commands, $ for skills"
            >${escapeHtml(activeDraft)}</div>

            <div class="editor-toolbar hstack" spacing="l" alignment="center">
              <a class="hstack editor-toolbar-item hint-trigger" spacing="s" alignment="center" style="padding: 9px;">
                <div><div class="svg icon-plus" style="height:12px; width:12px;"></div></div>
                <div class="hint" style="bottom: 35px; left: 0px">
                  <span>Add files and more</span>
                </div>
              </a>

              <div class="popup-anchor">
                <a class="hstack editor-toolbar-item hint-trigger" spacing="s" alignment="center" data-action="toggle-model-popup">
                  <span>${escapeHtml(selectedModel?.label ?? "No Model")}</span>
                  <div><div class="svg icon-chevron-down" style="height:6px; width:10px;"></div></div>
                  <div class="hint" style="bottom: 35px; left: -10px">
                    <span>Choose model</span>
                  </div>
                </a>
                <div class="popup popup-panel vstack ${this.state.modelPopupOpen ? "popup-open" : ""}" alignment="leading" spacing="s" style="bottom: 40px; min-width: 200px;">
                  <div style="padding: 0px 8px;">Model</div>
                  <div class="vstack" style="max-width: 100%;" fill>
                    ${snapshot.composer.modelOptions
                      .map((option) =>
                        this.renderModelRow(option.id, option.label, option.id === selectedModel?.id),
                      )
                      .join("")}
                  </div>
                </div>
              </div>

              <div class="popup-anchor">
                <a class="hstack editor-toolbar-item hint-trigger" spacing="s" alignment="center" data-action="toggle-reasoning-popup">
                  <span>${escapeHtml(toReasoningLabel(selectedReasoning))}</span>
                  <div><div class="svg icon-chevron-down" style="height:6px; width:10px;"></div></div>
                  <div class="hint" style="bottom: 35px; left: -50px">
                    <span>Select reasoning effort</span>
                  </div>
                </a>
                <div class="popup popup-panel vstack ${this.state.reasoningPopupOpen ? "popup-open" : ""}" alignment="leading" spacing="s" style="bottom: 40px; min-width: 120px;">
                  <div style="padding: 0px 8px;">Reasoning</div>
                  <div class="vstack">
                    ${snapshot.composer.reasoningOptions
                      .map((option) =>
                        this.renderReasoningRow(
                          option.id,
                          option.label,
                          option.id === selectedReasoning,
                          option.disabled,
                        ),
                      )
                      .join("")}
                  </div>
                </div>
              </div>

              <div class="spacer"></div>

              <a
                class="hstack hint-trigger ${canSend ? "" : "disabled-action"}"
                spacing="s"
                alignment="center"
                data-action="send"
              >
                <div>
                  <div class="svg ${snapshot.composer.isStreaming ? "icon-stop-fill" : "icon-send-fill"} send-icon"></div>
                </div>
                <div class="hint" style="bottom: 33px; right: -15px">
                  <span>${snapshot.composer.isStreaming ? "Busy" : "Send"}</span>
                </div>
              </a>
            </div>
          </section>

          <section class="min-w-panel footer-toolbar hstack">
            <div class="spacer"></div>

            <a class="hstack footer-toolbar-item hint-trigger" spacing="s" alignment="center">
              <div><div class="svg icon-gear" style="height:13px; width:14px;"></div></div>
              <span>Custom</span>
              <div><div class="svg icon-chevron-down" style="height:6px; width:14px;"></div></div>
              <div class="hint" style="bottom: 28px; right: -20px">
                <span>Change permissions</span>
              </div>
            </a>

            <div class="hstack footer-toolbar-item" spacing="s" alignment="center">
              <div><div class="svg icon-circle-50 usage-icon" style="height:13px; width:14px;"></div></div>
              <span>0%</span>
            </div>
          </section>
        </footer>
      </div>
    `;

    this.bindInteractions(snapshot.route);
  }

  private renderError(): string {
    if (!this.state.error) {
      return "";
    }

    return `
      <div class="popup-dev backend-error">
        <span>${escapeHtml(this.state.error.message)}</span>
        <a class="backend-error-action" data-action="retry">Retry</a>
      </div>
    `;
  }

  private renderHistoryRow(task: TaskSummaryVM, isPopup: boolean): string {
    return `
      <a class="hstack content-history-row" alignment="center" data-action="open-thread" data-session-id="${escapeAttribute(
        task.id,
      )}">
        <div><span>${escapeHtml(task.title)}</span></div>
        <div class="spacer"></div>
        <div><span>${escapeHtml(task.relativeTime)}</span></div>
      </a>
    `;
  }

  private renderThread(snapshot: SyncStatePayload): string {
    if (snapshot.route.kind !== "thread") {
      return "";
    }

    if (!snapshot.thread.isLoaded) {
      return `<div class="response-bubble-outline"><div class="hstack response-bubble" fill>Loading thread...</div></div>`;
    }

    if (snapshot.thread.messages.length === 0) {
      return `<div class="response-bubble-outline"><div class="hstack response-bubble" fill>No messages yet.</div></div>`;
    }

    return snapshot.thread.messages.map((message) => this.renderMessage(message)).join("");
  }

  private renderMessage(message: MessageVM): string {
    if (message.role === "user") {
      return `
        <div class="hstack chat-bubble-outline" fill>
          <div class="spacer"></div>
          <div class="mistack vstack" style="max-width: 75%;">
            <div class="chat-bubble">
              ${this.renderUserMessageText(message)}
            </div>
            <div class="hstack bubble-toolbar" alignment="center" spacing="s">
              <div class="spacer"></div>
              <div style="font-size: 11px; font-weight: 500;"><span>${escapeHtml(formatClockTime(message.createdAt) ?? message.relativeTime)}</span></div>
              <a class="hovered hint-trigger copy-action" data-action="copy" data-copy-key="message:${escapeAttribute(message.id)}" data-copy-text="${escapeAttribute(message.copyText)}">
                <div class="svg icon-copy" style="height:12px; width:11px;"></div>
                <div class="hint" style="bottom: 20px; right: -15px">
                  <span>${this.state.copiedKey === `message:${message.id}` ? "Copied" : "Copy"}</span>
                </div>
              </a>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="response-bubble-outline">
        ${message.segments
          .map((segment) => {
            if (segment.kind === "text") {
              return `
                <div class="hstack response-bubble" fill>
                  <span auto class="message-html">${segment.html}</span>
                </div>
              `;
            }

            return `
              <div class="codeblock">
                <div class="vstack">
                  <div class="hstack codeblock-header" alignment="center">
                    <span>${escapeHtml(segment.codeBlock.language || "code")}</span>
                    <div class="spacer"></div>
                    <a class="hovered hint-trigger code-copy-action" data-action="copy" data-copy-key="code:${escapeAttribute(segment.codeBlock.id)}" data-copy-text="${escapeAttribute(segment.codeBlock.code)}">
                      <div class="svg icon-copy" style="height:12px; width:11px;"></div>
                      <div class="hint" style="bottom: 25px; right: -15px">
                        <span>${this.state.copiedKey === `code:${segment.codeBlock.id}` ? "Copied" : "Copy code"}</span>
                      </div>
                    </a>
                  </div>
                  <span auto>${escapeHtml(segment.codeBlock.code)}</span>
                </div>
              </div>
            `;
          })
          .join("")}

        <div class="hstack bubble-toolbar" alignment="center" spacing="s">
          <a class="hovered hint-trigger copy-action" data-action="copy" data-copy-key="message:${escapeAttribute(message.id)}" data-copy-text="${escapeAttribute(message.copyText)}">
            <div class="svg icon-copy" style="height:12px; width:11px;"></div>
            <div class="hint" style="bottom: 20px; right: -15px">
              <span>${this.state.copiedKey === `message:${message.id}` ? "Copied" : "Copy"}</span>
            </div>
          </a>
          <div style="font-size: 11px; font-weight: 500;"><span>${escapeHtml(formatClockTime(message.createdAt) ?? message.relativeTime)}</span></div>
          <div class="spacer"></div>
        </div>
      </div>
    `;
  }

  private renderUserMessageText(message: MessageVM): string {
    const firstText = message.segments.find((segment) => segment.kind === "text");
    if (firstText?.kind === "text") {
      return firstText.html;
    }
    return escapeHtml(message.copyText);
  }

  private renderModelRow(modelID: string, label: string, selected: boolean): string {
    return `
      <a class="editor-toolbar-popup-row hovered ${selected ? "hstack" : ""}" data-action="select-model" data-model-id="${escapeAttribute(
        modelID,
      )}">
        ${
          selected
            ? `
              <span>${escapeHtml(label)}</span>
              <div class="spacer"></div>
              <div><div class="svg icon-check" style="height:8px; width:8px;"></div></div>
            `
            : escapeHtml(label)
        }
      </a>
    `;
  }

  private renderReasoningRow(
    level: string,
    label: string,
    selected: boolean,
    disabled: boolean,
  ): string {
    return `
      <a
        class="editor-toolbar-popup-row hovered ${selected ? "hstack" : ""} ${disabled ? "disabled-row" : ""}"
        data-action="select-reasoning"
        data-reasoning="${escapeAttribute(level)}"
        data-disabled="${disabled ? "true" : "false"}"
      >
        ${
          selected
            ? `
              <span>${escapeHtml(toReasoningLabel(label))}</span>
              <div class="spacer"></div>
              <div><div class="svg icon-check" style="height:8px; width:8px;"></div></div>
            `
            : escapeHtml(toReasoningLabel(label))
        }
      </a>
    `;
  }

  private bindInteractions(route: RouteVM): void {
    document.addEventListener("click", this.handleDocumentClick, { once: true });

    this.root.querySelectorAll<HTMLElement>("[data-action]").forEach((element) => {
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        const target = event.currentTarget as HTMLElement;
        const action = target.dataset.action;

        switch (action) {
          case "toggle-history":
            this.state.historyOpen = !this.state.historyOpen;
            this.state.modelPopupOpen = false;
            this.state.reasoningPopupOpen = false;
            if (this.state.historyOpen) {
              this.post({ type: "openHistoryPopup" });
            }
            this.render();
            return;
          case "toggle-model-popup":
            this.state.modelPopupOpen = !this.state.modelPopupOpen;
            this.state.reasoningPopupOpen = false;
            this.state.historyOpen = false;
            this.render();
            return;
          case "toggle-reasoning-popup":
            this.state.reasoningPopupOpen = !this.state.reasoningPopupOpen;
            this.state.modelPopupOpen = false;
            this.state.historyOpen = false;
            this.render();
            return;
          case "open-thread": {
            const sessionID = target.dataset.sessionId;
            if (!sessionID) {
              return;
            }
            this.state.historyOpen = false;
            this.post({ type: "openThread", sessionID });
            return;
          }
          case "return-home":
          case "new-chat":
            this.state.historyOpen = false;
            this.state.modelPopupOpen = false;
            this.state.reasoningPopupOpen = false;
            this.post({ type: "returnHome" });
            return;
          case "send":
            this.sendCurrentDraft(route);
            return;
          case "copy": {
            const text = target.dataset.copyText ?? "";
            const key = target.dataset.copyKey ?? "";
            this.copyText(text, key);
            return;
          }
          case "retry":
            this.state.error = null;
            this.post({ type: "bootstrap" });
            this.render();
            return;
          case "select-model": {
            const modelID = target.dataset.modelId;
            if (!modelID) {
              return;
            }
            this.state.selectedModelID = modelID;
            this.state.modelPopupOpen = false;
            if (!this.isSelectedModelReasoningCapable(this.state.snapshot)) {
              this.state.selectedReasoning = this.state.snapshot?.composer.currentReasoning ?? "medium";
            }
            this.post({ type: "selectModel", modelID });
            this.render();
            return;
          }
          case "select-reasoning": {
            if (target.dataset.disabled === "true") {
              return;
            }
            const level = target.dataset.reasoning;
            if (!level) {
              return;
            }
            this.state.selectedReasoning = level;
            this.state.reasoningPopupOpen = false;
            this.post({ type: "selectReasoning", level });
            this.render();
            return;
          }
          default:
            return;
        }
      });
    });

    const historySearch = this.root.querySelector<HTMLInputElement>("#history-search");
    historySearch?.addEventListener("click", (event) => event.stopPropagation());
    historySearch?.addEventListener("input", (event) => {
      this.state.historyQuery = (event.target as HTMLInputElement).value;
      this.post({ type: "filterHistory", query: this.state.historyQuery });
      this.render();
    });

    const editor = this.root.querySelector<HTMLDivElement>("#composer-input");
    editor?.addEventListener("click", (event) => event.stopPropagation());
    editor?.addEventListener("input", (event) => {
      this.updateDraft(route, normalizeEditorValue((event.target as HTMLDivElement).innerText));
    });
    editor?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        this.sendCurrentDraft(route);
      }
    });
  }

  private readonly handleDocumentClick = (): void => {
    if (!this.state.historyOpen && !this.state.modelPopupOpen && !this.state.reasoningPopupOpen) {
      return;
    }

    this.state.historyOpen = false;
    this.state.modelPopupOpen = false;
    this.state.reasoningPopupOpen = false;
    this.render();
  };

  private sendCurrentDraft(route: RouteVM): void {
    const snapshot = this.state.snapshot;
    if (!snapshot || !snapshot.composer.canSend) {
      return;
    }

    const text = this.getActiveDraft(route).trimEnd();
    if (!text) {
      return;
    }

    if (route.kind === "home") {
      this.state.homeDraft = "";
      this.post({
        type: "createThreadAndSend",
        text,
        selectedModelID: this.state.selectedModelID ?? undefined,
        selectedReasoning: this.state.selectedReasoning ?? undefined,
      });
    } else {
      this.state.threadDrafts.set(route.sessionID, "");
      this.post({
        type: "sendMessage",
        sessionID: route.sessionID,
        text,
        selectedModelID: this.state.selectedModelID ?? undefined,
        selectedReasoning: this.state.selectedReasoning ?? undefined,
      });
    }

    this.render();
  }

  private updateDraft(route: RouteVM, value: string): void {
    if (route.kind === "home") {
      this.state.homeDraft = value;
      return;
    }

    this.state.threadDrafts.set(route.sessionID, value);
  }

  private getActiveDraft(route: RouteVM): string {
    if (route.kind === "home") {
      return this.state.homeDraft;
    }

    return this.state.threadDrafts.get(route.sessionID) ?? "";
  }

  private copyText(text: string, key: string): void {
    this.state.copiedKey = key;
    this.post({ type: "copyText", text });
    this.render();
    window.setTimeout(() => {
      if (this.state.copiedKey === key) {
        this.state.copiedKey = null;
        this.render();
      }
    }, 1_500);
  }

  private isSelectedModelReasoningCapable(snapshot: SyncStatePayload | null): boolean {
    if (!snapshot) {
      return false;
    }

    const selected = this.state.selectedModelID ?? snapshot.composer.currentModelID;
    return (
      snapshot.composer.modelOptions.find((option) => option.id === selected)
        ?.supportsReasoning ?? false
    );
  }

  private post(message: WebviewCommand): void {
    this.vscode.postMessage(message);
  }
}

function filterTasks(tasks: TaskSummaryVM[], query: string): TaskSummaryVM[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return tasks;
  }

  return tasks.filter((task) => task.title.toLowerCase().includes(normalized));
}

function syncSelectedModel(
  current: string | null,
  snapshot: SyncStatePayload,
): string | null {
  if (
    current &&
    snapshot.composer.modelOptions.some((option) => option.id === current)
  ) {
    return current;
  }

  return snapshot.composer.currentModelID;
}

function syncSelectedReasoning(
  current: string | null,
  snapshot: SyncStatePayload,
): string | null {
  if (
    current &&
    snapshot.composer.reasoningOptions.some((option) => option.id === current)
  ) {
    return current;
  }

  return snapshot.composer.currentReasoning;
}

function normalizeEditorValue(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\n{3,}/g, "\n\n");
}

function formatClockTime(input?: string): string | null {
  if (!input) {
    return null;
  }

  const date = new Date(input);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function toReasoningLabel(value: string): string {
  const normalized = value.toLowerCase();
  if (normalized === "low") {
    return "Low";
  }
  if (normalized === "medium") {
    return "Medium";
  }
  if (normalized === "high") {
    return "High";
  }
  if (normalized === "extra high" || normalized === "extra_high" || normalized === "xhigh") {
    return "Extra High";
  }
  return value;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttribute(input: string): string {
  return escapeHtml(input).replaceAll("\n", "&#10;");
}

const root = document.getElementById("app");
if (!root) {
  throw new Error("Missing root element");
}

new OpenCodeeWebviewApp(root);
