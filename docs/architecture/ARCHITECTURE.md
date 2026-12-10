# Draftly Architecture

## 1. What is Draftly?

**Draftly** is a collaborative rich-text document editor built with Next.js (App Router), TypeScript, Tailwind CSS, TipTap, and Supabase (PostgreSQL + Auth). It delivers a focused, production-deployed product slice: authenticated document CRUD, structured TipTap JSON persistence, race-safe debounced autosave, `.txt`/`.md` file import, and owner-controlled sharing (`viewer` and `editor` roles) enforced at both the application layer and PostgreSQL Row Level Security (RLS).

---

## 2. Main Application Layers

```mermaid
flowchart LR
  Browser["Browser (React 19 + TipTap v3)"]
  Proxy["Next.js Proxy (src/proxy.ts)"]
  Pages["App Router SSR Pages (/ , /login, /documents/[id])"]
  API["API Route Handlers (/api/documents/**)"]
  Shared["Shared Pure Logic (permissions.ts, validation.ts, autosave.ts, import-parser.ts)"]
  Supabase["Supabase SSR / Auth (@supabase/ssr)"]
  Postgres["PostgreSQL + Triggers + RLS"]

  Browser -->|HTTPS + Cookies| Proxy
  Proxy -->|Session refresh / auth redirect| Pages
  Browser -->|fetch JSON / FormData| API
  Pages --> Shared
  API --> Shared
  Pages --> Supabase
  API --> Supabase
  Supabase --> Postgres
```

- **Presentation & Editor Layer (`src/components/`):** `AuthForm`, `DashboardClient`, `ImportModal`, `DocumentEditorClient`, `EditorToolbar`, and `ShareModal`.
- **Routing & Auth Boundary (`src/proxy.ts`, `src/app/`):** Next.js 16 request proxy for session cookie refresh and route redirects, Server Components for SSR initial data loading, and REST Route Handlers under `src/app/api/documents/**`.
- **Domain & Security Logic (`src/lib/`):** Pure TypeScript modules for permission resolution, Zod validation, monotonic autosave state transitions, and `.txt`/`.md` parsing.
- **Persistence & Security Layer (`supabase/migrations/0001_initial_schema.sql`):** PostgreSQL tables (`profiles`, `documents`, `document_shares`), triggers, `SECURITY DEFINER` RLS helpers, and strict RLS policies.

---

## 3. How Authentication Works

- **Supabase Auth (`@supabase/ssr`):** `AuthForm.tsx` signs users in or registers them via `supabase.auth.signInWithPassword` and `supabase.auth.signUp`. `/auth/callback` (`src/app/auth/callback/route.ts`) exchanges confirmation codes via `exchangeCodeForSession`.
- **Proxy Session Guard (`src/proxy.ts` + `src/lib/supabase/middleware.ts`):** Refreshes SSR cookies on every matched request, redirects unauthenticated page requests to `/login?redirectTo=...`, and redirects signed-in users away from `/login` to `/`.
- **Zero Trust in Client IDs:** Every Server Component and API Route Handler independently calls `supabase.auth.getUser()` and derives `owner_id` or acting `user.id` exclusively from the verified Supabase session.
- **Automatic Profile Sync:** `on_auth_user_created` (`handle_new_user()`, `SECURITY DEFINER`) inserts/updates `public.profiles` (`id`, `email`, `full_name`) whenever a user registers in `auth.users`.

---

## 4. How Documents Are Stored

Documents are stored in `public.documents`:
- `id uuid primary key default gen_random_uuid()`
- `title text not null` (1–200 trimmed characters enforced by Zod + SQL `check` constraints)
- `content jsonb not null` storing the full **TipTap JSON** AST (`{"type":"doc","content":[...]}`)
- `owner_id uuid not null references public.profiles(id) on delete cascade`
- `created_at` and `updated_at` (`set_documents_updated_at` trigger)

Storing TipTap JSON in `jsonb` preserves exact node and mark semantics (headings, nested bold/italic/underline marks, ordered/bullet lists) without HTML sanitization drift or lossy plain-text flattening.

---

## 5. How the Rich-Text Editor Works

- Built on `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, and `@tiptap/pm` inside `DocumentEditorClient.tsx`.
- **Single Initialization Per Document:** `useEditor(..., [initialDocument.id])` initializes TipTap once per document ID with `immediatelyRender: false` (preventing Next.js SSR hydration mismatches) and `shouldRerenderOnTransaction: true` (keeping toolbar `aria-pressed` states synced).
- **Cursor Preservation:** Autosave responses never call `editor.commands.setContent(...)`, ensuring typing position and text selection remain undisturbed during saves.
- **Formatting Controls (`EditorToolbar.tsx`):** Bold, Italic, Underline, Paragraph, Headings `H1`–`H3`, Bullet List, Numbered List, Undo, and Redo.

---

## 6. How Autosave Works

Autosave is driven by an 800 ms debounce timer plus a pure monotonic revision state machine in `src/lib/autosave.ts`:
1. Every title or TipTap edit calls `markRevisionDirty()`, incrementing `latestRevision` monotonically (`1, 2, 3...`) and setting status to `saving`.
2. When the debounce fires (or the user clicks **Save** / **Retry Save**), `performSave(targetRevision)` calls `startSaveRevision` and sends `PATCH /api/documents/[id]`.
3. On response, `completeSaveRevision` / `failSaveRevision` checks `targetRevision` against `lastSavedRevision`, `latestRevision`, and `inFlightRevisions`:
   - If an older request (`rev 1`) resolves while `rev 2` is still pending/in-flight, status stays `saving` (never prematurely flipping to `Saved`).
   - If an older request settles (success or error) *after* a newer revision already saved, it cannot overwrite `lastSavedAt` or turn `Saved` back into `Error`.
   - If the latest revision fails, local editor state stays intact, status displays `Save failed` with **Retry Save**, and `beforeunload` + an in-app **Unsaved changes** modal guard against accidental navigation loss.

---

## 7. How File Import Works

- Implemented in `ImportModal.tsx`, `src/app/api/documents/import/route.ts`, and `src/lib/import-parser.ts`.
- **Dual Client + Server Validation (`validateImportFileMeta`):** Restricts uploads to `.txt` and `.md`, checks MIME type (`text/plain`, `text/markdown`, `text/x-markdown`, or `""` only when extension is valid), rejects `0`-byte files, and caps size at **2 MB** (`2 * 1024 * 1024` bytes), re-verified server-side against `file.arrayBuffer().byteLength`.
- **Conversion:** `.txt` normalizes CRLF/LF and splits paragraphs on blank lines; `.md` parses `#`/`##`/`###` headings, `-`/`*` bullet lists, `1.` numbered lists, paragraphs, and inline `**bold**`, `*italic*`, `***bold+italic***`, and nested marks into Zod-validated TipTap JSON, inserting a new `documents` row owned by the authenticated user.

---

## 8. How Sharing Works

- Accessible only when `capabilities.canShare` is `true` (document owners only).
- `ShareModal.tsx` interacts with `/api/documents/[id]/shares` (`GET`, `POST`) and `/api/documents/[id]/shares/[shareId]` (`PATCH`, `DELETE`).
- Owners invite existing registered users by email (`profiles` lookup restricted to `id, email, full_name`), choose `viewer` or `editor`, update permissions inline, or revoke access.
- Duplicate shares for `(document_id, shared_with_user_id)` are handled cleanly via `upsert(..., { onConflict: "document_id,shared_with_user_id" })`.
- `validateShareTarget` rejects self-sharing and sharing with the document owner.

---

## 9. How Owner / Editor / Viewer Permissions Are Enforced

- **Single Shared Resolver (`src/lib/permissions.ts`):** `resolveDocumentPermissions({ userId, ownerId, sharePermission })` computes `{ role, canRead, canEdit, canShare, canDelete, isOwner }` for `owner`, `editor`, `viewer`, and `none`.
- **UI Enforcement:** `viewer` sees a `View only` banner, hidden toolbar, read-only title, TipTap `editable: false`, and no Save/Share/Delete actions; `editor` can edit/autosave but sees no Share or Delete controls.
- **Server Route Enforcement:** Every Route Handler checks `getAccessibleDocument()` and rejects unauthorized `PATCH`/`DELETE`/share calls with `403` or `404`.
- **Database Enforcement:** PostgreSQL RLS independently enforces the exact same matrix even if API routes are bypassed.

---

## 10. How Database Access Is Secured

- RLS is enabled on `profiles`, `documents`, and `document_shares`.
- **Recursion Prevention:** Because `documents` policies check `document_shares` and vice versa, cross-table checks use `SECURITY DEFINER`, `STABLE` SQL functions (`public.is_document_owner`, `public.has_document_share`) with `set search_path = public`.
- **Privilege Escalation Guards:**
  - `enforce_immutable_document_owner` trigger blocks any `owner_id` reassignment on `UPDATE`.
  - `enforce_no_owner_share` trigger + `document_shares` RLS policies ensure only the document owner can insert/update/delete shares and cannot share with themselves.
  - `SUPABASE_SERVICE_ROLE_KEY` is never referenced in application or browser code.

---

## 11. Validation and Error Handling

- **Zod Schemas (`src/lib/validation.ts`):** Validates auth inputs, UUIDs, document titles (`1–200` chars), TipTap JSON structure (`type: "doc"`, recursive node/mark schema), share requests (`viewer | editor`), and import file metadata.
- **Error Handling:** API routes return structured JSON errors (`400`, `401`, `403`, `404`, `500`), `/documents/[id]` renders clean access-denied/not-found states, and missing `.env.local` values render a safe setup banner instead of crashing.

---

## 12. Automated Tests

Implemented in Vitest + Testing Library (`npx vitest run` — **5 files, 25 tests**):
- `src/lib/__tests__/permissions.test.ts` (7 tests): `owner`, `editor`, `viewer`, `none`, invalid role strings, precedence.
- `src/lib/__tests__/validation.test.ts` (8 tests): titles, TipTap JSON, share roles, self/owner share rejection, file size/extension/MIME edge cases.
- `src/lib/__tests__/import-parser.test.ts` (5 tests): `.txt` CRLF/whitespace, `.md` headings/lists/nested marks, unmatched `*`, title derivation.
- `src/lib/__tests__/autosave.test.ts` (3 tests): out-of-order completions, stale errors after newer saves, retry recovery.
- `src/components/__tests__/DocumentEditorClient.test.tsx` (2 tests): mocked router verifying `viewer` read-only UI and `owner` dirty back-navigation modal.

---

## 13. Trade-Offs & Deliberate Scope Cuts

Rather than attempting a partial Google Docs clone, Draftly focuses on a clean, verifiable collaborative slice:
- **No CRDT / WebSocket simultaneous co-editing:** Concurrent edits use debounced last-writer-wins autosave instead of Yjs/WebSockets, eliminating operational-transform infrastructure complexity.
- **No inline comments or suggestion mode.**
- **No document version history / diff snapshots.**
- **No AI writing assistant or separate backend microservices:** Next.js App Router + Supabase provides a cohesive, low-ops deployment footprint.

---

## 14. Improvements With Another 2–4 Hours

1. **Optimistic Concurrency Check:** Pass `expectedUpdatedAt` in `PATCH /api/documents/[id]` so two concurrent editors receive a conflict notice instead of silently overwriting each other.
2. **Automated Live RLS Integration Tests:** Add a Vitest integration suite running against local `supabase start` (or CI test users) to assert all RLS boundaries automatically.
3. **API Route & Dashboard Unit Tests:** Add handler-level tests for `/api/documents/**` and component tests for `DashboardClient`, `ImportModal`, and `ShareModal`.
4. **Live Co-Editing Path:** Layer Yjs (`@tiptap/extension-collaboration`) over Supabase Realtime broadcast channels for simultaneous multi-cursor editing.
