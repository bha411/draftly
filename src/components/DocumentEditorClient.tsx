"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import {
  ArrowLeft,
  Check,
  AlertCircle,
  Loader2,
  Save,
  RefreshCw,
  Share2,
  Lock,
} from "lucide-react";
import { EditorToolbar } from "@/components/EditorToolbar";
import { ShareModal } from "@/components/ShareModal";
import {
  completeSaveRevision,
  createInitialAutosaveState,
  failSaveRevision,
  hasPendingUnsavedChanges,
  markRevisionDirty,
  startSaveRevision,
  type AutosaveState,
} from "@/lib/autosave";
import { formatExactTimestamp, formatRelativeTimestamp } from "@/lib/format";
import { documentTitleSchema } from "@/lib/validation";
import type {
  DocumentCapabilities,
  DocumentRecord,
  Profile,
  TipTapDocument,
} from "@/lib/types";

const AUTOSAVE_DEBOUNCE_MS = 800;

interface DocumentEditorClientProps {
  initialDocument: DocumentRecord;
  capabilities: DocumentCapabilities;
  ownerProfile: Profile | null;
}

export function DocumentEditorClient({
  initialDocument,
  capabilities,
  ownerProfile,
}: DocumentEditorClientProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialDocument.title);
  const [autosave, setAutosave] = useState<AutosaveState>(() =>
    createInitialAutosaveState(initialDocument.updated_at)
  );
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const titleRef = useRef(initialDocument.title);
  const contentRef = useRef<TipTapDocument>(initialDocument.content);
  const autosaveRef = useRef<AutosaveState>(autosave);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  const updateAutosave = useCallback(
    (updater: (prev: AutosaveState) => AutosaveState) => {
      const next = updater(autosaveRef.current);
      autosaveRef.current = next;
      if (isMountedRef.current) {
        setAutosave(next);
      }
      return next;
    },
    []
  );

  const performSave = useCallback(
    async (targetRevision: number): Promise<boolean> => {
      if (!capabilities.canEdit) {
        return false;
      }

      const titleValidation = documentTitleSchema.safeParse(titleRef.current);
      if (!titleValidation.success) {
        updateAutosave((prev) =>
          failSaveRevision(
            prev,
            targetRevision,
            titleValidation.error.issues[0]?.message ?? "Invalid document title."
          )
        );
        return false;
      }

      updateAutosave((prev) => startSaveRevision(prev, targetRevision));

      try {
        const response = await fetch(`/api/documents/${initialDocument.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: titleValidation.data,
            content: contentRef.current,
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          document?: { updated_at: string };
          error?: string;
        };

        if (!response.ok || !payload.document) {
          updateAutosave((prev) =>
            failSaveRevision(
              prev,
              targetRevision,
              payload.error ?? "Unable to save changes."
            )
          );
          return false;
        }

        // Note: intentionally do NOT reset TipTap editor content here so cursor
        // position and active text selection remain completely undisturbed.
        updateAutosave((prev) =>
          completeSaveRevision(prev, targetRevision, payload.document?.updated_at)
        );
        return true;
      } catch {
        updateAutosave((prev) =>
          failSaveRevision(
            prev,
            targetRevision,
            "Network error while saving. Your changes are preserved locally."
          )
        );
        return false;
      }
    },
    [capabilities.canEdit, initialDocument.id, updateAutosave]
  );

  const scheduleAutosave = useCallback(() => {
    if (!capabilities.canEdit) return;

    const { state: nextState, revision } = markRevisionDirty(
      autosaveRef.current
    );
    autosaveRef.current = nextState;
    setAutosave(nextState);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void performSave(revision);
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [capabilities.canEdit, performSave]);

  const handleManualSave = useCallback(async () => {
    if (!capabilities.canEdit) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    let targetRevision = autosaveRef.current.latestRevision;
    if (targetRevision === 0) {
      const marked = markRevisionDirty(autosaveRef.current);
      autosaveRef.current = marked.state;
      setAutosave(marked.state);
      targetRevision = marked.revision;
    }

    return performSave(targetRevision);
  }, [capabilities.canEdit, performSave]);

  // Initialize TipTap editor instance ONCE per document ID
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          underline: false,
          heading: { levels: [1, 2, 3] },
        }),
        Underline,
      ],
      content: initialDocument.content,
      editable: capabilities.canEdit,
      immediatelyRender: false,
      shouldRerenderOnTransaction: true,
      onUpdate: ({ editor: activeEditor }) => {
        if (!capabilities.canEdit) return;
        contentRef.current = activeEditor.getJSON() as TipTapDocument;
        scheduleAutosave();
      },
    },
    [initialDocument.id]
  );

  useEffect(() => {
    if (editor && editor.isEditable !== capabilities.canEdit) {
      editor.setEditable(capabilities.canEdit);
    }
  }, [editor, capabilities.canEdit]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const isDirty = hasPendingUnsavedChanges(autosave);

  useEffect(() => {
    if (!isDirty) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isDirty]);

  function handleTitleChange(nextTitle: string) {
    if (!capabilities.canEdit) return;
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    scheduleAutosave();
  }

  function handleBackClick() {
    if (hasPendingUnsavedChanges(autosaveRef.current)) {
      setLeaveConfirmOpen(true);
      return;
    }
    router.push("/");
  }

  async function handleSaveAndLeave() {
    const saved = await handleManualSave();
    if (saved) {
      setLeaveConfirmOpen(false);
      router.push("/");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fb]">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={handleBackClick}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Dashboard</span>
            </button>

            <div className="min-w-0 flex-1">
              {capabilities.canEdit ? (
                <>
                  <label htmlFor="document-title-input" className="sr-only">
                    Document title
                  </label>
                  <input
                    id="document-title-input"
                    type="text"
                    value={title}
                    maxLength={200}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Untitled document"
                    className="w-full truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-zinc-900 transition hover:border-zinc-200 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </>
              ) : (
                <h1 className="truncate px-2 py-1 text-base font-semibold text-zinc-900">
                  {title}
                </h1>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-2 text-xs text-zinc-500">
                <span className="capitalize">
                  Role: <strong className="font-medium text-zinc-700">{capabilities.role}</strong>
                </span>
                {ownerProfile && !capabilities.isOwner && (
                  <span className="truncate">
                    Owner: {ownerProfile.full_name || ownerProfile.email}
                  </span>
                )}
                {autosave.lastSavedAt && (
                  <span title={formatExactTimestamp(autosave.lastSavedAt)}>
                    Last modified {formatRelativeTimestamp(autosave.lastSavedAt)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Autosave status badge */}
            {capabilities.canEdit ? (
              <div
                aria-live="polite"
                className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium"
              >
                {autosave.status === "saving" && (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-indigo-600"
                      aria-hidden="true"
                    />
                    <span className="text-zinc-700">Saving...</span>
                  </>
                )}
                {autosave.status === "saved" && (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-700">Saved</span>
                  </>
                )}
                {autosave.status === "idle" && (
                  <span className="text-zinc-500">Saved</span>
                )}
                {autosave.status === "error" && (
                  <>
                    <AlertCircle
                      className="h-3.5 w-3.5 text-red-600"
                      aria-hidden="true"
                    />
                    <span className="text-red-700">Save failed</span>
                  </>
                )}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-100 px-2.5 py-1.5 text-xs font-medium text-zinc-700">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                View only
              </span>
            )}

            {capabilities.canEdit && (
              <button
                type="button"
                onClick={() => void handleManualSave()}
                disabled={autosave.status === "saving"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60 ${
                  autosave.status === "error"
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {autosave.status === "error" ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry Save
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Save
                  </>
                )}
              </button>
            )}

            {capabilities.canShare && (
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share
              </button>
            )}
          </div>
        </div>

        {autosave.status === "error" && autosave.errorMessage && (
          <div
            role="alert"
            className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 sm:px-6"
          >
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
              <span>{autosave.errorMessage}</span>
              <button
                type="button"
                onClick={() => void handleManualSave()}
                className="font-semibold underline hover:no-underline"
              >
                Retry now
              </button>
            </div>
          </div>
        )}

        {!capabilities.canEdit && (
          <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-2 text-xs text-zinc-600 sm:px-6">
            <div className="mx-auto max-w-5xl">
              View-only access — you can read this document, but editing is disabled.
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
          {capabilities.canEdit && <EditorToolbar editor={editor} />}

          <div className="draftly-editor px-6 py-6 sm:px-10 sm:py-8">
            <EditorContent editor={editor} />
          </div>
        </div>
      </main>

      {leaveConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 px-4"
        >
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-lg">
            <h2
              id="leave-dialog-title"
              className="text-base font-semibold text-zinc-900"
            >
              Unsaved changes
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              You have unsaved edits that have not finished saving to the server.
              What would you like to do before leaving?
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setLeaveConfirmOpen(false)}
                className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeaveConfirmOpen(false);
                  router.push("/");
                }}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
              >
                Discard & Leave
              </button>
              <button
                type="button"
                onClick={() => void handleSaveAndLeave()}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Save & Leave
              </button>
            </div>
          </div>
        </div>
      )}
      {capabilities.canShare && (
        <ShareModal
          documentId={initialDocument.id}
          documentTitle={title}
          open={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
        />
      )}
    </div>
  );
}
