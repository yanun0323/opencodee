import * as crypto from "node:crypto";
import * as vscode from "vscode";
import type { WebviewCommand } from "../shared/bridge-contract";
import { toBackendErrorPayload, BackendError } from "./services/backend-error";
import { CapabilityRegistry } from "./services/capability-registry";
import { ComponentViewModelMapper } from "./services/component-view-model-mapper";
import { ConfigRepository } from "./services/config-repository";
import { SessionRepository, getSessionTitle } from "./services/session-repository";
import { loadServeConnectionOptions, ServeHttpClient } from "./services/serve-http-client";
import { ServeEventSubscriber } from "./services/serve-event-subscriber";
import { ServeProcessManager } from "./services/serve-process-manager";
import { ThreadRepository } from "./services/thread-repository";
import type { BackendStatusVM, RouteVM } from "../shared/view-models";
import type { OpencodeEvent } from "../shared/opencode";
import { asObject, readString } from "../shared/opencode";

let panelController: OpenCodeePanelController | null = null;

export function activate(context: vscode.ExtensionContext): void {
  const command = vscode.commands.registerCommand("opencodee.openPanel", () => {
    if (!panelController) {
      panelController = new OpenCodeePanelController(context);
      context.subscriptions.push(panelController);
    }

    panelController.reveal();
  });

  context.subscriptions.push(command);
}

export function deactivate(): void {
  panelController?.dispose();
  panelController = null;
}

class OpenCodeePanelController implements vscode.Disposable {
  private readonly output = vscode.window.createOutputChannel("OpenCodee");
  private readonly connectionOptions = loadServeConnectionOptions();
  private readonly httpClient = new ServeHttpClient(this.connectionOptions);
  private readonly processManager = new ServeProcessManager(
    this.output,
    vscode.workspace
      .getConfiguration("opencodee")
      .get<string>("server.command", "opencode"),
    this.connectionOptions,
  );
  private readonly capabilityRegistry = new CapabilityRegistry();
  private readonly sessionRepository = new SessionRepository(this.httpClient);
  private readonly threadRepository = new ThreadRepository(this.httpClient);
  private readonly configRepository = new ConfigRepository(
    this.httpClient,
    this.capabilityRegistry,
  );
  private readonly mapper = new ComponentViewModelMapper(
    this.sessionRepository,
    this.threadRepository,
    this.configRepository,
    this.capabilityRegistry,
  );
  private readonly eventSubscriber = new ServeEventSubscriber(this.httpClient, this.output);

  private readonly panel: vscode.WebviewPanel;
  private route: RouteVM = { kind: "home" };
  private backend: BackendStatusVM = {
    state: "connecting",
    projectPath: null,
    message: "正在初始化 backend...",
  };
  private bootstrapped = false;
  private syncing = false;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.panel = vscode.window.createWebviewPanel(
      "opencodee.panel",
      "OpenCodee",
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(context.extensionUri, "dist"),
          vscode.Uri.joinPath(context.extensionUri, "design"),
        ],
      },
    );

    this.panel.webview.html = this.getHtml(this.panel.webview);
    this.panel.onDidDispose(() => this.dispose());
    this.panel.webview.onDidReceiveMessage((message: unknown) => {
      void this.handleCommand(message as WebviewCommand);
    });
  }

  reveal(): void {
    this.panel.reveal(vscode.ViewColumn.Beside);
  }

  dispose(): void {
    void this.eventSubscriber.stop();
    this.processManager.dispose();
    this.output.dispose();
    if (panelController === this) {
      panelController = null;
    }
  }

  private async handleCommand(command: WebviewCommand): Promise<void> {
    switch (command.type) {
      case "bootstrap":
        await this.bootstrap();
        return;
      case "openThread":
        await this.openThread(command.sessionID);
        return;
      case "returnHome":
        this.route = { kind: "home" };
        await this.syncState();
        return;
      case "createThreadAndSend":
        await this.createThreadAndSend(command.text, command.selectedModelID, command.selectedReasoning);
        return;
      case "sendMessage":
        await this.sendMessage(command.sessionID, command.text, command.selectedModelID, command.selectedReasoning);
        return;
      case "copyText":
        await vscode.env.clipboard.writeText(command.text);
        return;
      case "openHistoryPopup":
      case "filterHistory":
      case "selectModel":
      case "selectReasoning":
        await this.syncState();
        return;
      default:
        return;
    }
  }

  private async bootstrap(): Promise<void> {
    if (this.bootstrapped) {
      await this.syncState();
      return;
    }

    try {
      this.backend = {
        state: "connecting",
        projectPath: null,
        message: "正在啟動 opencode serve...",
      };
      await this.syncState();

      await this.processManager.ensureServer(this.httpClient);
      await this.httpClient.getJson("/global/health");

      const currentProject = await this.httpClient.getJson<Record<string, unknown>>(
        "/project/current",
      );
      const projectPath = getProjectPath(currentProject);
      this.validateWorkspacePath(projectPath);
      this.backend.projectPath = projectPath;

      await Promise.all([
        this.configRepository.refresh(),
        this.sessionRepository.refresh(),
      ]);

      this.eventSubscriber.start({
        onEvent: (event) => this.handleServerEvent(event),
        onDisconnect: (error) => {
          this.backend = {
            ...this.backend,
            state: "error",
            message: "事件串流已中斷，正在嘗試重新連線。",
          };
          this.showError(error);
          void this.syncState();
        },
      });

      this.backend = {
        state: "ready",
        projectPath,
        message: null,
      };
      this.bootstrapped = true;
      await this.syncState();
    } catch (error) {
      this.backend = {
        state: "error",
        projectPath: null,
        message: error instanceof Error ? error.message : "Bootstrap failed",
      };
      this.showError(error);
      await this.syncState();
    }
  }

  private async openThread(sessionID: string): Promise<void> {
    try {
      await this.ensureBootstrapped();
      await Promise.all([
        this.sessionRepository.fetchSession(sessionID),
        this.threadRepository.hydrate(sessionID),
      ]);
      this.route = { kind: "thread", sessionID };
      await this.syncState();
    } catch (error) {
      this.showError(error);
    }
  }

  private async createThreadAndSend(
    text: string,
    selectedModelID?: string,
    selectedReasoning?: string,
  ): Promise<void> {
    try {
      await this.ensureBootstrapped();
      await this.configRepository.applySelection({ selectedModelID, selectedReasoning });
      const title = text.trim().slice(0, 80);
      const session = await this.sessionRepository.createSession(title);
      const sessionID = readString(asObject(session).id);
      if (!sessionID) {
        throw new BackendError("request_failed", "Server did not return a session ID.");
      }

      this.route = { kind: "thread", sessionID };
      await this.sessionRepository.fetchSession(sessionID);
      await this.syncState();
      await this.sendMessage(sessionID, text, selectedModelID, selectedReasoning);
    } catch (error) {
      this.showError(error);
    }
  }

  private async sendMessage(
    sessionID: string,
    text: string,
    selectedModelID?: string,
    selectedReasoning?: string,
  ): Promise<void> {
    try {
      await this.ensureBootstrapped();
      await this.configRepository.applySelection({ selectedModelID, selectedReasoning });
      this.route = { kind: "thread", sessionID };
      await this.syncState();

      void this.httpClient
        .postJson(`/session/${sessionID}/message`, {
          text,
          parts: [{ type: "text", text }],
        })
        .then(async () => {
          await this.sessionRepository.fetchSession(sessionID);
          await this.threadRepository.hydrate(sessionID);
          await this.syncState();
        })
        .catch((error) => {
          this.showError(error);
          void this.syncState();
        });
    } catch (error) {
      this.showError(error);
    }
  }

  private async handleServerEvent(event: OpencodeEvent): Promise<void> {
    if (event.type === "server.connected") {
      this.backend = {
        ...this.backend,
        state: "ready",
        message: null,
      };
      await this.syncState();
      return;
    }

    if (event.type === "question.asked" || event.type === "permission.asked") {
      this.showError(
        new BackendError(
          "unsupported_flow",
          "目前版本不支援互動式問題與權限回覆流程。",
          false,
        ),
      );
      return;
    }

    const properties = asObject(event.properties);
    const sessionChanged = this.sessionRepository.handleEvent(event.type, properties);
    const threadChanged = this.threadRepository.handleEvent(event.type, properties);

    if (event.type === "session.created" || event.type === "session.updated") {
      const sessionID =
        readString(properties.sessionID) ??
        readString(asObject(properties.info).id) ??
        readString(asObject(properties.session).id);
      if (sessionID && this.route.kind === "thread" && this.route.sessionID === sessionID) {
        await this.sessionRepository.fetchSession(sessionID);
      }
    }

    if (threadChanged || sessionChanged) {
      await this.syncState();
    }
  }

  private async syncState(): Promise<void> {
    if (this.syncing) {
      return;
    }

    this.syncing = true;
    try {
      const snapshot = this.mapper.buildSnapshot(this.route, this.backend);
      this.panel.webview.postMessage({
        type: "syncState",
        snapshot,
      });
    } finally {
      this.syncing = false;
    }
  }

  private showError(error: unknown): void {
    const payload = toBackendErrorPayload(error);
    this.backend = {
      ...this.backend,
      state: "error",
      message: payload.message,
    };
    this.panel.webview.postMessage({
      type: "showBackendError",
      error: payload,
    });
  }

  private async ensureBootstrapped(): Promise<void> {
    if (!this.bootstrapped) {
      await this.bootstrap();
    }
  }

  private validateWorkspacePath(projectPath: string | null): void {
    const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!workspacePath || !projectPath) {
      return;
    }

    const normalizedWorkspace = workspacePath.replace(/\/$/, "");
    const normalizedProject = projectPath.replace(/\/$/, "");
    if (normalizedWorkspace !== normalizedProject) {
      throw new BackendError(
        "workspace_mismatch",
        `opencode serve workspace mismatch. Expected ${normalizedWorkspace}, got ${normalizedProject}.`,
        false,
      );
    }
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = crypto.randomUUID().replaceAll("-", "");
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview", "main.js"),
    );
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview", "main.css"),
    );
    const iconVars = this.getIconCssVariables(webview);

    return `<!DOCTYPE html>
<html lang="zh-Hant">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src ${webview.cspSource} data:; connect-src 'none';"
    />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      :root {
        ${iconVars}
      }
    </style>
    <link rel="stylesheet" href="${styleUri}" />
    <title>OpenCodee</title>
  </head>
  <body>
    <div id="app"></div>
    <script nonce="${nonce}" src="${scriptUri}"></script>
  </body>
</html>`;
  }

  private getIconCssVariables(webview: vscode.Webview): string {
    const icons = [
      "history",
      "gearshape",
      "new",
      "arrow.left",
      "arrow.up.circle.fill",
      "plus",
      "chevron.down",
      "square.on.square",
      "magnifyingglass",
      "circle_50",
      "stop.circle.fill",
      "checkmark",
    ];

    return icons
      .map((iconName) => {
        const uri = webview.asWebviewUri(
          vscode.Uri.joinPath(this.context.extensionUri, "design", "icon", `${iconName}.svg`),
        );
        return `--icon-${iconName.replaceAll(".", "-")}: url("${uri}");`;
      })
      .join("\n");
  }
}

function getProjectPath(project: Record<string, unknown>): string | null {
  return (
    readString(project.path) ??
    readString(project.directory) ??
    readString(project.root) ??
    readString(project.cwd) ??
    null
  );
}
