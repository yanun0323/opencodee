export type JsonObject = Record<string, unknown>;

export type OpencodeSessionStatus = "idle" | "active" | "error";

export type OpencodeSession = JsonObject;

export type OpencodeMessageInfo = JsonObject;

export type OpencodePart = JsonObject;

export type OpencodeMessageEnvelope = {
  info: OpencodeMessageInfo;
  parts: OpencodePart[];
};

export type OpencodeConfigProviders = {
  providers?: JsonObject[];
  default?: Record<string, string>;
};

export type OpencodeEvent = {
  type: string;
  properties: JsonObject;
};

export function asObject(value: unknown): JsonObject {
  return value !== null && typeof value === "object" ? (value as JsonObject) : {};
}

export function readString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function readBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function readArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function readRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function readDateString(...candidates: unknown[]): string | undefined {
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length > 0) {
      return candidate;
    }
  }
  return undefined;
}

export function getSessionID(value: unknown): string | null {
  const object = asObject(value);
  return (
    readString(object.id) ??
    readString(object.sessionID) ??
    readString(asObject(object.info).sessionID) ??
    null
  );
}

export function getMessageID(value: unknown): string | null {
  const object = asObject(value);
  return readString(object.id) ?? readString(object.messageID) ?? null;
}
