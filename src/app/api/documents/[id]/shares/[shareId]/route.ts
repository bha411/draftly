import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAccessibleDocument } from "@/lib/documents-server";
import { updateShareSchema, uuidSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string; shareId: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id, shareId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsedShareId = uuidSchema.safeParse(shareId);
    if (!parsedShareId.success) {
      return NextResponse.json({ error: "Invalid share ID." }, { status: 400 });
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
        { error: "Only the document owner can modify sharing permissions." },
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

    const parsedBody = updateShareSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid permission." },
        { status: 400 }
      );
    }

    const { data: updatedShare, error: updateError } = await supabase
      .from("document_shares")
      .update({ permission: parsedBody.data.permission })
      .eq("id", parsedShareId.data)
      .eq("document_id", access.document.id)
      .select("id, document_id, shared_with_user_id, permission, created_at")
      .maybeSingle();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (!updatedShare) {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }

    return NextResponse.json({ share: updatedShare });
  } catch {
    return NextResponse.json(
      { error: "Unable to update share permission." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id, shareId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsedShareId = uuidSchema.safeParse(shareId);
    if (!parsedShareId.success) {
      return NextResponse.json({ error: "Invalid share ID." }, { status: 400 });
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
        { error: "Only the document owner can revoke access." },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabase
      .from("document_shares")
      .delete()
      .eq("id", parsedShareId.data)
      .eq("document_id", access.document.id);

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to revoke share." },
      { status: 500 }
    );
  }
}
