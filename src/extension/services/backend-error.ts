import type { BackendErrorPayload } from "../../shared/view-models";

export class BackendError extends Error {
  readonly code: BackendErrorPayload["code"];
  readonly retryable: boolean;

  constructor(
    code: BackendErrorPayload["code"],
    message: string,
    retryable = false,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "BackendError";
    this.code = code;
    this.retryable = retryable;
  }
}

export function toBackendErrorPayload(error: unknown): BackendErrorPayload {
  if (error instanceof BackendError) {
    return {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
    };
  }

  if (error instanceof Error) {
    return {
      code: "request_failed",
      message: error.message,
      retryable: true,
    };
  }

  return {
    code: "request_failed",
    message: "Unknown backend error",
    retryable: true,
  };
}
