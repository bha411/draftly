export type SharePermission = "viewer" | "editor";

export type DocumentRole = "owner" | SharePermission | "none";

export interface DocumentCapabilities {
  role: DocumentRole;
  canRead: boolean;
  canEdit: boolean;
  canShare: boolean;
  canDelete: boolean;
  isOwner: boolean;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
}

export interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: TipTapMark[];
  text?: string;
}

export interface TipTapDocument {
  type: "doc";
  content: TipTapNode[];
}

export interface DocumentRecord {
  id: string;
  title: string;
  content: TipTapDocument;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentShareRecord {
  id: string;
  document_id: string;
  shared_with_user_id: string;
  permission: SharePermission;
  created_at: string;
  recipient?: Profile;
}

export interface DocumentListItem {
  id: string;
  title: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  role: Exclude<DocumentRole, "none">;
  owner?: Profile | null;
}

export const EMPTY_TIPTAP_DOC: TipTapDocument = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
