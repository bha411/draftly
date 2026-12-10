"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, X, AlertCircle, Loader2 } from "lucide-react";
import { deriveTitleFromFilename } from "@/lib/import-parser";
import { validateImportFileMeta } from "@/lib/validation";

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function ImportModal({ open, onClose }: ImportModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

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

  function handleFileSelected(file: File | null) {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validation = validateImportFileMeta({
      name: file.name,
      size: file.size,
      type: file.type,
    });

    if (!validation.valid) {
      setSelectedFile(null);
      setError(validation.error ?? "Invalid file.");
      return;
    }

    setSelectedFile(file);
    setTitle(deriveTitleFromFilename(file.name));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!selectedFile) {
      setError("Please select a .txt or .md file to import.");
      return;
    }

    const validation = validateImportFileMeta({
      name: selectedFile.name,
      size: selectedFile.size,
      type: selectedFile.type,
    });

    if (!validation.valid) {
      setError(validation.error ?? "Invalid file.");
      return;
    }

    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (title.trim()) {
        formData.append("title", title.trim());
      }

      const response = await fetch("/api/documents/import", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!response.ok || !payload.document) {
        setError(payload.error ?? "Failed to import document.");
        return;
      }

      onClose();
      router.push(`/documents/${payload.document.id}`);
    } catch {
      setError("Network error while importing file.");
    } finally {
      setImporting(false);
    }
  }

  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 px-4"
    >
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-zinc-900"
            >
              Import file
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Supported formats: <strong>.txt</strong> (plain text) and{" "}
              <strong>.md</strong> (Markdown), up to <strong>2 MB</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="import-file-input"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-4 py-7 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30"
            >
              <Upload className="h-7 w-7 text-zinc-400" aria-hidden="true" />
              <span className="mt-2 text-sm font-medium text-zinc-800">
                {selectedFile ? selectedFile.name : "Choose a .txt or .md file"}
              </span>
              <span className="mt-1 text-xs text-zinc-500">
                {selectedFile
                  ? `${formatFileSize(selectedFile.size)} ready to import`
                  : "Maximum file size: 2 MB"}
              </span>
              <input
                ref={fileInputRef}
                id="import-file-input"
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={(e) =>
                  handleFileSelected(e.target.files?.[0] ?? null)
                }
                className="sr-only"
              />
            </label>
          </div>

          {selectedFile && (
            <div>
              <label
                htmlFor="import-title-input"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-zinc-700"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Document title
              </label>
              <input
                id="import-title-input"
                type="text"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Imported document"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={importing}
              className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={importing || !selectedFile}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {importing && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              Import Document
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
