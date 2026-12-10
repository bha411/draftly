# Draftly Architecture

## System Overview

Draftly is a full-stack Next.js App Router application backed by Supabase Auth and PostgreSQL.

```text
Browser (React 19 + TipTap v3)
  ├── /login                -> Supabase Auth (sign in / sign up)
  ├── /                     -> Dashboard Server Component + DashboardClient + ImportModal
  ├── /documents/[id]       -> Document Server Component + DocumentEditorClient + ShareModal
  └── Fetch API calls       -> Next.js Route Handlers (/api/documents/*)
                                 ├── supabase.auth.getUser() (server session verification)
                                 ├── Zod validation (src/lib/validation.ts)
                                 ├── Permission check (src/lib/permissions.ts)
                                 └── Supabase SSR client -> PostgreSQL (RLS enforced)
```

### Auth Boundary (`src/proxy.ts` & `src/lib/supabase/middleware.ts`)
Next.js 16 uses `src/proxy.ts` (the Node.js replacement for `middleware.ts`) to refresh Supabase SSR session cookies on every matched request, redirect unauthenticated page requests to `/login`, and redirect authenticated users away from `/login` to `/`. Every API Route Handler and Server Component independently calls `supabase.auth.getUser()` rather than relying on the proxy alone.

---

## Database Schema & Security / RLS Model

Defined in [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql):

1. **`public.profiles`**
   - Columns: `id` (PK referencing `auth.users(id) on delete cascade`), `email` (`unique`), `full_name`, `created_at`.
   - Populated automatically by the `on_auth_user_created` `SECURITY DEFINER` trigger (`public.handle_new_user()`).
   - Queries in application code explicitly project only `id, email, full_name`.
   - RLS: `SELECT` allowed only for authenticated users (`auth.uid() is not null`); `UPDATE` allowed only for `auth.uid() = id`.

2. **`public.documents`**
   - Columns: `id`, `title` (1–200 chars), `content` (`jsonb` storing structured TipTap document JSON), `owner_id`, `created_at`, `updated_at`.
   - `set_documents_updated_at` trigger updates `updated_at` automatically.
   - `enforce_immutable_document_owner` `BEFORE UPDATE` trigger prevents `owner_id` reassignment even by shared editors.
   - RLS:
     - `SELECT`: `owner_id = auth.uid()` OR shared via `document_shares` (`viewer` or `editor`)
     - `INSERT`: `owner_id = auth.uid()`
     - `UPDATE`: `owner_id = auth.uid()` OR shared as `editor`
     - `DELETE`: `owner_id = auth.uid()` only

3. **`public.document_shares`**
   - Columns: `id`, `document_id`, `shared_with_user_id`, `permission` (`'viewer' | 'editor'`), `created_at`.
   - `UNIQUE (document_id, shared_with_user_id)` prevents duplicate share rows.
   - `enforce_no_owner_share` trigger rejects sharing a document with its own owner at the database level.
   - RLS:
     - `SELECT`: recipient (`shared_with_user_id = auth.uid()`) OR document owner
     - `INSERT` / `UPDATE` / `DELETE`: document owner only, with `shared_with_user_id <> auth.uid()` and valid permission checks.

4. **Circular RLS Recursion Prevention**
   - `documents` policies need to check `document_shares`, and `document_shares` policies need to check `documents`. To avoid PostgreSQL infinite recursion (`42P17`), cross-table checks use `SECURITY DEFINER`, `STABLE` SQL functions (`public.is_document_owner`, `public.has_document_share`) with `set search_path = public`.

5. **Single Shared Application Permission Resolver (`src/lib/permissions.ts`)**
   - `resolveDocumentPermissions({ userId, ownerId, sharePermission })` returns `{ role, canRead, canEdit, canShare, canDelete, isOwner }` across `owner`, `editor`, `viewer`, and `none`.
   - Reused in server helpers (`src/lib/documents-server.ts`), API routes, and client UI components so UI state and server authorization mirror PostgreSQL RLS 1:1.

---

## Major Technical Decisions

- **TipTap JSON (`jsonb`) Persistence & Single-Initialization Lifecycle:**
  TipTap `useEditor` initializes once per `document.id` (`immediatelyRender: false`, `shouldRerenderOnTransaction: true`). Server autosave responses never call `editor.commands.setContent(...)`, preserving the user's cursor and active text selection while typing.
- **Race-Safe Monotonic Revision Autosave (`src/lib/autosave.ts`):**
  Every local title or content edit increments `latestRevision`. Each debounced or manual save captures its target revision. When a save settles, `completeSaveRevision` / `failSaveRevision` compares the settled revision against `latestRevision`, `lastSavedRevision`, and `inFlightRevisions`. Out-of-order responses from older revisions cannot overwrite newer timestamps, prematurely flip status to `Saved`, or overwrite a newer saved state with a stale error.
- **Zero-Dependency Markdown & Text Importer (`src/lib/import-parser.ts`):**
  Parses `.txt` and `.md` directly into validated TipTap JSON (`doc`, `heading`, `paragraph`, `bulletList`, `orderedList`, `listItem`, `text` with `bold`/`italic` marks including nested marks) and enforces size (`<= 2 MB`), extension, and MIME checks on both client and server (`arrayBuffer().byteLength` verified server-side).
- **Next.js 16 `src/proxy.ts` & Dynamic SSR:**
  Removed `cacheComponents: true` from `next.config.ts` so authenticated Server Components reading request `cookies()` execute cleanly on demand without stale `<Activity>` editor mounts across route transitions.

---

## Intentional Scope Cuts

To keep the implementation focused, auditable, and reliable:
- **No real-time CRDT / WebSocket simultaneous co-editing** (last-writer-wins via debounced autosave; concurrent multi-tab editing merges are out of scope).
- **No inline comments or suggestion threads.**
- **No document version history / diff snapshots.**
- **No AI writing assistant or generative text features.**

---

## Future Improvements

- Real-time collaborative cursors and conflict-free merging via Yjs (`@tiptap/extension-collaboration`) + Supabase Realtime or Hocuspocus.
- Optimistic concurrency checks (`updated_at` / version column precondition on `PATCH /api/documents/[id]`) to warn when two editors overwrite each other's latest save.
- Version history snapshots stored in a `document_versions` table.
- Automated Playwright end-to-end tests against a local Supabase CLI stack (`supabase start`) in CI.
