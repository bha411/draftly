import { describe, expect, it } from "vitest";
import {
  MAX_IMPORT_FILE_BYTES,
  documentTitleSchema,
  shareRequestSchema,
  tiptapDocumentSchema,
  validateImportFileMeta,
  validateShareTarget,
} from "@/lib/validation";

describe("document validation schemas", () => {
  it("validates and trims document titles", () => {
    const valid = documentTitleSchema.safeParse("  Quarterly Roadmap  ");
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data).toBe("Quarterly Roadmap");
    }

    expect(documentTitleSchema.safeParse("   ").success).toBe(false);
    expect(documentTitleSchema.safeParse("a".repeat(201)).success).toBe(false);
  });

  it("validates structured TipTap JSON documents", () => {
    const validDoc = tiptapDocumentSchema.safeParse({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Hello Draftly" }],
        },
      ],
    });
    expect(validDoc.success).toBe(true);

    expect(
      tiptapDocumentSchema.safeParse({ type: "paragraph", content: [] }).success
    ).toBe(false);

    expect(
      tiptapDocumentSchema.safeParse({ type: "doc", content: [] }).success
    ).toBe(false);
  });
});

describe("sharing validation & privilege checks", () => {
  it("accepts valid viewer/editor share requests and normalizes email", () => {
    const res = shareRequestSchema.safeParse({
      email: "  Colleague@Example.COM ",
      permission: "editor",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.email).toBe("colleague@example.com");
      expect(res.data.permission).toBe("editor");
    }
  });

  it("rejects invalid sharing permission roles and malformed emails", () => {
    expect(
      shareRequestSchema.safeParse({
        email: "user@example.com",
        permission: "owner",
      }).success
    ).toBe(false);

    expect(
      shareRequestSchema.safeParse({
        email: "user@example.com",
        permission: "admin",
      }).success
    ).toBe(false);

    expect(
      shareRequestSchema.safeParse({
        email: "not-an-email",
        permission: "viewer",
      }).success
    ).toBe(false);
  });

  it("rejects self-sharing and sharing with the document owner", () => {
    const ownerId = "11111111-1111-4111-8111-111111111111";
    const collaboratorId = "22222222-2222-4222-8222-222222222222";

    expect(
      validateShareTarget({
        actingUserId: ownerId,
        ownerId,
        recipientId: ownerId,
      })
    ).toEqual({
      valid: false,
      error: "You cannot share a document with yourself.",
    });

    expect(
      validateShareTarget({
        actingUserId: collaboratorId,
        ownerId,
        recipientId: ownerId,
      })
    ).toEqual({
      valid: false,
      error: "You cannot share a document with its owner.",
    });

    expect(
      validateShareTarget({
        actingUserId: ownerId,
        ownerId,
        recipientId: collaboratorId,
      })
    ).toEqual({ valid: true });
  });
});

describe("file import validation", () => {
  it("accepts valid .txt and .md files up to 2 MB", () => {
    expect(
      validateImportFileMeta({
        name: "notes.txt",
        size: 128,
        type: "text/plain; charset=utf-8",
      })
    ).toEqual({ valid: true, extension: ".txt" });

    expect(
      validateImportFileMeta({
        name: "README.MD",
        size: MAX_IMPORT_FILE_BYTES,
        type: "text/markdown",
      })
    ).toEqual({ valid: true, extension: ".md" });

    // Browsers on Windows often emit empty MIME for .md files
    expect(
      validateImportFileMeta({
        name: "draft.md",
        size: 512,
        type: "",
      })
    ).toEqual({ valid: true, extension: ".md" });
  });

  it("rejects empty files and files exceeding 2 MB", () => {
    const empty = validateImportFileMeta({
      name: "empty.txt",
      size: 0,
      type: "text/plain",
    });
    expect(empty.valid).toBe(false);
    expect(empty.error).toMatch(/empty/i);

    const tooBig = validateImportFileMeta({
      name: "huge.md",
      size: MAX_IMPORT_FILE_BYTES + 1,
      type: "text/markdown",
    });
    expect(tooBig.valid).toBe(false);
    expect(tooBig.error).toMatch(/2 MB/i);
  });

  it("rejects unsupported extensions and unsupported MIME types", () => {
    const badExt = validateImportFileMeta({
      name: "report.pdf",
      size: 1024,
      type: "application/pdf",
    });
    expect(badExt.valid).toBe(false);
    expect(badExt.error).toMatch(/only \.txt and \.md/i);

    const badMime = validateImportFileMeta({
      name: "script.txt",
      size: 1024,
      type: "text/html",
    });
    expect(badMime.valid).toBe(false);
    expect(badMime.error).toMatch(/MIME type/i);
  });
});
