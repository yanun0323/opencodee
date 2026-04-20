import type { OpencodeMessageEnvelope, OpencodeMessageInfo, OpencodePart } from "../../shared/opencode";
import {
  asObject,
  getMessageID,
  getSessionID,
  readArray,
  readDateString,
  readString,
} from "../../shared/opencode";
import { parseMarkdownSegments } from "../../shared/markdown";
import { formatRelativeTime } from "../../shared/relative-time";
import type { MessageVM, ThreadVM } from "../../shared/view-models";
import { ServeHttpClient } from "./serve-http-client";

type PartRecord = {
  id: string;
  type: string;
  text: string;
  raw: OpencodePart;
};

type MessageRecord = {
  id: string;
  sessionID: string;
  role: "user" | "assistant" | "system";
  createdAt?: string;
  info: OpencodeMessageInfo;
  parts: Map<string, PartRecord>;
};

type ThreadRecord = {
  sessionID: string;
  loaded: boolean;
  messages: Map<string, MessageRecord>;
  order: string[];
};

export class ThreadRepository {
  private readonly threads = new Map<string, ThreadRecord>();
  private readonly messageToSession = new Map<string, string>();

  constructor(private readonly httpClient: ServeHttpClient) {}

  async hydrate(sessionID: string): Promise<void> {
    const response = await this.httpClient.getJson<OpencodeMessageEnvelope[]>(
      `/session/${sessionID}/message`,
    );
    const thread = this.ensureThread(sessionID);
    thread.messages.clear();
    thread.order = [];

    for (const envelope of response ?? []) {
      this.upsertEnvelope(envelope);
    }

    thread.loaded = true;
  }

  handleEvent(eventType: string, properties: Record<string, unknown>): boolean {
    if (eventType === "message.updated") {
      const info = asObject(properties.info);
      if (Object.keys(info).length === 0) {
        return false;
      }
      this.upsertMessageInfo(info);
      return true;
    }

    if (eventType === "message.part.updated") {
      const part = asObject(properties.part);
      if (Object.keys(part).length === 0) {
        return false;
      }
      this.upsertPart(part, readString(properties.delta));
      return true;
    }

    if (eventType === "message.part.removed") {
      const sessionID = readString(properties.sessionID);
      const messageID = readString(properties.messageID);
      const partID = readString(properties.partID) ?? readString(asObject(properties.part).id);
      if (sessionID && messageID && partID) {
        this.ensureThread(sessionID).messages.get(messageID)?.parts.delete(partID);
        return true;
      }
    }

    if (eventType === "message.removed") {
      const sessionID = readString(properties.sessionID);
      const messageID = readString(properties.messageID);
      if (sessionID && messageID) {
        const thread = this.ensureThread(sessionID);
        thread.messages.delete(messageID);
        thread.order = thread.order.filter((id) => id !== messageID);
        this.messageToSession.delete(messageID);
        return true;
      }
    }

    return false;
  }

  getThread(sessionID: string | null, now = Date.now()): ThreadVM {
    if (!sessionID) {
      return {
        header: null,
        messages: [],
        isLoaded: false,
      };
    }

    const thread = this.ensureThread(sessionID);
    return {
      header: null,
      messages: thread.order
        .map((messageID) => thread.messages.get(messageID))
        .filter((message): message is MessageRecord => message !== undefined)
        .map((message) => this.toMessageVM(message, now)),
      isLoaded: thread.loaded,
    };
  }

  private ensureThread(sessionID: string): ThreadRecord {
    let thread = this.threads.get(sessionID);
    if (!thread) {
      thread = {
        sessionID,
        loaded: false,
        messages: new Map(),
        order: [],
      };
      this.threads.set(sessionID, thread);
    }
    return thread;
  }

  private upsertEnvelope(envelope: OpencodeMessageEnvelope): void {
    const info = asObject(envelope.info);
    const parts = readArray(envelope.parts).map((part) => asObject(part));
    const message = this.upsertMessageInfo(info);
    if (!message) {
      return;
    }

    for (const part of parts) {
      this.upsertPart(part, null);
    }
  }

  private upsertMessageInfo(info: OpencodeMessageInfo): MessageRecord | null {
    const messageID = getMessageID(info);
    const sessionID =
      getSessionID(info) ??
      readString(asObject(info.session).id) ??
      readString(asObject(info.session).sessionID);
    if (!messageID || !sessionID) {
      return null;
    }

    const thread = this.ensureThread(sessionID);
    let message = thread.messages.get(messageID);
    if (!message) {
      message = {
        id: messageID,
        sessionID,
        role: getMessageRole(info),
        createdAt: readDateString(info.createdAt, info.created_at, info.updatedAt),
        info,
        parts: new Map(),
      };
      thread.messages.set(messageID, message);
      thread.order.push(messageID);
    } else {
      message.role = getMessageRole(info);
      message.createdAt = readDateString(
        info.createdAt,
        info.created_at,
        info.updatedAt,
        message.createdAt,
      );
      message.info = info;
    }

    this.messageToSession.set(messageID, sessionID);
    return message;
  }

  private upsertPart(part: OpencodePart, delta: string | null): void {
    const messageID = getMessageID(part) ?? readString(part.messageID);
    const sessionID = getSessionID(part) ?? (messageID ? this.messageToSession.get(messageID) ?? null : null);
    if (!messageID || !sessionID) {
      return;
    }

    const thread = this.ensureThread(sessionID);
    const message =
      thread.messages.get(messageID) ??
      this.upsertMessageInfo({
        id: messageID,
        sessionID,
        role: "assistant",
      });
    if (!message) {
      return;
    }

    const partID = readString(part.id) ?? `${messageID}-part-${message.parts.size}`;
    const current = message.parts.get(partID);
    const nextText = extractPartText(part) ?? (current?.text ?? "") + (delta ?? "");

    message.parts.set(partID, {
      id: partID,
      type: readString(part.type) ?? "unknown",
      text: nextText,
      raw: part,
    });
  }

  private toMessageVM(message: MessageRecord, now: number): MessageVM {
    const plainText = [...message.parts.values()]
      .map((part) => part.text)
      .filter((value) => value.length > 0)
      .join("\n");

    const fallback = extractInfoText(message.info);
    const content = plainText || fallback;
    const segments = parseMarkdownSegments(content).map((segment) => {
      if (segment.kind === "text") {
        return segment;
      }

      return {
        kind: "code" as const,
        id: segment.id,
        codeBlock: {
          id: segment.id,
          language: segment.language,
          code: segment.code,
        },
      };
    });

    return {
      id: message.id,
      sessionID: message.sessionID,
      role: message.role,
      relativeTime: formatRelativeTime(message.createdAt, now),
      createdAt: message.createdAt,
      segments,
      copyText: content,
    };
  }
}

function getMessageRole(info: OpencodeMessageInfo): "user" | "assistant" | "system" {
  const role = readString(info.role) ?? readString(asObject(info.info).role);
  if (role === "assistant" || role === "system") {
    return role;
  }
  return "user";
}

function extractPartText(part: OpencodePart): string | null {
  return (
    readString(part.text) ??
    readString(part.delta) ??
    readString(part.content) ??
    readString(asObject(part.metadata).text) ??
    null
  );
}

function extractInfoText(info: OpencodeMessageInfo): string {
  const content = readArray(info.content);
  const textSegments = content
    .map((part) => asObject(part))
    .map((part) => readString(part.text))
    .filter((value): value is string => Boolean(value));

  return textSegments.join("\n");
}
