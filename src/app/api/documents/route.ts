import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listAccessibleDocuments } from "@/lib/documents-server";
import { EMPTY_TIPTAP_DOC } from "@/lib/types";
import { createDocumentSchema } from "@/lib/validation";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await listAccessibleDocuments(supabase, user.id);
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({
      owned: result.owned,
      shared: result.shared,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load documents." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown = {};
    try {
      const text = await request.text();
      rawBody = text ? JSON.parse(text) : {};
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const parsed = createDocumentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid document payload." },
        { status: 400 }
      );
    }

    const { data: document, error: insertError } = await supabase
      .from("documents")
      .insert({
        title: parsed.data.title,
        content: parsed.data.content ?? EMPTY_TIPTAP_DOC,
        owner_id: user.id,
      })
      .select("id, title, content, owner_id, created_at, updated_at")
      .single();

    if (insertError || !document) {
      return NextResponse.json(
        { error: insertError?.message ?? "Failed to create document." },
        { status: 500 }
      );
    }

    return NextResponse.json({ document }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to create document." },
      { status: 500 }
    );
  }
}
