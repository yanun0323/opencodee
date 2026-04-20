import * as vscode from "vscode";
import { BackendError } from "./backend-error";
import { ServeHttpClient } from "./serve-http-client";
import type { OpencodeEvent } from "../../shared/opencode";

type EventHandlers = {
  onEvent: (event: OpencodeEvent) => Promise<void> | void;
  onDisconnect: (error: BackendError) => void;
};

export class ServeEventSubscriber implements vscode.Disposable {
  private abortController: AbortController | null = null;
  private loopPromise: Promise<void> | null = null;
  private disposed = false;

  constructor(
    private readonly httpClient: ServeHttpClient,
    private readonly output: vscode.OutputChannel,
  ) {}

  start(handlers: EventHandlers): void {
    if (this.loopPromise) {
      return;
    }

    this.abortController = new AbortController();
    this.loopPromise = this.connectLoop(this.abortController.signal, handlers);
  }

  async stop(): Promise<void> {
    this.abortController?.abort();
    await this.loopPromise?.catch(() => undefined);
    this.abortController = null;
    this.loopPromise = null;
  }

  dispose(): void {
    this.disposed = true;
    void this.stop();
  }

  private async connectLoop(signal: AbortSignal, handlers: EventHandlers): Promise<void> {
    while (!signal.aborted && !this.disposed) {
      try {
        await this.consumeStream(signal, handlers.onEvent);
      } catch (error) {
        if (signal.aborted || this.disposed) {
          break;
        }

        const backendError =
          error instanceof BackendError
            ? error
            : new BackendError("sse_disconnected", "Event stream disconnected.", true, {
                cause: error instanceof Error ? error : undefined,
              });
        handlers.onDisconnect(backendError);
        await sleep(1_500);
      }
    }
  }

  private async consumeStream(
    signal: AbortSignal,
    onEvent: EventHandlers["onEvent"],
  ): Promise<void> {
    this.output.appendLine("Connecting to opencode event stream...");

    const response = await globalThis.fetch(`${this.httpClient.baseUrl}/event`, {
      method: "GET",
      headers: this.httpClient.createEventHeaders(),
      signal,
    });

    if (!response.ok || !response.body) {
      throw new BackendError(
        "sse_disconnected",
        `Unable to establish event stream: ${response.status} ${response.statusText}`,
        true,
      );
    }

    const decoder = new TextDecoder();
    let buffer = "";

    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      let boundaryIndex = buffer.indexOf("\n\n");
      while (boundaryIndex >= 0) {
        const frame = buffer.slice(0, boundaryIndex);
        buffer = buffer.slice(boundaryIndex + 2);
        const event = parseSseFrame(frame);
        if (event) {
          await onEvent(event);
        }
        boundaryIndex = buffer.indexOf("\n\n");
      }
    }

    throw new BackendError("sse_disconnected", "Event stream closed unexpectedly.", true);
  }
}

function parseSseFrame(frame: string): OpencodeEvent | null {
  const dataLines = frame
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .join("\n");

  if (!dataLines) {
    return null;
  }

  try {
    return JSON.parse(dataLines) as OpencodeEvent;
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
