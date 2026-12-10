import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccessibleDocument } from "@/lib/documents-server";
import { updateDocumentSchema } from "@/lib/validation";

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

    const result = await getAccessibleDocument(supabase, id, user.id);
    if (result.status === "invalid_id") {
      return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
    }
    if (result.status === "not_found") {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }
    if (result.status === "forbidden") {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    return NextResponse.json({
      document: result.document,
      capabilities: result.capabilities,
      ownerProfile: result.ownerProfile,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to fetch document." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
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
    if (access.status === "forbidden" || !access.capabilities.canEdit) {
      return NextResponse.json(
        { error: "You do not have permission to edit this document." },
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

    const parsed = updateDocumentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid document update." },
        { status: 400 }
      );
    }

    const updates: { title?: string; content?: unknown } = {};
    if (parsed.data.title !== undefined) {
      updates.title = parsed.data.title;
    }
    if (parsed.data.content !== undefined) {
      updates.content = parsed.data.content;
    }

    const { data: document, error: updateError } = await supabase
      .from("documents")
      .update(updates)
      .eq("id", access.document.id)
      .select("id, title, content, owner_id, created_at, updated_at")
      .single();

    if (updateError || !document) {
      return NextResponse.json(
        { error: updateError?.message ?? "Failed to update document." },
        { status: 500 }
      );
    }

    return NextResponse.json({ document });
  } catch {
    return NextResponse.json(
      { error: "Unable to save document." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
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
    if (access.status === "forbidden" || !access.capabilities.canDelete) {
      return NextResponse.json(
        { error: "Only the document owner can delete this document." },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabase
      .from("documents")
      .delete()
      .eq("id", access.document.id)
      .eq("owner_id", user.id);

    if (deleteError) {
      return NextResponse.json(
        { error: deleteError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to delete document." },
      { status: 500 }
    );
  }
}
