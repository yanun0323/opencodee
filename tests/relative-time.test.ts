import { describe, expect, test } from "bun:test";
import { formatRelativeTime } from "../src/shared/relative-time";

describe("formatRelativeTime", () => {
  test("formats minutes and hours", () => {
    const now = Date.parse("2026-04-20T12:00:00.000Z");
    expect(formatRelativeTime("2026-04-20T11:58:00.000Z", now)).toBe("2m");
    expect(formatRelativeTime("2026-04-20T10:00:00.000Z", now)).toBe("2h");
  });

  test("returns placeholder for invalid values", () => {
    expect(formatRelativeTime(undefined)).toBe("--");
    expect(formatRelativeTime("invalid")).toBe("--");
  });
});
