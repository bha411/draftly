import {
  EMPTY_TIPTAP_DOC,
  type TipTapDocument,
  type TipTapMark,
  type TipTapNode,
} from "./types";
import { MAX_TITLE_LENGTH } from "./validation";

function normalizeLineEndings(input: string): string {
  return input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function appendTextNode(
  nodes: TipTapNode[],
  text: string,
  activeMarks: TipTapMark[]
) {
  if (!text) return;
  const marksCopy = activeMarks.map((m) => ({ type: m.type }));
  const prev = nodes[nodes.length - 1];

  const prevSig = prev?.marks?.map((m) => m.type).sort().join(",") ?? "";
  const currSig = marksCopy.map((m) => m.type).sort().join(",");

  if (prev && prev.type === "text" && prevSig === currSig) {
    prev.text = `${prev.text ?? ""}${text}`;
    return;
  }

  const node: TipTapNode = { type: "text", text };
  if (marksCopy.length > 0) {
    node.marks = marksCopy;
  }
  nodes.push(node);
}

function findClosingDelimiter(
  text: string,
  fromIndex: number,
  delimiter: "**" | "*"
): number {
  let idx = fromIndex;
  while (idx < text.length) {
    if (delimiter === "**") {
      const found = text.indexOf("**", idx);
      return found;
    }
    const found = text.indexOf("*", idx);
    if (found === -1) return -1;
    // Skip `**` when looking for a single `*`, unless `***` closes both
    if (text.startsWith("**", found) && !text.startsWith("***", found)) {
      idx = found + 2;
      continue;
    }
    return found;
  }
  return -1;
}

function parseInlineSegment(
  text: string,
  activeMarks: TipTapMark[],
  out: TipTapNode[]
) {
  let i = 0;
  let plainBuffer = "";

  const flushPlain = () => {
    if (plainBuffer) {
      appendTextNode(out, plainBuffer, activeMarks);
      plainBuffer = "";
    }
  };

  while (i < text.length) {
    const hasBold = activeMarks.some((m) => m.type === "bold");
    const hasItalic = activeMarks.some((m) => m.type === "italic");

    // Handle `***bold+italic***` when neither mark is active yet
    if (text.startsWith("***", i) && !hasBold && !hasItalic) {
      const closeIdx = text.indexOf("***", i + 3);
      if (closeIdx > i + 3) {
        flushPlain();
        const inner = text.slice(i + 3, closeIdx);
        parseInlineSegment(
          inner,
          [...activeMarks, { type: "bold" }, { type: "italic" }],
          out
        );
        i = closeIdx + 3;
        continue;
      }
    }

    if (text.startsWith("**", i) && !hasBold) {
      const closeIdx = findClosingDelimiter(text, i + 2, "**");
      if (closeIdx > i + 2) {
        flushPlain();
        const inner = text.slice(i + 2, closeIdx);
        parseInlineSegment(inner, [...activeMarks, { type: "bold" }], out);
        i = closeIdx + 2;
        continue;
      }
    }

    if (text[i] === "*" && !text.startsWith("**", i) && !hasItalic) {
      const closeIdx = findClosingDelimiter(text, i + 1, "*");
      if (closeIdx > i + 1) {
        flushPlain();
        const inner = text.slice(i + 1, closeIdx);
        parseInlineSegment(inner, [...activeMarks, { type: "italic" }], out);
        i = closeIdx + 1;
        continue;
      }
    }

    plainBuffer += text[i];
    i += 1;
  }

  flushPlain();
}

export function parseInlineMarkdown(line: string): TipTapNode[] {
  const nodes: TipTapNode[] = [];
  parseInlineSegment(line, [], nodes);
  return nodes;
}

function makeParagraphNode(nodes: TipTapNode[]): TipTapNode {
  if (nodes.length === 0) {
    return { type: "paragraph" };
  }
  return { type: "paragraph", content: nodes };
}

export function parseTextToTipTap(rawText: string): TipTapDocument {
  const normalized = normalizeLineEndings(rawText);
  const lines = normalized.split("\n");
  const blocks: TipTapNode[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const joined = paragraphLines.join("\n").trim();
    if (joined) {
      blocks.push({
        type: "paragraph",
        content: [{ type: "text", text: joined }],
      });
    }
    paragraphLines = [];
  };

  for (const line of lines) {
    if (line.trim() === "") {
      flushParagraph();
    } else {
      paragraphLines.push(line);
    }
  }
  flushParagraph();

  if (blocks.length === 0) {
    return EMPTY_TIPTAP_DOC;
  }

  return {
    type: "doc",
    content: blocks,
  };
}

export function parseMarkdownToTipTap(rawMarkdown: string): TipTapDocument {
  const normalized = normalizeLineEndings(rawMarkdown);
  const lines = normalized.split("\n");
  const blocks: TipTapNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "") {
      i += 1;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const inlineContent = parseInlineMarkdown(headingText);
      blocks.push(
        inlineContent.length > 0
          ? { type: "heading", attrs: { level }, content: inlineContent }
          : { type: "heading", attrs: { level } }
      );
      i += 1;
      continue;
    }

    // Bullet list (- item or * item)
    if (/^\s*[-*]\s+/.test(line)) {
      const items: TipTapNode[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const itemMatch = /^\s*[-*]\s+(.*)$/.exec(lines[i]);
        const itemText = itemMatch?.[1]?.trim() ?? "";
        items.push({
          type: "listItem",
          content: [makeParagraphNode(parseInlineMarkdown(itemText))],
        });
        i += 1;
      }
      blocks.push({ type: "bulletList", content: items });
      continue;
    }

    // Ordered list (1. item)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: TipTapNode[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const itemMatch = /^\s*\d+\.\s+(.*)$/.exec(lines[i]);
        const itemText = itemMatch?.[1]?.trim() ?? "";
        items.push({
          type: "listItem",
          content: [makeParagraphNode(parseInlineMarkdown(itemText))],
        });
        i += 1;
      }
      blocks.push({ type: "orderedList", content: items });
      continue;
    }

    // Paragraph: collect contiguous plain lines until blank line, heading, or list
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    const joined = paraLines.join(" ");
    blocks.push(makeParagraphNode(parseInlineMarkdown(joined)));
  }

  if (blocks.length === 0) {
    return EMPTY_TIPTAP_DOC;
  }

  return {
    type: "doc",
    content: blocks,
  };
}

export function parseImportedFileToTipTap(
  rawContent: string,
  extension: ".txt" | ".md"
): TipTapDocument {
  if (extension === ".md") {
    return parseMarkdownToTipTap(rawContent);
  }
  return parseTextToTipTap(rawContent);
}

export function deriveTitleFromFilename(filename: string): string {
  const base = filename
    .trim()
    .replace(/\.(txt|md)$/i, "")
    .trim();
  if (!base) {
    return "Imported document";
  }
  return base.slice(0, MAX_TITLE_LENGTH);
}
