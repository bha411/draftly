import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert, FileX2, ArrowLeft } from "lucide-react";
import { DocumentEditorClient } from "@/components/DocumentEditorClient";
import { getAccessibleDocument } from "@/lib/documents-server";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface DocumentPageProps {
  params: Promise<{ id: string }>;
}

export default async function DocumentPage({ params }: DocumentPageProps) {
  const { id } = await params;

  if (!hasSupabasePublicEnv()) {
    redirect("/");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirectTo=${encodeURIComponent(`/documents/${id}`)}`);
  }

  const result = await getAccessibleDocument(supabase, id, user.id);

  if (result.status !== "ok") {
    const isForbidden = result.status === "forbidden";
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f9fb] px-4">
        <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center shadow-xs">
          {isForbidden ? (
            <ShieldAlert
              className="mx-auto h-10 w-10 text-red-500"
              aria-hidden="true"
            />
          ) : (
            <FileX2
              className="mx-auto h-10 w-10 text-zinc-400"
              aria-hidden="true"
            />
          )}
          <h1 className="mt-4 text-lg font-semibold text-zinc-900">
            {isForbidden ? "Access denied" : "Document not found"}
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            {isForbidden
              ? "You do not have permission to view this document."
              : "This document does not exist or you do not have access to it."}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <DocumentEditorClient
      initialDocument={result.document}
      capabilities={result.capabilities}
      ownerProfile={result.ownerProfile}
    />
  );
}
