import { formatRelativeTime } from "../../shared/relative-time";
import type {
  BackendStatusVM,
  ComposerVM,
  RouteVM,
  SyncStatePayload,
  ThreadHeaderVM,
} from "../../shared/view-models";
import { CapabilityRegistry } from "./capability-registry";
import { ConfigRepository } from "./config-repository";
import { SessionRepository, getSessionTitle } from "./session-repository";
import { ThreadRepository } from "./thread-repository";

export class ComponentViewModelMapper {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly threadRepository: ThreadRepository,
    private readonly configRepository: ConfigRepository,
    private readonly capabilityRegistry: CapabilityRegistry,
  ) {}

  buildSnapshot(route: RouteVM, backend: BackendStatusVM): SyncStatePayload {
    const tasks = this.sessionRepository.getTaskSummaries();
    const currentSessionID = route.kind === "thread" ? route.sessionID : null;
    const thread = this.threadRepository.getThread(currentSessionID);
    const session = currentSessionID
      ? this.sessionRepository.getSession(currentSessionID)
      : null;

    const header: ThreadHeaderVM | null = currentSessionID
      ? {
          sessionID: currentSessionID,
          title: getSessionTitle(session),
          relativeTime: formatRelativeTime(
            tasks.find((task) => task.id === currentSessionID)?.updatedAt,
          ),
          updatedAt: tasks.find((task) => task.id === currentSessionID)?.updatedAt,
          status: this.sessionRepository.getStatus(currentSessionID),
        }
      : null;

    thread.header = header;

    const modelOptions = this.configRepository.getModelOptions();
    const currentModelID = this.configRepository.getCurrentModelID();
    const capabilities = this.configRepository.getCapabilities();

    const composer: ComposerVM = {
      canSend:
        backend.state === "ready" &&
        (route.kind === "home" || this.sessionRepository.getStatus(route.sessionID) !== "active"),
      isStreaming:
        route.kind === "thread" &&
        this.sessionRepository.getStatus(route.sessionID) === "active",
      placeholder: "輸入訊息，或使用 Shift+Enter 換行",
      modelOptions,
      reasoningOptions: this.capabilityRegistry.getReasoningOptions(
        currentModelID,
        modelOptions,
      ),
      currentModelID,
      currentReasoning: this.configRepository.getCurrentReasoning(),
    };

    return {
      route,
      tasks,
      thread,
      composer,
      popup: {
        tasks,
      },
      capabilities,
      backend,
    };
  }
}
