export type RouteVM =
  | { kind: "home" }
  | { kind: "thread"; sessionID: string };

export type TaskSummaryVM = {
  id: string;
  title: string;
  relativeTime: string;
  updatedAt?: string;
  status: "idle" | "active" | "error";
};

export type ThreadHeaderVM = {
  sessionID: string;
  title: string;
  relativeTime: string;
  updatedAt?: string;
  status: "idle" | "active" | "error";
};

export type CodeBlockVM = {
  id: string;
  language: string;
  code: string;
};

export type MessageSegmentVM =
  | {
      kind: "text";
      id: string;
      text: string;
      html: string;
    }
  | {
      kind: "code";
      id: string;
      codeBlock: CodeBlockVM;
    };

export type MessageVM = {
  id: string;
  sessionID: string;
  role: "user" | "assistant" | "system";
  relativeTime: string;
  createdAt?: string;
  segments: MessageSegmentVM[];
  copyText: string;
};

export type ThreadVM = {
  header: ThreadHeaderVM | null;
  messages: MessageVM[];
  isLoaded: boolean;
};

export type ModelOptionVM = {
  id: string;
  providerID: string;
  modelID: string;
  label: string;
  description?: string;
  supportsReasoning: boolean;
};

export type ReasoningOptionVM = {
  id: string;
  label: string;
  disabled: boolean;
};

export type ComposerVM = {
  canSend: boolean;
  isStreaming: boolean;
  placeholder: string;
  modelOptions: ModelOptionVM[];
  reasoningOptions: ReasoningOptionVM[];
  currentModelID: string | null;
  currentReasoning: string | null;
};

export type BackendCapabilityVM = {
  supportsReasoningSelection: boolean;
  supportsQuestionFlow: boolean;
  supportsPermissionFlow: boolean;
  hasConfiguredModels: boolean;
};

export type BackendStatusVM = {
  state: "connecting" | "ready" | "error";
  projectPath: string | null;
  message: string | null;
};

export type PopupVM = {
  tasks: TaskSummaryVM[];
};

export type SyncStatePayload = {
  route: RouteVM;
  tasks: TaskSummaryVM[];
  thread: ThreadVM;
  composer: ComposerVM;
  popup: PopupVM;
  capabilities: BackendCapabilityVM;
  backend: BackendStatusVM;
};

export type BackendErrorPayload = {
  code:
    | "bootstrap_failed"
    | "workspace_mismatch"
    | "request_failed"
    | "sse_disconnected"
    | "unsupported_flow";
  message: string;
  retryable: boolean;
};
