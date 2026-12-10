import { describe, expect, it } from "vitest";
import {
  deriveTitleFromFilename,
  parseImportedFileToTipTap,
  parseMarkdownToTipTap,
  parseTextToTipTap,
} from "@/lib/import-parser";
import { tiptapDocumentSchema } from "@/lib/validation";

describe("plain text (.txt) import parser", () => {
  it("parses multiline text separated by blank lines into paragraphs with CRLF normalization", () => {
    const doc = parseTextToTipTap("First line\r\nSecond line\r\n\r\nSecond paragraph");

    expect(tiptapDocumentSchema.safeParse(doc).success).toBe(true);
    expect(doc.content).toEqual([
      {
        type: "paragraph",
        content: [{ type: "text", text: "First line\nSecond line" }],
      },
      {
        type: "paragraph",
        content: [{ type: "text", text: "Second paragraph" }],
      },
    ]);
  });

  it("falls back to an empty paragraph for whitespace-only input", () => {
    const doc = parseTextToTipTap("   \r\n\r\n   ");
    expect(doc).toEqual({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
  });
});

describe("markdown (.md) import parser", () => {
  it("parses headings, lists, paragraphs, and nested inline bold/italic marks", () => {
    const md = [
      "# Main Title",
      "",
      "## Section *Two*",
      "",
      "### Subheading",
      "",
      "Paragraph with **bold and *nested italic* text** plus *italic and **nested bold** end*.",
      "",
      "- Bullet one",
      "* Bullet **two**",
      "",
      "1. First ordered",
      "2. Second *ordered*",
    ].join("\r\n");

    const doc = parseMarkdownToTipTap(md);
    expect(tiptapDocumentSchema.safeParse(doc).success).toBe(true);

    expect(doc.content[0]).toEqual({
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Main Title" }],
    });

    expect(doc.content[1]).toEqual({
      type: "heading",
      attrs: { level: 2 },
      content: [
        { type: "text", text: "Section " },
        { type: "text", text: "Two", marks: [{ type: "italic" }] },
      ],
    });

    expect(doc.content[2]).toEqual({
      type: "heading",
      attrs: { level: 3 },
      content: [{ type: "text", text: "Subheading" }],
    });

    expect(doc.content[3]).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "Paragraph with " },
        { type: "text", text: "bold and ", marks: [{ type: "bold" }] },
        {
          type: "text",
          text: "nested italic",
          marks: [{ type: "bold" }, { type: "italic" }],
        },
        { type: "text", text: " text", marks: [{ type: "bold" }] },
        { type: "text", text: " plus " },
        { type: "text", text: "italic and ", marks: [{ type: "italic" }] },
        {
          type: "text",
          text: "nested bold",
          marks: [{ type: "italic" }, { type: "bold" }],
        },
        { type: "text", text: " end", marks: [{ type: "italic" }] },
        { type: "text", text: "." },
      ],
    });

    expect(doc.content[4]).toEqual({
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Bullet one" }] },
          ],
        },
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "Bullet " },
                { type: "text", text: "two", marks: [{ type: "bold" }] },
              ],
            },
          ],
        },
      ],
    });

    expect(doc.content[5]).toEqual({
      type: "orderedList",
      content: [
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "First ordered" }],
            },
          ],
        },
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "Second " },
                { type: "text", text: "ordered", marks: [{ type: "italic" }] },
              ],
            },
          ],
        },
      ],
    });
  });

  it("handles unmatched asterisks and triple-asterisk bold+italic cleanly", () => {
    const doc = parseImportedFileToTipTap(
      "Use ***both*** and an unmatched *asterisk safely.",
      ".md"
    );

    expect(doc.content[0]).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "Use " },
        {
          type: "text",
          text: "both",
          marks: [{ type: "bold" }, { type: "italic" }],
        },
        { type: "text", text: " and an unmatched *asterisk safely." },
      ],
    });
  });

  it("derives clean document titles from filenames", () => {
    expect(deriveTitleFromFilename("Meeting Notes.md")).toBe("Meeting Notes");
    expect(deriveTitleFromFilename("todo.TXT")).toBe("todo");
    expect(deriveTitleFromFilename(".md")).toBe("Imported document");
  });
});
