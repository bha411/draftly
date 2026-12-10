import type { SupabaseClient, User } from "@supabase/supabase-js";
import { resolveDocumentPermissions } from "./permissions";
import type {
  DocumentCapabilities,
  DocumentListItem,
  DocumentRecord,
  Profile,
  SharePermission,
  TipTapDocument,
} from "./types";
import { EMPTY_TIPTAP_DOC } from "./types";
import { uuidSchema } from "./validation";

export async function getCurrentUserProfile(
  supabase: SupabaseClient,
  user: User
): Promise<Profile> {
  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name")
    .eq("id", user.id)
    .maybeSingle();

  return {
    id: user.id,
    email: data?.email ?? user.email ?? "",
    full_name:
      data?.full_name ??
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : ""),
  };
}

export async function listAccessibleDocuments(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  owned: DocumentListItem[];
  shared: DocumentListItem[];
  error: string | null;
}> {
  const [docsResult, sharesResult] = await Promise.all([
    supabase
      .from("documents")
      .select("id, title, owner_id, created_at, updated_at")
      .order("updated_at", { ascending: false }),
    supabase
      .from("document_shares")
      .select("document_id, permission")
      .eq("shared_with_user_id", userId),
  ]);

  if (docsResult.error) {
    return { owned: [], shared: [], error: docsResult.error.message };
  }
  if (sharesResult.error) {
    return { owned: [], shared: [], error: sharesResult.error.message };
  }

  const shareMap = new Map<string, SharePermission>();
  for (const row of sharesResult.data ?? []) {
    if (row.permission === "viewer" || row.permission === "editor") {
      shareMap.set(row.document_id, row.permission);
    }
  }

  const docs = docsResult.data ?? [];
  const ownerIds = Array.from(new Set(docs.map((d) => d.owner_id)));
  const ownerMap = new Map<string, Profile>();

  if (ownerIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .in("id", ownerIds);

    for (const profile of profiles ?? []) {
      ownerMap.set(profile.id, profile);
    }
  }

  const owned: DocumentListItem[] = [];
  const shared: DocumentListItem[] = [];

  for (const doc of docs) {
    const caps = resolveDocumentPermissions({
      userId,
      ownerId: doc.owner_id,
      sharePermission: shareMap.get(doc.id) ?? null,
    });

    if (!caps.canRead || caps.role === "none") {
      continue;
    }

    const item: DocumentListItem = {
      id: doc.id,
      title: doc.title,
      owner_id: doc.owner_id,
      created_at: doc.created_at,
      updated_at: doc.updated_at,
      role: caps.role,
      owner: ownerMap.get(doc.owner_id) ?? null,
    };

    if (caps.isOwner) {
      owned.push(item);
    } else {
      shared.push(item);
    }
  }

  return { owned, shared, error: null };
}

export type AccessibleDocumentResult =
  | { status: "invalid_id" }
  | { status: "not_found" }
  | { status: "forbidden" }
  | {
      status: "ok";
      document: DocumentRecord;
      capabilities: DocumentCapabilities;
      ownerProfile: Profile | null;
    };

export async function getAccessibleDocument(
  supabase: SupabaseClient,
  documentId: string,
  userId: string
): Promise<AccessibleDocumentResult> {
  const parsedId = uuidSchema.safeParse(documentId);
  if (!parsedId.success) {
    return { status: "invalid_id" };
  }

  const { data: doc, error: docError } = await supabase
    .from("documents")
    .select("id, title, content, owner_id, created_at, updated_at")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (docError || !doc) {
    return { status: "not_found" };
  }

  let sharePermission: string | null = null;
  if (doc.owner_id !== userId) {
    const { data: share } = await supabase
      .from("document_shares")
      .select("permission")
      .eq("document_id", doc.id)
      .eq("shared_with_user_id", userId)
      .maybeSingle();

    sharePermission = share?.permission ?? null;
  }

  const capabilities = resolveDocumentPermissions({
    userId,
    ownerId: doc.owner_id,
    sharePermission,
  });

  if (!capabilities.canRead) {
    return { status: "forbidden" };
  }

  const { data: ownerProfile } = await supabase
    .from("profiles")
    .select("id, email, full_name")
    .eq("id", doc.owner_id)
    .maybeSingle();

  const content: TipTapDocument =
    doc.content &&
    typeof doc.content === "object" &&
    (doc.content as TipTapDocument).type === "doc" &&
    Array.isArray((doc.content as TipTapDocument).content)
      ? (doc.content as TipTapDocument)
      : EMPTY_TIPTAP_DOC;

  return {
    status: "ok",
    document: {
      id: doc.id,
      title: doc.title,
      content,
      owner_id: doc.owner_id,
      created_at: doc.created_at,
      updated_at: doc.updated_at,
    },
    capabilities,
    ownerProfile: ownerProfile ?? null,
  };
}
