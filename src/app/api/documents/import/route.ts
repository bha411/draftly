import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  deriveTitleFromFilename,
  parseImportedFileToTipTap,
} from "@/lib/import-parser";
import {
  MAX_IMPORT_FILE_BYTES,
  documentTitleSchema,
  tiptapDocumentSchema,
  validateImportFileMeta,
} from "@/lib/validation";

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

    const formData = await request.formData();
    const fileEntry = formData.get("file");
    const customTitleEntry = formData.get("title");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a .txt or .md file to import." },
        { status: 400 }
      );
    }

    const metaValidation = validateImportFileMeta({
      name: fileEntry.name,
      size: fileEntry.size,
      type: fileEntry.type,
    });

    if (!metaValidation.valid || !metaValidation.extension) {
      return NextResponse.json(
        { error: metaValidation.error ?? "Invalid import file." },
        { status: 400 }
      );
    }

    const buffer = await fileEntry.arrayBuffer();
    if (buffer.byteLength <= 0) {
      return NextResponse.json(
        { error: "The selected file is empty." },
        { status: 400 }
      );
    }
    if (buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 2 MB maximum import size." },
        { status: 400 }
      );
    }

    const rawText = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
    const parsedContent = parseImportedFileToTipTap(
      rawText,
      metaValidation.extension
    );

    const contentValidation = tiptapDocumentSchema.safeParse(parsedContent);
    if (!contentValidation.success) {
      return NextResponse.json(
        { error: "Parsed document content is invalid." },
        { status: 400 }
      );
    }

    const rawTitle =
      typeof customTitleEntry === "string" && customTitleEntry.trim().length > 0
        ? customTitleEntry.trim()
        : deriveTitleFromFilename(fileEntry.name);

    const titleValidation = documentTitleSchema.safeParse(rawTitle);
    if (!titleValidation.success) {
      return NextResponse.json(
        {
          error:
            titleValidation.error.issues[0]?.message ??
            "Invalid document title.",
        },
        { status: 400 }
      );
    }

    const { data: document, error: insertError } = await supabase
      .from("documents")
      .insert({
        title: titleValidation.data,
        content: contentValidation.data,
        owner_id: user.id,
      })
      .select("id, title, content, owner_id, created_at, updated_at")
      .single();

    if (insertError || !document) {
      return NextResponse.json(
        { error: insertError?.message ?? "Failed to save imported document." },
        { status: 500 }
      );
    }

    return NextResponse.json({ document }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to import file." },
      { status: 500 }
    );
  }
}
