"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  X,
  UserPlus,
  Loader2,
  AlertCircle,
  Trash2,
  Users,
} from "lucide-react";
import type { DocumentShareRecord, SharePermission } from "@/lib/types";
import { shareRequestSchema } from "@/lib/validation";

interface ShareModalProps {
  documentId: string;
  documentTitle: string;
  open: boolean;
  onClose: () => void;
}

export function ShareModal({
  documentId,
  documentTitle,
  open,
  onClose,
}: ShareModalProps) {
  const [shares, setShares] = useState<DocumentShareRecord[]>([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<SharePermission>("viewer");
  const [submitting, setSubmitting] = useState(false);
  const [updatingShareId, setUpdatingShareId] = useState<string | null>(null);
  const [revokingShareId, setRevokingShareId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    async function loadShares() {
      setLoadingShares(true);
      setError(null);
      try {
        const response = await fetch(`/api/documents/${documentId}/shares`);
        const payload = (await response.json().catch(() => ({}))) as {
          shares?: DocumentShareRecord[];
          error?: string;
        };
        if (cancelled) return;
        if (!response.ok) {
          setError(payload.error ?? "Unable to load collaborators.");
          return;
        }
        setShares(payload.shares ?? []);
      } catch {
        if (!cancelled) {
          setError("Network error while loading collaborators.");
        }
      } finally {
        if (!cancelled) {
          setLoadingShares(false);
        }
      }
    }

    void loadShares();
    return () => {
      cancelled = true;
    };
  }, [documentId, open]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = shareRequestSchema.safeParse({ email, permission });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid share input.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        share?: DocumentShareRecord;
        error?: string;
      };

      if (!response.ok || !payload.share) {
        setError(payload.error ?? "Failed to share document.");
        return;
      }

      const savedShare = payload.share;
      setShares((prev) => {
        const exists = prev.some((item) => item.id === savedShare.id);
        if (exists) {
          return prev.map((item) =>
            item.id === savedShare.id ? savedShare : item
          );
        }
        return [...prev, savedShare];
      });
      setEmail("");
      setNotice(
        `Granted ${savedShare.permission} access to ${
          savedShare.recipient?.email ?? parsed.data.email
        }.`
      );
    } catch {
      setError("Network error while sharing document.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdatePermission(
    shareId: string,
    nextPermission: SharePermission
  ) {
    setError(null);
    setNotice(null);
    setUpdatingShareId(shareId);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/shares/${shareId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permission: nextPermission }),
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? "Failed to update permission.");
        return;
      }

      setShares((prev) =>
        prev.map((item) =>
          item.id === shareId ? { ...item, permission: nextPermission } : item
        )
      );
    } catch {
      setError("Network error while updating permission.");
    } finally {
      setUpdatingShareId(null);
    }
  }

  async function handleRevoke(shareId: string) {
    setError(null);
    setNotice(null);
    setRevokingShareId(shareId);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/shares/${shareId}`,
        {
          method: "DELETE",
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? "Failed to revoke access.");
        return;
      }

      setShares((prev) => prev.filter((item) => item.id !== shareId));
    } catch {
      setError("Network error while revoking access.");
    } finally {
      setRevokingShareId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 px-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="share-modal-title"
              className="text-base font-semibold text-zinc-900"
            >
              Share document
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-500">
              {documentTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleInvite} className="mt-5 space-y-3" noValidate>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="share-email-input" className="sr-only">
                Collaborator email
              </label>
              <input
                id="share-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="collaborator@example.com"
                required
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label htmlFor="share-role-select" className="sr-only">
                Permission level
              </label>
              <select
                id="share-role-select"
                value={permission}
                onChange={(e) =>
                  setPermission(e.target.value as SharePermission)
                }
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:w-28"
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              Share
            </button>
          </div>
          <p className="text-xs text-zinc-500">
            Invite an existing registered Draftly user by email. Viewers can
            read only; editors can edit title and content.
          </p>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
          >
            {notice}
          </div>
        )}

        <div className="mt-6">
          <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            People with access ({shares.length})
          </h3>

          {loadingShares ? (
            <div className="flex items-center justify-center py-6 text-sm text-zinc-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Loading collaborators...
            </div>
          ) : shares.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-200 px-4 py-5 text-center text-xs text-zinc-500">
              Not shared with anyone yet.
            </p>
          ) : (
            <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {shares.map((share) => (
                <li
                  key={share.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">
                      {share.recipient?.full_name ||
                        share.recipient?.email ||
                        "Collaborator"}
                    </p>
                    {share.recipient?.email && (
                      <p className="truncate text-xs text-zinc-500">
                        {share.recipient.email}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Permission for ${
                        share.recipient?.email ?? "collaborator"
                      }`}
                      value={share.permission}
                      disabled={
                        updatingShareId === share.id ||
                        revokingShareId === share.id
                      }
                      onChange={(e) =>
                        void handleUpdatePermission(
                          share.id,
                          e.target.value as SharePermission
                        )
                      }
                      className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-700 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="viewer">Viewer</option>
                      <option value="editor">Editor</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => void handleRevoke(share.id)}
                      disabled={revokingShareId === share.id}
                      aria-label={`Revoke access for ${
                        share.recipient?.email ?? "collaborator"
                      }`}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                    >
                      {revokingShareId === share.id ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Revoke
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
