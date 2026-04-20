import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import * as vscode from "vscode";
import { BackendError } from "./backend-error";
import type { ServeConnectionOptions } from "./serve-http-client";
import { ServeHttpClient } from "./serve-http-client";

export class ServeProcessManager implements vscode.Disposable {
  private process: ChildProcessWithoutNullStreams | null = null;
  private startedByExtension = false;

  constructor(
    private readonly output: vscode.OutputChannel,
    private readonly command: string,
    private readonly options: ServeConnectionOptions,
  ) {}

  async ensureServer(httpClient: ServeHttpClient): Promise<void> {
    const alreadyRunning = await this.isHealthy(httpClient);
    if (alreadyRunning) {
      return;
    }

    if (!this.process) {
      this.startProcess();
    }

    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if (await this.isHealthy(httpClient)) {
        return;
      }
      await sleep(500);
    }

    throw new BackendError(
      "bootstrap_failed",
      "Unable to start opencode serve on the configured host and port.",
      true,
    );
  }

  dispose(): void {
    if (this.process && this.startedByExtension) {
      this.process.kill();
    }
    this.process = null;
  }

  private startProcess(): void {
    this.output.appendLine(
      `Starting opencode serve: ${this.command} serve --hostname ${this.options.host} --port ${this.options.port}`,
    );

    this.process = spawn(
      this.command,
      ["serve", "--hostname", this.options.host, "--port", String(this.options.port)],
      {
        env: process.env,
      },
    );
    this.startedByExtension = true;

    this.process.stdout.on("data", (chunk) => {
      this.output.append(chunk.toString());
    });

    this.process.stderr.on("data", (chunk) => {
      this.output.append(chunk.toString());
    });

    this.process.on("exit", (code, signal) => {
      this.output.appendLine(`opencode serve exited with code=${code ?? "null"} signal=${signal ?? "null"}`);
      this.process = null;
    });

    this.process.on("error", (error) => {
      this.output.appendLine(`Failed to start opencode serve: ${error.message}`);
    });
  }

  private async isHealthy(httpClient: ServeHttpClient): Promise<boolean> {
    try {
      const response = await httpClient.getJson<{ healthy?: boolean }>("/global/health");
      return response?.healthy === true;
    } catch {
      return false;
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
