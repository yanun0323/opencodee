import * as vscode from "vscode";
import { BackendError } from "./backend-error";

export type ServeConnectionOptions = {
  host: string;
  port: number;
  username: string;
  password: string;
  timeoutMs: number;
};

export class ServeHttpClient {
  constructor(private readonly options: ServeConnectionOptions) {}

  get baseUrl(): string {
    return `http://${this.options.host}:${this.options.port}`;
  }

  createHeaders(extra: HeadersInit = {}): Headers {
    const headers = new Headers(extra);
    headers.set("Accept", "application/json");

    if (this.options.password) {
      const encoded = Buffer.from(
        `${this.options.username}:${this.options.password}`,
      ).toString("base64");
      headers.set("Authorization", `Basic ${encoded}`);
    }

    return headers;
  }

  createEventHeaders(): Headers {
    return this.createHeaders({
      Accept: "text/event-stream",
      "Cache-Control": "no-cache",
    });
  }

  async getJson<T>(path: string): Promise<T> {
    return this.requestJson<T>("GET", path);
  }

  async postJson<T>(path: string, body?: unknown): Promise<T> {
    return this.requestJson<T>("POST", path, body);
  }

  async patchJson<T>(path: string, body: unknown): Promise<T> {
    return this.requestJson<T>("PATCH", path, body);
  }

  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs);

    try {
      const response = await globalThis.fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: this.createHeaders(init.headers),
        signal: controller.signal,
      });
      return response;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new BackendError("request_failed", `Request timed out: ${path}`, true, {
          cause: error,
        });
      }

      throw new BackendError("request_failed", `Request failed: ${path}`, true, {
        cause: error instanceof Error ? error : undefined,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  private async requestJson<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown,
  ): Promise<T> {
    const response = await this.fetch(path, {
      method,
      headers: body
        ? {
            "Content-Type": "application/json",
          }
        : undefined,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!response.ok) {
      const message = await response.text();
      throw new BackendError(
        "request_failed",
        `HTTP ${response.status} for ${path}: ${message || response.statusText}`,
        response.status >= 500,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    if (!text) {
      return undefined as T;
    }

    try {
      return JSON.parse(text) as T;
    } catch (error) {
      throw new BackendError("request_failed", `Invalid JSON from ${path}`, false, {
        cause: error instanceof Error ? error : undefined,
      });
    }
  }
}

export function loadServeConnectionOptions(): ServeConnectionOptions {
  const config = vscode.workspace.getConfiguration("opencodee");
  return {
    host: config.get<string>("server.host", "127.0.0.1"),
    port: config.get<number>("server.port", 4096),
    username: config.get<string>("server.username", "opencode"),
    password: config.get<string>("server.password", ""),
    timeoutMs: 15_000,
  };
}
