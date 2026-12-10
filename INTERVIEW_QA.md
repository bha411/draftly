# Engineering Interview Q&A — Draftly

Practical, accurate answers grounded in Draftly's actual codebase.

---

### 1. Why did you choose Next.js App Router?
Next.js App Router lets me colocate SSR pages (`/`, `/login`, `/documents/[id]`), REST API Route Handlers (`/api/documents/**`), and the request auth guard (`src/proxy.ts`) in one TypeScript project deployed as a single Vercel unit. Server Components fetch initial documents and permissions on the server using request cookies, avoiding blank loading flashes on authenticated navigation.

### 2. Why Supabase instead of building a custom Node/Express backend and managing Postgres separately?
Supabase gives me managed PostgreSQL, built-in Auth with SSR cookie helpers (`@supabase/ssr`), and native Row Level Security in one setup. That let me invest assessment time into permission boundaries, TipTap JSON modeling, and race-safe autosave instead of writing password hashing, JWT rotation, and session boilerplate from scratch.

### 3. Why TipTap for the rich-text editor?
TipTap is built on ProseMirror, supports headless React integration (`@tiptap/react`), and natively reads/writes structured JSON (`editor.getJSON()`). That fits cleanly with PostgreSQL `jsonb`, gives deterministic mark/node control (H1–H3, Bold, Italic, Underline, lists, undo/redo), and cleanly supports `editable: false` for `viewer` roles.

### 4. How is document content represented in the database?
`public.documents.content` is a `jsonb` column storing the TipTap document AST (`{"type":"doc","content":[...]}`). Both client-created documents and `.txt`/`.md` imports serialize to this exact shape and pass Zod validation (`tiptapDocumentSchema`) before persistence. Unlike HTML strings, structured JSON avoids XSS-prone `dangerouslySetInnerHTML` and keeps Markdown import round-tripping predictable.

### 5. How does autosave work?
Edits to either the title input or TipTap editor increment a monotonic revision counter (`markRevisionDirty`) and reset an 800 ms debounce timer. When the timer fires (or the user clicks **Save** / **Retry Save**), `performSave` sends `PATCH /api/documents/[id]` with the latest title and TipTap JSON snapshot. Importantly, server save responses never call `editor.commands.setContent(...)`, so cursor position and selections never jump while typing.

### 6. How do you prevent stale saves or race conditions?
`src/lib/autosave.ts` tracks `latestRevision`, `lastSavedRevision`, and `inFlightRevisions`. Every save request captures its target `revision`.
- If `rev 1` finishes while `rev 2` is still pending or in-flight, `lastSavedRevision` becomes `1 < latestRevision (2)`, so the status stays `Saving...` rather than falsely showing `Saved`.
- If `rev 1` resolves or errors *after* `rev 2` already succeeded, `1 <= lastSavedRevision (2)`, so the stale response cannot overwrite `lastSavedAt` or flip status back to `Error`.
- If the newest revision fails, content remains in editor state, `Save failed` + **Retry Save** appear, and `beforeunload` + a custom leave confirmation modal warn before exiting.

### 7. How are permissions enforced (and what is the difference between UI checks and server/DB enforcement)?
Permissions flow from a single pure function—`resolveDocumentPermissions` in `src/lib/permissions.ts`—mapping `(userId, ownerId, sharePermission)` to `{ role, canRead, canEdit, canShare, canDelete, isOwner }`.
- **UI restrictions** (hiding the toolbar for `viewer`, hiding **Share**/**Delete** for `editor`) improve UX and prevent accidental invalid actions, but they are **not** security boundaries.
- **Server & DB enforcement** are the true security boundaries: every API Route Handler verifies the user via `supabase.auth.getUser()`, checks `resolveDocumentPermissions`, and runs queries through the user's Supabase JWT so PostgreSQL RLS independently enforces the exact same rules.

### 8. What is the difference between authentication and authorization in Draftly?
**Authentication** verifies *who* the user is (`src/proxy.ts` and `supabase.auth.getUser()` validating the Supabase Auth session cookie). **Authorization** determines *what* that authenticated user is allowed to do on a specific document (`owner`, `editor`, `viewer`, or `none`) via `resolveDocumentPermissions` and PostgreSQL RLS policies.

### 9. Why is Row Level Security (RLS) important if you already check permissions in Next.js API routes?
RLS provides defense in depth at the database layer. If a future Route Handler forgets a capability check, or if a browser client queries Supabase directly using the public anon key and user session, PostgreSQL itself rejects unauthorized `SELECT`, `INSERT`, `UPDATE`, or `DELETE` operations. In `0001_initial_schema.sql`, I also added an `enforce_immutable_document_owner` trigger so even an `editor` cannot reassign `owner_id` to escalate privileges, plus `SECURITY DEFINER` helpers (`is_document_owner`, `has_document_share`) to avoid circular RLS recursion.

### 10. What happens if an unauthorized user visits `/documents/<another-users-id>`?
First, `src/proxy.ts` redirects unauthenticated requests to `/login?redirectTo=...`. If the user *is* authenticated, `src/app/documents/[id]/page.tsx` runs `getAccessibleDocument(supabase, id, user.id)`. Both RLS and `resolveDocumentPermissions` deny access, so the page renders a clean `Document not found` / `Access denied` card with a **Back to Dashboard** link, and `GET`/`PATCH`/`DELETE` on `/api/documents/[id]` return `404` or `403`.

### 11. How is Markdown imported?
`src/lib/import-parser.ts` parses UTF-8 text without external Markdown runtime dependencies: it normalizes `CRLF`/`LF` line endings, splits paragraphs, parses `#`/`##`/`###` headings, `-`/`*` bullet lists, and `1.` ordered lists, and uses an inline scanner (`parseInlineMarkdown`) to handle `**bold**`, `*italic*`, `***bold+italic***`, and nested marks while preserving unmatched `*` as literal text. The output is validated against `tiptapDocumentSchema` before database insertion.

### 12. What happens when an invalid file is uploaded?
`validateImportFileMeta` rejects files on the client *and* server if: the extension is not `.txt` or `.md`, an explicit non-empty MIME type is outside `text/plain | text/markdown | text/x-markdown`, the file is 0 bytes, or it exceeds 2 MB (`2 * 1024 * 1024` bytes). Server-side `POST /api/documents/import` also checks the actual `arrayBuffer().byteLength` so forged `File.size` metadata cannot bypass the 2 MB limit, returning HTTP `400` with a clear error message.

### 13. How did you test the application, and what is the difference between your unit tests and live integration tests?
I ran `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `npx vitest run` (**5 files, 25 passing tests**). The Vitest suite covers pure unit logic (`permissions.test.ts`, `validation.test.ts`, `import-parser.test.ts`, `autosave.test.ts`) and a mocked React component test (`DocumentEditorClient.test.tsx` with mocked `next/navigation`). By contrast, live integration tests exercise real network calls, cookies, and PostgreSQL RLS. In this project, live schema existence (`profiles`, `documents`, `document_shares`), `anon` RLS isolation (`200 []`), and public production redirects/401s were verified via HTTP probes, while live two-account sharing was tested manually by the author rather than automated in CI.

### 14. What is the difference between debounced autosave and real-time collaboration—and what is not implemented?
Debounced autosave periodically persists one user's local document snapshot via HTTP `PATCH` (last-writer-wins). Real-time collaboration streams incremental operations/CRDT updates across connected clients so multiple users see live cursors and merge concurrent keystrokes without overwriting each other. Draftly intentionally omits CRDT real-time co-editing, inline comments/suggestions, version history, and AI writing features.

### 15. How would you add real-time collaboration to Draftly?
I would integrate Yjs (`@tiptap/extension-collaboration` and `@tiptap/extension-collaboration-cursor`) over a WebSocket sync provider (such as Hocuspocus or Supabase Realtime broadcast channels), authenticating WebSocket room joins against the same `documents` / `document_shares` permission model and periodically snapshotting Yjs state back into `documents.content` `jsonb`.

### 16. What would you improve with another 2–4 hours?
1. Add optimistic concurrency checking (`expectedUpdatedAt` precondition in `PATCH /api/documents/[id]`) to warn when two editors edit concurrently.
2. Add an automated live Supabase RLS integration test script (using `supabase start` or dedicated test accounts) and Vitest tests for `DashboardClient` and API routes.
3. Add document rename/export (`.md` / `.txt` download) from the dashboard/editor.

### 17. What was the hardest engineering decision, and what did AI generate vs. what did you verify/change?
The hardest decision was balancing concurrency safety with simplicity in autosave and RLS. AI accelerated scaffolding, UI components, Zod schemas, and unit test generation, but inspecting actual code and docs caught several real issues I had to change: migrating Next.js 16 `middleware.ts` to `src/proxy.ts` and removing `cacheComponents` SSR conflicts, fixing TipTap v3's bundled `Underline` conflict and `shouldRerenderOnTransaction` default, fixing an out-of-order autosave state bug revealed by Vitest (`src/lib/autosave.ts`), and adding `enforce_immutable_document_owner` in SQL so an `editor` could never reassign `owner_id`.
