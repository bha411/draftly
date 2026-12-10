# Draftly — 4-Minute Walkthrough Video Script

**Target Duration:** ~4 minutes 10 seconds  
**Spoken Word Count:** ~510 words (natural speaking pace ~125–135 wpm with brief UI pauses)  
**Production URL:** `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`

---

### Segment 1 — Introduction (`0:00–0:25`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `0:00–0:25` | Have a clean browser window open at `/login` (`https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/login`). Keep cursor still as you introduce the app. | "Hi, I'm Bhavya, and this is Draftly—a collaborative rich-text document editor built with Next.js, TypeScript, TipTap, and Supabase. For this assessment, I focused on delivering a tight, reliable core product slice: authenticated document management, structured rich-text editing with race-safe autosave, file import, and role-based sharing enforced at both the API and database layers." | Clear problem framing, pragmatic scope discipline, and a live production deployment rather than a local-only demo. |

---

### Segment 2 — Authentication and Dashboard (`0:25–0:55`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `0:25–0:40` | On `/login`, point to the **Sign In / Create Account** tabs. Type your demo account email and password, then click **Sign in to Draftly**. | "Access is guarded by Supabase Auth and Next.js proxy middleware. Unauthenticated requests redirect to `/login`, and session cookies are verified server-side on every request." | Real session-cookie SSR authentication (`@supabase/ssr`, `src/proxy.ts`) rather than client-only route hiding. |
| `0:40–0:55` | On Dashboard (`/`), point to the left sidebar (**All Documents**, **Owned by Me**, **Shared with Me**), type a quick term into **Search documents by title...** and clear it, then click **New Document**. | "Once signed in, the dashboard separates **Owned Documents** from **Shared Documents** with clear role badges and search filtering. Clicking **New Document** validates a blank TipTap JSON payload on the server, ties `owner_id` to the session user, and opens the editor." | Clean SaaS dashboard separation, server-derived ownership (`supabase.auth.getUser()`), and instant document creation. |

---

### Segment 3 — Rich-Text Editing (`0:55–1:45`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `0:55–1:15` | Click the document title field at the top, select `"Untitled document"`, and type `Product Launch Plan`. Click into the editor body and type a short overview paragraph. | "Inside the editor, TipTap is initialized once per document ID so cursor position and text selection stay undisturbed while typing. Unlike plain-text editors, Draftly persists the document as structured TipTap JSON inside a PostgreSQL `jsonb` column." | Single-initialization TipTap lifecycle (`immediatelyRender: false`) and structured `jsonb` persistence instead of lossy HTML/string flattening. |
| `1:15–1:45` | Type `Overview` and click **H2** (`Heading 2`). On the next line, type a sentence and toggle **Bold**, **Italic**, and **Underline** on selected words. Click **Bullet List** to add two milestone bullets, toggle **Numbered List** on a short step list, and click **Undo** then **Redo** once. | "The toolbar supports headings H1 through H3, paragraphs, bold, italic, underline, bullet and numbered lists, and undo/redo history—all serialized cleanly in JSON and validated with Zod before hitting the database." | Complete rich-text editing flow with accessible toolbar controls (`aria-pressed`) and Zod schema validation. |

---

### Segment 4 — Autosave and Persistence (`1:45–2:10`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `1:45–2:10` | Type one more line so the top-right badge switches to **Saving...**, then wait ~1 second until it flips to **Saved** with an updated timestamp. Refresh the browser page (`Ctrl+R` / `Cmd+R`) to show the title and formatted content reload intact. | "Edits trigger a debounced autosave backed by a monotonic revision counter. Each save captures its revision number, so if an older request resolves late—or fails after a newer revision already saved—it never overwrites newer state or falsely marks pending edits as Saved. Reloading confirms full persistence." | Race-safe monotonic revision tracking (`src/lib/autosave.ts`), manual Save/Retry + `beforeunload` dirty guard, and PostgreSQL persistence. |

---

### Segment 5 — File Import (`2:10–2:35`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `2:10–2:35` | Click **Dashboard**, then click **Import File**. Point out the `.txt` / `.md` up to `2 MB` notice. Briefly select a `.pdf` (or note the error) if prepped, or directly select `sample-launch-notes.md`, confirm the derived title, and click **Import Document**. | "From the dashboard, users can import `.txt` and `.md` files up to 2 megabytes. Extension, MIME type, and actual byte length are checked on both client and server, and Markdown headings, lists, and nested bold or italic marks are parsed directly into validated TipTap JSON." | Dual client/server validation (`validateImportFileMeta` + server `arrayBuffer().byteLength`) and custom AST-style Markdown-to-TipTap conversion. |

---

### Segment 6 — Sharing and Permissions (`2:35–3:15`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `2:35–3:15` | Open **Share** from the editor header. Enter Account B's email, select **Viewer**, click **Share**. Switch to your second browser window (Account B), refresh `/`, open the shared doc (point out **View only** banner and hidden toolbar). Return to Account A, switch Account B to **Editor**, then click **Revoke**. *(If Account B isn't open live, show `src/lib/permissions.ts` and `0001_initial_schema.sql` in the IDE instead—never fake a flow.)* | "Only document owners see the **Share** button. Here I can invite another registered user as a **Viewer** or **Editor**, update their role, or revoke access. Viewers get read-only access with the toolbar hidden; editors can edit content but cannot delete or share. Crucially, UI checks only reflect permissions—actual enforcement happens in our shared permission resolver and PostgreSQL Row Level Security policies." | Defense-in-depth authorization: shared `resolveDocumentPermissions` module mirrored 1:1 by Supabase PostgreSQL RLS + immutable `owner_id` trigger. |

---

### Segment 7 — Engineering Decisions and Architecture (`3:15–3:45`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `3:15–3:45` | Briefly show [ARCHITECTURE.md](file:///c:/Users/festi/Documents/Ajaia%20assignment/ARCHITECTURE.md) or split view of `src/lib/permissions.ts` and `supabase/migrations/0001_initial_schema.sql`, then run or show `npx vitest run` output. | "Architecturally, Next.js App Router handles SSR auth and validated REST routes, while Supabase provides Auth and PostgreSQL with `SECURITY DEFINER` RLS helpers to prevent policy recursion. Skipping real-time CRDTs and comment threads kept the scope focused on rock-solid persistence, permissions, and 25 automated Vitest checks." | Thoughtful architectural trade-offs, RLS recursion awareness, and honest test coverage. |

---

### Segment 8 — AI Workflow and Conclusion (`3:45–4:10`)

| Timestamp | Screen/action | Exact narration | What it demonstrates |
|---|---|---|---|
| `3:45–4:10` | Return to the live Draftly dashboard on Vercel. | "I used Antigravity with Gemini to accelerate scaffolding, TipTap wiring, and unit tests, while manually reviewing security boundaries—like preventing editors from mutating `owner_id` in RLS and catching an out-of-order autosave edge case via Vitest. Thanks for watching, and feel free to explore the live deployment." | Mature, engineering-led AI workflow with concrete verification and accountability. |
