# Draftly — All-in-One Video Recording & Assessment Playbook

**Use only this single document while recording.** It combines your pre-recording setup, sample content, exact mouse clicks, word-for-word spoken script (~4 minutes 10 seconds), and the assessment concepts you are demonstrating at each step so you understand the entire system end to end.

**Live Production URL:** `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`

---

## 1. Quick Mental Model (Understand the Whole System in 60 Seconds)

Before recording, keep these five core points in mind—together they answer what the assessment evaluates:

1. **Product Slice:** Draftly focuses on authenticated rich-text editing, race-safe persistence, `.txt`/`.md` import, and owner-controlled sharing (`owner`, `editor`, `viewer`), intentionally omitting CRDT live cursors, comments, and version history.
2. **Auth Boundary (`src/proxy.ts` + `@supabase/ssr`):** Every page request refreshes Supabase session cookies in Next.js 16 Proxy; every Server Component and API Route Handler independently verifies identity via `supabase.auth.getUser()` (never trusting client-sent user IDs).
3. **Structured Editor & Monotonic Autosave:** TipTap initializes once per document ID (`immediatelyRender: false`) and stores structured JSON (`jsonb`) in PostgreSQL. An 800 ms debounced autosave uses a monotonic revision counter (`src/lib/autosave.ts`) so late or failed older save responses never overwrite newer saves or falsely display `Saved`.
4. **Defense-in-Depth Permissions:** A single pure resolver (`resolveDocumentPermissions` in `src/lib/permissions.ts`) drives UI visibility, server route checks (`403`/`404`), and matches PostgreSQL Row Level Security (RLS) policies + an immutable `owner_id` trigger (`0001_initial_schema.sql`).
5. **Honest Verification & AI Discipline:** `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `npx vitest run` (**25/25 tests across 5 files**) pass locally; live unauthenticated production/Supabase probes pass; live multi-account sharing passed manual end-to-end testing on the production deployment (automated CI two-account RLS tests are not run).

---

## 2. Pre-Recording Setup (Do Before Pressing Record)

- **Browser Window 1 (Main Profile):** Open `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/login` (signed out). Zoom `100%`–`110%`. Close unrelated tabs and hide personal bookmarks.
- **Browser Window 2 (Incognito / Second Profile — optional for live sharing demo):** Sign in as a second confirmed account (**Account B**) at `/` and minimize behind Window 1. *(If a second confirmed account isn't open due to Supabase's email rate limit, keep `src/lib/permissions.ts` and `supabase/migrations/0001_initial_schema.sql` open in VS Code instead—never fake a live flow.)*
- **IDE / Terminal Window (for Step 7):** Have `npx vitest run` output (or `docs/architecture/ARCHITECTURE.md`) ready in a background window.
- **Prepare Two Local Test Files on Desktop:**
  1. `launch-notes.md`:
     ```markdown
     # Product Launch Notes

     Launch readiness for **Draftly** with *role-based sharing* enabled.

     ## Checklist
     - Verify **viewer** and *editor* access
     - Confirm autosave persistence

     1. Run automated tests
     2. Ship production build
     ```
  2. `release-summary.txt` (optional backup):
     ```text
     Release Summary

     All core document flows are deployed on Vercel and backed by Supabase RLS.
     ```
- **Privacy & Audio Check:** Turn on **Do Not Disturb**, never open `.env.local` or Supabase API keys on screen, and test mic clarity for 5 seconds.

---

## 3. Sample Content to Enter in Step 3 (`Product Launch Plan`)

Keep this open in a small scratch note to type or paste cleanly:

- **Title:** `Product Launch Plan`
- **Body:**
  - Heading 2: `Overview`
  - Paragraph: `Draftly gives teams a fast workspace for structured specs with **role-safe sharing** and *race-safe* autosave.`
  - Bullet list:
    - `Verify viewer read-only mode`
    - `Confirm editor persistence`
  - Numbered list:
    1. `Finalize Supabase RLS`
    2. `Deploy to Vercel`

---

## 4. Step-by-Step Recording Script (`0:00–4:10`)

### Step 1 — Introduction (`0:00–0:25`)
- **Screen / Action:** Window 1 on `/login`. Keep cursor steady.
- **Say:**
  > "Hi, I'm Bhavya, and this is Draftly—a collaborative rich-text document editor built with Next.js, TypeScript, TipTap, and Supabase. For this assessment, I prioritized a cohesive, reliable product slice: authenticated document management, structured rich-text editing with race-safe autosave, file import, and role-based sharing enforced at both the API and PostgreSQL layers."
- **Assessment Point Covered:** Turning an open-ended prompt into a focused, production-deployed product slice.

### Step 2 — Authentication & Dashboard (`0:25–0:55`)
- **Screen / Action:**
  1. Point to **Sign In / Create Account** tabs, enter your email and password, click **Sign in to Draftly**.
  2. On `/`, point to sidebar (**All Documents**, **Owned by Me**, **Shared with Me**), type a quick word in **Search documents by title...** and clear it, then click **New Document**.
- **Say:**
  > "Authentication uses Supabase Auth with `@supabase/ssr` and a Next.js proxy guard (`src/proxy.ts`), redirecting unauthenticated visitors to `/login`. On the dashboard, documents are separated into **Owned** and **Shared** sections with role badges and search. Clicking **New Document** validates a blank TipTap JSON payload on the server, derives `owner_id` from the verified session—never the client—and opens the editor."
- **Assessment Point Covered:** Full-stack SSR auth, dashboard UX, server-derived ownership.
- **If it fails:** If sign-in hits a typo, pause recording, log in cleanly, and resume from Dashboard load.

### Step 3 — Rich-Text Editing (`0:55–1:45`)
- **Screen / Action:**
  1. Click the title input (`Untitled document`) and rename it to `Product Launch Plan`.
  2. Type/paste the Section 3 sample text. Highlight `Overview` and click **H2**. Toggle **Bold**, **Italic**, and **Underline** on selected words. Click **Bullet List** and **Numbered List** on the list items, then click **Undo** once and **Redo** once.
- **Say:**
  > "Inside the editor, TipTap initializes once per document ID so cursor position and text selection never reset during typing or saves. Rather than storing raw HTML or flat text, Draftly persists the structured TipTap AST inside a PostgreSQL `jsonb` column. The toolbar supports headings H1 through H3, paragraphs, bold, italic, underline, bullet and numbered lists, and undo/redo history—all validated with Zod on the server."
- **Assessment Point Covered:** TipTap lifecycle, structured `jsonb` persistence, Zod validation.

### Step 4 — Race-Safe Autosave & Persistence (`1:45–2:10`)
- **Screen / Action:**
  1. Type one short line at the bottom (`Target launch: Q1.`).
  2. Watch top-right badge switch from **Saving...** to **Saved** with updated timestamp.
  3. Press `Ctrl+R` (or `F5`) to reload the page and show the title and formatting persist intact.
- **Say:**
  > "Edits trigger an 800-millisecond debounced autosave backed by a monotonic revision counter. Each request captures its revision number so if an older save resolves late—or fails after a newer revision already succeeded—it never overwrites newer state or falsely marks pending edits as Saved. We also keep a manual Save or Retry button plus `beforeunload` warnings if changes are pending. Reloading confirms full PostgreSQL persistence."
- **Assessment Point Covered:** Concurrency-safe autosave (`src/lib/autosave.ts`), error recovery, data durability.
- **If it fails:** If **Save failed** appears, click **Retry Save** to demonstrate error recovery cleanly.

### Step 5 — File Import (`.txt` / `.md`) (`2:10–2:35`)
- **Screen / Action:**
  1. Click **Dashboard**, then click **Import File**.
  2. Point to the `.txt` / `.md` up to `2 MB` notice, choose `launch-notes.md`, and click **Import Document**.
- **Say:**
  > "From the dashboard, users can import `.txt` and `.md` files up to 2 megabytes. Extension, MIME type, non-empty size, and actual byte length are validated on both the client and server, and Markdown headings, lists, and nested bold or italic marks are parsed directly into Zod-validated TipTap JSON."
- **Assessment Point Covered:** Dual client/server upload validation (`validateImportFileMeta` + server `arrayBuffer().byteLength`) and custom parser (`src/lib/import-parser.ts`).

### Step 6 — Sharing & Role Permissions (`2:35–3:15`)
- **Screen / Action:**
  - *If Account B is ready:* Click **Share** → enter Account B's email → select **Viewer** → click **Share**. `Alt+Tab` to Window 2, refresh `/`, open the doc (point to **View only** banner and hidden toolbar). Return to Window 1, switch Account B to **Editor**, then click **Revoke**.
  - *If Account B is NOT ready:* Open `src/lib/permissions.ts` and `supabase/migrations/0001_initial_schema.sql` in your IDE instead (state honestly that live multi-account sharing was tested manually, while automated checks cover the permission resolver).
- **Say:**
  > "Only document owners see the **Share** button. Owners can invite registered users by email as **Viewer** or **Editor**, update roles via upsert, or revoke access—while self-sharing and owner-sharing are blocked. Viewers get read-only access with the toolbar hidden; editors can edit content but cannot share or delete. Crucially, UI restrictions are only UX—a shared permission resolver (`resolveDocumentPermissions`) and PostgreSQL Row Level Security policies plus an immutable `owner_id` trigger enforce the exact same boundaries in the database."
- **Assessment Point Covered:** Auth vs. authorization, UI vs. server/RLS defense in depth, privilege escalation prevention.

### Step 7 — Architecture, Scope Cuts & Tests (`3:15–3:45`)
- **Screen / Action:** Show terminal/IDE with `docs/architecture/ARCHITECTURE.md` (Mermaid diagram) or `npx vitest run` output (`5 passed, 25 passed`).
- **Say:**
  > "Architecturally, Next.js App Router handles SSR auth and validated REST routes, while Supabase manages Auth and PostgreSQL with `SECURITY DEFINER` helpers to prevent circular RLS recursion. I deliberately skipped real-time CRDT sync, comments, and version history to deliver clean data integrity and 25 passing Vitest checks across permissions, validation, Markdown parsing, autosave races, and viewer read-only rendering."
- **Assessment Point Covered:** Architectural judgment, prioritization/scope cuts, honest distinction between unit/mocked tests and live DB verification.

### Step 8 — AI Workflow & Conclusion (`3:45–4:10`)
- **Screen / Action:** Switch back to Window 1 on the live Draftly dashboard.
- **Say:**
  > "I used Google Antigravity with Gemini to accelerate scaffolding, UI components, and tests, while inspecting generated code and catching real issues—such as switching Next.js 16 `middleware.ts` to `src/proxy.ts`, resolving TipTap v3's bundled `Underline` conflict, adding an immutable `owner_id` database trigger, and fixing an out-of-order autosave edge case exposed by Vitest. Thanks for watching—feel free to explore the live deployment."
- **Assessment Point Covered:** Mature, verification-led AI workflow and confident closing.

---

## 5. Mistakes to Avoid & Final Tick-Off

- **Avoid:** Opening `.env.local` or Supabase keys on camera; claiming real-time Google Docs co-editing; sitting silently during loads; exceeding **5:00**.
- **Checklist:**
  - [ ] Clear mic audio & notifications silenced
  - [ ] No secrets or personal emails visible
  - [ ] All 8 steps completed in ~4:00–4:15
  - [ ] Paste final video URL into `docs/submission/VIDEO_URL.txt` and `docs/submission/SUBMISSION.md`
