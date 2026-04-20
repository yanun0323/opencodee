function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export type ParsedMarkdownSegment =
  | {
      kind: "text";
      id: string;
      text: string;
      html: string;
    }
  | {
      kind: "code";
      id: string;
      language: string;
      code: string;
    };

function renderInline(text: string): string {
  const escaped = escapeHtml(text);
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br />");
}

export function parseMarkdownSegments(markdown: string): ParsedMarkdownSegment[] {
  const segments: ParsedMarkdownSegment[] = [];
  const pattern = /```([\w-]+)?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let segmentIndex = 0;

  while ((match = pattern.exec(markdown)) !== null) {
    const [source, language = "", code = ""] = match;
    const textChunk = markdown.slice(lastIndex, match.index);
    if (textChunk.trim().length > 0) {
      segments.push({
        kind: "text",
        id: `text-${segmentIndex++}`,
        text: textChunk,
        html: renderInline(textChunk),
      });
    }

    segments.push({
      kind: "code",
      id: `code-${segmentIndex++}`,
      language: language.trim(),
      code: code.replace(/\n$/, ""),
    });

    lastIndex = match.index + source.length;
  }

  const remainder = markdown.slice(lastIndex);
  if (remainder.trim().length > 0 || segments.length === 0) {
    segments.push({
      kind: "text",
      id: `text-${segmentIndex++}`,
      text: remainder,
      html: renderInline(remainder),
    });
  }

  return segments;
}
