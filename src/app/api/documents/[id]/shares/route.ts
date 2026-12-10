import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccessibleDocument } from "@/lib/documents-server";
import type { DocumentShareRecord, Profile } from "@/lib/types";
import { shareRequestSchema, validateShareTarget } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const access = await getAccessibleDocument(supabase, id, user.id);
    if (access.status === "invalid_id") {
      return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
    }
    if (access.status === "not_found") {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }
    if (access.status === "forbidden" || !access.capabilities.canShare) {
      return NextResponse.json(
        { error: "Only the document owner can view sharing settings." },
        { status: 403 }
      );
    }

    const { data: shareRows, error: sharesError } = await supabase
      .from("document_shares")
      .select("id, document_id, shared_with_user_id, permission, created_at")
      .eq("document_id", access.document.id)
      .order("created_at", { ascending: true });

    if (sharesError) {
      return NextResponse.json({ error: sharesError.message }, { status: 500 });
    }

    const recipientIds = Array.from(
      new Set((shareRows ?? []).map((row) => row.shared_with_user_id))
    );
    const profileMap = new Map<string, Profile>();

    if (recipientIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, email, full_name")
        .in("id", recipientIds);

      for (const profile of profiles ?? []) {
        profileMap.set(profile.id, profile);
      }
    }

    const shares: DocumentShareRecord[] = (shareRows ?? []).map((row) => ({
      id: row.id,
      document_id: row.document_id,
      shared_with_user_id: row.shared_with_user_id,
      permission: row.permission,
      created_at: row.created_at,
      recipient: profileMap.get(row.shared_with_user_id),
    }));

    return NextResponse.json({ shares });
  } catch {
    return NextResponse.json(
      { error: "Unable to load collaborators." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const access = await getAccessibleDocument(supabase, id, user.id);
    if (access.status === "invalid_id") {
      return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
    }
    if (access.status === "not_found") {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }
    if (access.status === "forbidden" || !access.capabilities.canShare) {
      return NextResponse.json(
        { error: "Only the document owner can share this document." },
        { status: 403 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const parsed = shareRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid share request." },
        { status: 400 }
      );
    }

    const { data: recipient, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .eq("email", parsed.data.email)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Unable to look up recipient account." },
        { status: 500 }
      );
    }

    if (!recipient) {
      return NextResponse.json(
        { error: "No registered user found with that email address." },
        { status: 404 }
      );
    }

    const targetCheck = validateShareTarget({
      actingUserId: user.id,
      ownerId: access.document.owner_id,
      recipientId: recipient.id,
    });

    if (!targetCheck.valid) {
      return NextResponse.json({ error: targetCheck.error }, { status: 400 });
    }

    const { data: upsertedShare, error: upsertError } = await supabase
      .from("document_shares")
      .upsert(
        {
          document_id: access.document.id,
          shared_with_user_id: recipient.id,
          permission: parsed.data.permission,
        },
        { onConflict: "document_id,shared_with_user_id" }
      )
      .select("id, document_id, shared_with_user_id, permission, created_at")
      .single();

    if (upsertError || !upsertedShare) {
      return NextResponse.json(
        { error: upsertError?.message ?? "Failed to share document." },
        { status: 500 }
      );
    }

    const share: DocumentShareRecord = {
      ...upsertedShare,
      recipient,
    };

    return NextResponse.json({ share }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to share document." },
      { status: 500 }
    );
  }
}
