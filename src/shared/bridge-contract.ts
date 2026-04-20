import type { BackendErrorPayload, SyncStatePayload } from "./view-models";

export type BootstrapCommand = { type: "bootstrap" };

export type OpenThreadCommand = {
  type: "openThread";
  sessionID: string;
};

export type CreateThreadAndSendCommand = {
  type: "createThreadAndSend";
  text: string;
  selectedModelID?: string;
  selectedReasoning?: string;
};

export type SendMessageCommand = {
  type: "sendMessage";
  sessionID: string;
  text: string;
  selectedModelID?: string;
  selectedReasoning?: string;
};

export type ReturnHomeCommand = { type: "returnHome" };

export type OpenHistoryPopupCommand = { type: "openHistoryPopup" };

export type FilterHistoryCommand = {
  type: "filterHistory";
  query: string;
};

export type SelectModelCommand = {
  type: "selectModel";
  modelID: string;
};

export type SelectReasoningCommand = {
  type: "selectReasoning";
  level: string;
};

export type CopyTextCommand = {
  type: "copyText";
  text: string;
};

export type WebviewCommand =
  | BootstrapCommand
  | OpenThreadCommand
  | CreateThreadAndSendCommand
  | SendMessageCommand
  | ReturnHomeCommand
  | OpenHistoryPopupCommand
  | FilterHistoryCommand
  | SelectModelCommand
  | SelectReasoningCommand
  | CopyTextCommand;

export type SyncStateEvent = {
  type: "syncState";
  snapshot: SyncStatePayload;
};

export type ShowBackendErrorEvent = {
  type: "showBackendError";
  error: BackendErrorPayload;
};

export type HostEvent = SyncStateEvent | ShowBackendErrorEvent;
