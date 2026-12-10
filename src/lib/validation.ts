import { z } from "zod";
import type { TipTapDocument, TipTapNode } from "./types";

export const MAX_TITLE_LENGTH = 200;
export const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMPORT_EXTENSIONS = [".txt", ".md"] as const;
export const ALLOWED_IMPORT_MIME_TYPES = [
  "text/plain",
  "text/markdown",
  "text/x-markdown",
] as const;

export const sharePermissionSchema = z.enum(["viewer", "editor"]);

export const documentTitleSchema = z
  .string()
  .trim()
  .min(1, "Document title cannot be empty.")
  .max(MAX_TITLE_LENGTH, `Document title cannot exceed ${MAX_TITLE_LENGTH} characters.`);

export const tiptapMarkSchema = z.object({
  type: z.string().min(1).max(64),
  attrs: z.record(z.string(), z.unknown()).optional(),
});

export const tiptapNodeSchema: z.ZodType<TipTapNode> = z.lazy(() =>
  z.object({
    type: z.string().min(1).max(64),
    attrs: z.record(z.string(), z.unknown()).optional(),
    content: z.array(tiptapNodeSchema).optional(),
    marks: z.array(tiptapMarkSchema).optional(),
    text: z.string().optional(),
  })
);

export const tiptapDocumentSchema: z.ZodType<TipTapDocument> = z.object({
  type: z.literal("doc"),
  content: z.array(tiptapNodeSchema).min(1, "Document content must contain at least one node."),
});

export const createDocumentSchema = z.object({
  title: documentTitleSchema.optional().default("Untitled document"),
  content: tiptapDocumentSchema.optional(),
});

export const updateDocumentSchema = z
  .object({
    title: documentTitleSchema.optional(),
    content: tiptapDocumentSchema.optional(),
  })
  .refine((data) => data.title !== undefined || data.content !== undefined, {
    message: "At least one of title or content must be provided.",
  });

export const shareRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
  permission: sharePermissionSchema,
});

export const updateShareSchema = z.object({
  permission: sharePermissionSchema,
});

export const authSignInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const authSignUpSchema = authSignInSchema.extend({
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(120, "Full name cannot exceed 120 characters."),
});

export const uuidSchema = z.string().uuid("Invalid identifier.");

export interface ImportFileMeta {
  name: string;
  size: number;
  type: string;
}

export interface ImportValidationResult {
  valid: boolean;
  extension?: ".txt" | ".md";
  error?: string;
}

export function getFileExtension(filename: string): string {
  const trimmed = filename.trim().toLowerCase();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot <= 0) {
    return "";
  }
  return trimmed.slice(lastDot);
}

/**
 * Validates file extension, MIME type, and byte size on both client and server.
 * Note: Some OS/browser combinations (notably Windows with `.md`) emit an empty
 * MIME string `""`; empty MIME is permitted only when the extension is valid,
 * while any explicit non-empty MIME type must match the allowlist.
 */
export function validateImportFileMeta(file: ImportFileMeta): ImportValidationResult {
  const ext = getFileExtension(file.name);
  if (ext !== ".txt" && ext !== ".md") {
    return {
      valid: false,
      error: "Unsupported file format. Only .txt and .md files are allowed.",
    };
  }

  const normalizedMime = file.type.split(";")[0].trim().toLowerCase();
  const isAllowedMime =
    normalizedMime === "" ||
    (ALLOWED_IMPORT_MIME_TYPES as readonly string[]).includes(normalizedMime);

  if (!isAllowedMime) {
    return {
      valid: false,
      error: `Unsupported file MIME type (${normalizedMime}). Only plain text (.txt) and Markdown (.md) are supported.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "The selected file is empty.",
    };
  }

  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return {
      valid: false,
      error: "File exceeds the 2 MB maximum import size.",
    };
  }

  return {
    valid: true,
    extension: ext,
  };
}

export function validateShareTarget(params: {
  actingUserId: string;
  ownerId: string;
  recipientId: string;
}): { valid: true } | { valid: false; error: string } {
  if (params.recipientId === params.actingUserId) {
    return { valid: false, error: "You cannot share a document with yourself." };
  }
  if (params.recipientId === params.ownerId) {
    return { valid: false, error: "You cannot share a document with its owner." };
  }
  return { valid: true };
}
