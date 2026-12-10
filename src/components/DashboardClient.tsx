"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  FolderOpen,
  Users,
  Plus,
  Search,
  Trash2,
  LogOut,
  Loader2,
  AlertCircle,
  Clock,
  Menu,
  X,
  Upload,
} from "lucide-react";
import { ImportModal } from "@/components/ImportModal";
import { createClient } from "@/lib/supabase/client";
import { formatRelativeTimestamp, formatExactTimestamp } from "@/lib/format";
import { getCapabilitiesForRole } from "@/lib/permissions";
import type { DocumentListItem, Profile } from "@/lib/types";

type SidebarFilter = "all" | "owned" | "shared";

interface DashboardClientProps {
  profile: Profile;
  initialOwned: DocumentListItem[];
  initialShared: DocumentListItem[];
  initialError?: string | null;
}

const ROLE_BADGE_STYLES: Record<"owner" | "editor" | "viewer", string> = {
  owner: "bg-indigo-50 text-indigo-700 border-indigo-200",
  editor: "bg-emerald-50 text-emerald-700 border-emerald-200",
  viewer: "bg-zinc-100 text-zinc-700 border-zinc-200",
};

const ROLE_LABELS: Record<"owner" | "editor" | "viewer", string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};

export function DashboardClient({
  profile,
  initialOwned,
  initialShared,
  initialError = null,
}: DashboardClientProps) {
  const router = useRouter();
  const [ownedDocs, setOwnedDocs] = useState<DocumentListItem[]>(initialOwned);
  const [sharedDocs] = useState<DocumentListItem[]>(initialShared);
  const [filter, setFilter] = useState<SidebarFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DocumentListItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(initialError);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredOwned = useMemo(() => {
    if (!normalizedQuery) return ownedDocs;
    return ownedDocs.filter((doc) =>
      doc.title.toLowerCase().includes(normalizedQuery)
    );
  }, [ownedDocs, normalizedQuery]);

  const filteredShared = useMemo(() => {
    if (!normalizedQuery) return sharedDocs;
    return sharedDocs.filter((doc) =>
      doc.title.toLowerCase().includes(normalizedQuery)
    );
  }, [sharedDocs, normalizedQuery]);

  const showOwnedSection = filter === "all" || filter === "owned";
  const showSharedSection = filter === "all" || filter === "shared";

  const totalAccessibleCount = ownedDocs.length + sharedDocs.length;
  const visibleCount =
    (showOwnedSection ? filteredOwned.length : 0) +
    (showSharedSection ? filteredShared.length : 0);

  async function handleCreateDocument() {
    setActionError(null);
    setCreating(true);
    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled document" }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!response.ok || !payload.document) {
        setActionError(payload.error ?? "Failed to create document.");
        return;
      }

      router.push(`/documents/${payload.document.id}`);
    } catch {
      setActionError("Network error while creating document.");
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setActionError(null);
    setDeletingId(deleteTarget.id);

    try {
      const response = await fetch(`/api/documents/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setActionError(payload.error ?? "Unable to delete document.");
        return;
      }

      setOwnedDocs((prev) => prev.filter((doc) => doc.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch {
      setActionError("Network error while deleting document.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      setActionError("Unable to sign out right now.");
      setSigningOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between px-4 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-base font-semibold tracking-tight text-zinc-900">
              Draftly
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 md:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Document filters" className="space-y-1 px-3">
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setMobileNavOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
              filter === "all"
                ? "bg-indigo-50 text-indigo-700"
                : "text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              All Documents
            </span>
            <span className="text-xs text-zinc-500">{totalAccessibleCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilter("owned");
              setMobileNavOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
              filter === "owned"
                ? "bg-indigo-50 text-indigo-700"
                : "text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FileText className="h-4 w-4" aria-hidden="true" />
              Owned by Me
            </span>
            <span className="text-xs text-zinc-500">{ownedDocs.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilter("shared");
              setMobileNavOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
              filter === "shared"
                ? "bg-indigo-50 text-indigo-700"
                : "text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="h-4 w-4" aria-hidden="true" />
              Shared with Me
            </span>
            <span className="text-xs text-zinc-500">{sharedDocs.length}</span>
          </button>
        </nav>
      </div>

      <div className="border-t border-zinc-200 p-4">
        <div className="mb-3">
          <p className="truncate text-sm font-medium text-zinc-900">
            {profile.full_name || "Draftly User"}
          </p>
          <p className="truncate text-xs text-zinc-500">{profile.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
        >
          {signingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden="true" />
          )}
          Sign out
        </button>
      </div>
    </div>
  );

  function renderDocumentRow(doc: DocumentListItem) {
    const capabilities = getCapabilitiesForRole(doc.role);

    return (
      <div
        key={doc.id}
        className="group flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 hover:shadow-xs sm:flex-row sm:items-center"
      >
        <Link
          href={`/documents/${doc.id}`}
          className="min-w-0 flex-1 focus:outline-none"
        >
          <div className="flex items-center gap-2.5">
            <FileText
              className="h-4 w-4 shrink-0 text-zinc-400 group-hover:text-indigo-600"
              aria-hidden="true"
            />
            <h3 className="truncate text-sm font-semibold text-zinc-900 group-hover:text-indigo-600">
              {doc.title}
            </h3>
            <span
              className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                ROLE_BADGE_STYLES[doc.role]
              }`}
            >
              {ROLE_LABELS[doc.role]}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 pl-6 text-xs text-zinc-500">
            <span
              className="inline-flex items-center gap-1"
              title={formatExactTimestamp(doc.updated_at)}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Updated {formatRelativeTimestamp(doc.updated_at)}
            </span>
            {!capabilities.isOwner && doc.owner && (
              <span className="truncate">
                Owner: {doc.owner.full_name || doc.owner.email}
              </span>
            )}
          </div>
        </Link>

        <div className="flex items-center gap-2 pl-6 sm:pl-0">
          <Link
            href={`/documents/${doc.id}`}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100"
          >
            {capabilities.canEdit ? "Edit" : "View"}
          </Link>

          {capabilities.canDelete && (
            <button
              type="button"
              onClick={() => setDeleteTarget(doc)}
              aria-label={`Delete ${doc.title}`}
              className="inline-flex items-center justify-center rounded-lg border border-transparent p-1.5 text-zinc-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-500/30"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f8f9fb]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white md:block">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-zinc-900/30"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur-xs">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-50 md:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
                  {filter === "all"
                    ? "All Documents"
                    : filter === "owned"
                    ? "Owned by Me"
                    : "Shared with Me"}
                </h1>
                <p className="hidden text-xs text-zinc-500 sm:block">
                  Create, search, and collaborate on rich-text documents
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Import File</span>
                <span className="sm:hidden">Import</span>
              </button>
              <button
                type="button"
                onClick={handleCreateDocument}
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60"
              >
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                New Document
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
          {/* Search */}
          <div className="mb-6">
            <label htmlFor="document-search" className="sr-only">
              Search documents by title
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                id="document-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search documents by title..."
                className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss error"
                className="text-red-500 hover:text-red-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {totalAccessibleCount === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
              <FileText
                className="mx-auto h-10 w-10 text-zinc-300"
                aria-hidden="true"
              />
              <h2 className="mt-3 text-base font-semibold text-zinc-900">
                No documents yet
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Create a blank document or import a .txt / .md file to start writing and sharing.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Import .txt / .md
                </button>
                <button
                  type="button"
                  onClick={handleCreateDocument}
                  disabled={creating}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create your first document
                </button>
              </div>
            </div>
          ) : visibleCount === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center">
              <Search
                className="mx-auto h-8 w-8 text-zinc-300"
                aria-hidden="true"
              />
              <h2 className="mt-3 text-sm font-semibold text-zinc-900">
                No matching documents
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                {normalizedQuery
                  ? `No documents matched "${searchQuery}".`
                  : filter === "owned"
                  ? "You haven't created any documents yet."
                  : "No documents have been shared with you yet."}
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {showOwnedSection && (
                <section aria-labelledby="owned-docs-heading">
                  <div className="mb-3 flex items-center justify-between">
                    <h2
                      id="owned-docs-heading"
                      className="text-xs font-semibold uppercase tracking-wider text-zinc-500"
                    >
                      Owned Documents ({filteredOwned.length})
                    </h2>
                  </div>
                  {filteredOwned.length === 0 ? (
                    <p className="rounded-lg border border-zinc-200 bg-white px-4 py-6 text-center text-sm text-zinc-500">
                      {normalizedQuery
                        ? "No owned documents match your search."
                        : "You have not created any documents yet."}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredOwned.map(renderDocumentRow)}
                    </div>
                  )}
                </section>
              )}

              {showSharedSection && (
                <section aria-labelledby="shared-docs-heading">
                  <div className="mb-3 flex items-center justify-between">
                    <h2
                      id="shared-docs-heading"
                      className="text-xs font-semibold uppercase tracking-wider text-zinc-500"
                    >
                      Shared Documents ({filteredShared.length})
                    </h2>
                  </div>
                  {filteredShared.length === 0 ? (
                    <p className="rounded-lg border border-zinc-200 bg-white px-4 py-6 text-center text-sm text-zinc-500">
                      {normalizedQuery
                        ? "No shared documents match your search."
                        : "No documents have been shared with you yet."}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredShared.map(renderDocumentRow)}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 px-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-lg">
            <h2
              id="delete-dialog-title"
              className="text-base font-semibold text-zinc-900"
            >
              Delete document?
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              This will permanently delete{" "}
              <span className="font-medium text-zinc-900">
                {deleteTarget.title}
              </span>{" "}
              and revoke access for all collaborators.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deletingId === deleteTarget.id}
                className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deletingId === deleteTarget.id}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingId === deleteTarget.id && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      <ImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
      />
    </div>
  );
}
