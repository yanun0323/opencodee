import { describe, expect, test } from "bun:test";
import { parseMarkdownSegments } from "../src/shared/markdown";

describe("parseMarkdownSegments", () => {
  test("splits text and fenced code", () => {
    const segments = parseMarkdownSegments("Hello\n```ts\nconst x = 1;\n```\nBye");
    expect(segments).toHaveLength(3);
    expect(segments[0]?.kind).toBe("text");
    expect(segments[1]?.kind).toBe("code");
    if (segments[1]?.kind === "code") {
      expect(segments[1].language).toBe("ts");
      expect(segments[1].code).toContain("const x = 1;");
    }
  });
});
