import type { OpencodeSession, OpencodeSessionStatus } from "../../shared/opencode";
import {
  asObject,
  getSessionID,
  readDateString,
  readRecord,
  readString,
} from "../../shared/opencode";
import { formatRelativeTime } from "../../shared/relative-time";
import type { TaskSummaryVM } from "../../shared/view-models";
import { ServeHttpClient } from "./serve-http-client";

export class SessionRepository {
  private readonly sessions = new Map<string, OpencodeSession>();
  private readonly statuses = new Map<string, OpencodeSessionStatus>();

  constructor(private readonly httpClient: ServeHttpClient) {}

  async refresh(): Promise<void> {
    const [sessions, statusMap] = await Promise.all([
      this.httpClient.getJson<OpencodeSession[]>("/session"),
      this.httpClient.getJson<Record<string, OpencodeSessionStatus>>("/session/status"),
    ]);

    this.sessions.clear();
    for (const session of sessions ?? []) {
      const sessionID = getSessionID(session);
      if (sessionID) {
        this.sessions.set(sessionID, session);
      }
    }

    this.statuses.clear();
    for (const [sessionID, status] of Object.entries(statusMap ?? {})) {
      if (status === "idle" || status === "active" || status === "error") {
        this.statuses.set(sessionID, status);
      }
    }
  }

  async fetchSession(sessionID: string): Promise<OpencodeSession> {
    const session = await this.httpClient.getJson<OpencodeSession>(`/session/${sessionID}`);
    this.sessions.set(sessionID, session);
    return session;
  }

  async createSession(title?: string): Promise<OpencodeSession> {
    const body = title ? { title } : {};
    const session = await this.httpClient.postJson<OpencodeSession>("/session", body);
    const sessionID = getSessionID(session);
    if (sessionID) {
      this.sessions.set(sessionID, session);
      this.statuses.set(sessionID, "idle");
    }
    return session;
  }

  handleEvent(eventType: string, properties: Record<string, unknown>): boolean {
    if (eventType === "session.created" || eventType === "session.updated") {
      const session = extractSessionPayload(properties);
      const sessionID = getSessionID(session);
      if (sessionID) {
        this.sessions.set(sessionID, session);
        return true;
      }
    }

    if (eventType === "session.deleted") {
      const sessionID = readString(properties.sessionID) ?? readString(properties.id);
      if (sessionID) {
        this.sessions.delete(sessionID);
        this.statuses.delete(sessionID);
        return true;
      }
    }

    if (eventType === "session.status") {
      const sessionID = readString(properties.sessionID);
      const status = readString(properties.status);
      if (
        sessionID &&
        (status === "idle" || status === "active" || status === "error")
      ) {
        this.statuses.set(sessionID, status);
        return true;
      }
    }

    return false;
  }

  getSession(sessionID: string): OpencodeSession | null {
    return this.sessions.get(sessionID) ?? null;
  }

  getStatus(sessionID: string): OpencodeSessionStatus {
    return this.statuses.get(sessionID) ?? "idle";
  }

  getTaskSummaries(now = Date.now()): TaskSummaryVM[] {
    const summaries: TaskSummaryVM[] = [];
    for (const session of this.sessions.values()) {
      const sessionID = getSessionID(session);
      if (!sessionID) {
        continue;
      }

      const updatedAt = readDateString(
        session.updatedAt,
        session.updated_at,
        session.lastUpdatedAt,
        session.createdAt,
        session.created_at,
      );

      summaries.push({
        id: sessionID,
        title: getSessionTitle(session),
        relativeTime: formatRelativeTime(updatedAt, now),
        updatedAt,
        status: this.getStatus(sessionID),
      });
    }

    return summaries.sort((left, right) => {
      const leftTime = left.updatedAt ? Date.parse(left.updatedAt) : 0;
      const rightTime = right.updatedAt ? Date.parse(right.updatedAt) : 0;
      return rightTime - leftTime;
    });
  }
}

function extractSessionPayload(properties: Record<string, unknown>): OpencodeSession {
  const info = asObject(properties.info);
  const session = asObject(properties.session);
  if (Object.keys(info).length > 0) {
    return info;
  }
  if (Object.keys(session).length > 0) {
    return session;
  }
  return readRecord(properties);
}

export function getSessionTitle(session: OpencodeSession | null): string {
  if (!session) {
    return "未命名任務";
  }

  return (
    readString(session.title) ??
    readString(session.name) ??
    readString(session.summary) ??
    readString(asObject(session.info).title) ??
    "未命名任務"
  );
}
