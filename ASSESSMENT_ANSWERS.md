# Assessment Evaluation Answers — Draftly

Concise, evidence-backed responses aligned to each evaluation criterion for follow-up engineering review.

---

### A. Turning an Open-Ended Prompt Into a Coherent Product Slice

**Direct Answer:** I scoped Draftly to a complete, end-to-end collaborative document workflow—auth, dashboard organization, rich-text editing, race-safe autosave, `.txt`/`.md` import, and role-based sharing—while deliberately excluding real-time CRDT sync, comment threads, and version history.

- **Implementation:** Clean progression across `/login`, `/` (Owned vs. Shared dashboard + Import modal), and `/documents/[id]` (TipTap editor + Share modal), backed by PostgreSQL tables and RLS.
- **Engineering Reasoning:** A collaborative document editor succeeds or fails on data integrity, permission enforcement, and editor ergonomics. Delivering those reliably end to end beats half-finished real-time cursors.
- **Evidence:** `src/app/page.tsx`, `src/app/documents/[id]/page.tsx`, `supabase/migrations/0001_initial_schema.sql`, and documented scope cuts in `ARCHITECTURE.md`.
- **Limitations:** Concurrent multi-tab edits use debounced last-writer-wins rather than conflict-free real-time merging.

---

### B. Full-Stack Execution

**Direct Answer:** Draftly connects React 19 UI components, Next.js App Router SSR/Route Handlers, Zod validation, and Supabase Auth + PostgreSQL RLS without splitting into redundant services.

- **Implementation:** `src/proxy.ts` refreshes SSR session cookies and gates page routes; Server Components and API Route Handlers (`/api/documents/**`) call `supabase.auth.getUser()` to derive identity server-side and query PostgreSQL via `@supabase/ssr`.
- **Engineering Reasoning:** Keeping auth verification and permission resolution on the server prevents client spoofing, while SSR initial loads avoid client waterfall spinners on `/` and `/documents/[id]`.
- **Evidence:** `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`, `src/lib/documents-server.ts`, and `src/app/api/documents/**`.
- **Limitations:** API Route Handlers were verified via TypeScript, production build, and live unauthenticated `401` checks rather than mocked Route Handler unit tests.

---

### C. Document Editing Experience

**Direct Answer:** The editor uses TipTap v3 persisting structured JSON into PostgreSQL `jsonb`, initialized once per document ID so cursor position and selection survive autosaves.

- **Implementation:** `DocumentEditorClient.tsx` configures `useEditor` with `StarterKit.configure({ underline: false, heading: { levels: [1, 2, 3] } })`, `@tiptap/extension-underline`, `immediatelyRender: false`, and `shouldRerenderOnTransaction: true`, paired with `EditorToolbar.tsx` and an 800 ms debounced monotonic autosave (`src/lib/autosave.ts`).
- **Engineering Reasoning:** Resetting editor content on save responses destroys cursor position and breaks typing cadence; monotonic revision tracking prevents slow network responses from overwriting newer timestamps or prematurely showing `Saved`.
- **Evidence:** `src/components/DocumentEditorClient.tsx`, `src/lib/autosave.ts`, `src/lib/__tests__/autosave.test.ts` (3 tests), and `src/components/__tests__/DocumentEditorClient.test.tsx` (2 tests).
- **Limitations:** Component tests mock `next/navigation`; live browser formatting interactions rely on manual testing rather than Playwright E2E.

---

### D. File Upload and Sharing Behavior

**Direct Answer:** File import validates `.txt`/`.md` extension, MIME type, and 2 MB size on both client and server before parsing into TipTap JSON, while sharing enforces owner-only management and rejects self/owner shares.

- **Implementation:** `validateImportFileMeta` + `parseImportedFileToTipTap` convert plain text and Markdown (`H1–H3`, lists, nested bold/italic) into Zod-validated TipTap JSON (`POST /api/documents/import` checks `arrayBuffer().byteLength`). Sharing routes (`/api/documents/[id]/shares/**`) enforce `capabilities.canShare`, `validateShareTarget`, and `upsert` on `(document_id, shared_with_user_id)`.
- **Engineering Reasoning:** Client checks give immediate UX feedback, while server byte-length and Zod checks prevent forged multipart requests; `upsert` makes role updates idempotent.
- **Evidence:** `src/lib/import-parser.ts`, `src/lib/validation.ts`, `src/app/api/documents/import/route.ts`, `src/app/api/documents/[id]/shares/route.ts`, `src/lib/__tests__/validation.test.ts` (8 tests), and `src/lib/__tests__/import-parser.test.ts` (5 tests).
- **Limitations:** Multipart route execution and live two-account sharing are not covered by automated Vitest integration tests (sharing was manually tested by the author).

---

### E. Infrastructure and Deployment Judgment

**Direct Answer:** Draftly runs on Vercel + Supabase using only public `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the app runtime, relying on user JWT sessions + RLS instead of a privileged service-role key.

- **Implementation:** `src/lib/supabase/env.ts` reads only the two public keys; `.gitignore` excludes `.env*` while keeping `.env.example` tracked; `0001_initial_schema.sql` contains all schema and security policies reproducibly.
- **Engineering Reasoning:** Avoiding `SUPABASE_SERVICE_ROLE_KEY` in request handlers ensures every database query runs under the authenticated user's RLS context, eliminating accidental privilege bypasses.
- **Evidence:** `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`, `.env.example`, `.gitignore`, `src/lib/supabase/env.ts`.
- **Limitations:** Supabase default `mailer_autoconfirm: false` and email rate limits restrict automated unconfirmed sign-ups; `/auth/callback` must be added to Supabase Redirect URLs for email confirmation links in production.

---

### F. Code Clarity and Maintainability

**Direct Answer:** Domain rules—permissions, validation, autosave state transitions, and file parsing—live in small, pure TypeScript modules under `src/lib/` rather than being buried inside React components or SQL strings.

- **Implementation:** Shared `resolveDocumentPermissions` is consumed identically by Server Components, API routes, and UI components; pure functions in `src/lib/autosave.ts` and `src/lib/import-parser.ts` have zero DOM or network coupling.
- **Engineering Reasoning:** Separating pure state logic from React and Supabase clients eliminates duplicated rules and enables fast, deterministic Vitest unit tests.
- **Evidence:** `src/lib/permissions.ts`, `src/lib/autosave.ts`, `src/lib/import-parser.ts`, `src/lib/validation.ts`, and `src/lib/documents-server.ts`.
- **Limitations:** `DashboardClient.tsx` and `ShareModal.tsx` carry their own fetch/modal state directly and do not yet have dedicated React component tests.

---

### G. Prioritization and Trade-Off Awareness

**Direct Answer:** I prioritized security correctness, race-safe persistence, and clean UX over speculative features like live cursors or comment threads.

- **Implementation:** Invested engineering time into `SECURITY DEFINER` RLS helpers (avoiding circular recursion), the `enforce_immutable_document_owner` trigger, monotonic autosave revision tracking, and dirty-navigation guards.
- **Engineering Reasoning:** Security regressions and lost edits break trust immediately; missing secondary features can always be layered cleanly onto a solid schema.
- **Evidence:** `supabase/migrations/0001_initial_schema.sql` and `ARCHITECTURE.md` (Sections 13–14).
- **Limitations:** No conflict warning if two `editor` users save to the same document within seconds of each other.

---

### H. Written and Verbal Communication

**Direct Answer:** The repository documents every architectural decision, setup step, test boundary, and walkthrough narrative without hiding unverified areas.

- **Implementation:** Reviewer-ready `README.md`, 14-point `ARCHITECTURE.md` with Mermaid diagram, candid `AI_WORKFLOW.md`, `SUBMISSION.md`, `WALKTHROUGH_SCRIPT.md`, `WALKTHROUGH_GUIDE.md`, and `INTERVIEW_QA.md`.
- **Engineering Reasoning:** Clear distinction between automated unit/build verification, unauthenticated production probes, and author-executed manual testing lets reviewers evaluate quickly and honestly.
- **Evidence:** All root Markdown deliverables cross-checked against actual files and command outputs.
- **Limitations:** Demo video link in `VIDEO_URL.txt` remains a placeholder until recorded.

---

### I. Mature Use of AI

**Direct Answer:** AI (Google Antigravity with Gemini) accelerated scaffolding, boilerplate, and test authoring, while I verified library APIs, fixed generated defects, and owned every security boundary.

- **Implementation:** Inspected installed `node_modules` docs/types to replace `middleware.ts` with Next.js 16 `src/proxy.ts`, remove conflicting `cacheComponents` config, fix TipTap v3 duplicate `Underline` and `shouldRerenderOnTransaction` defaults, fix an out-of-order autosave bug caught by Vitest, and add `enforce_immutable_document_owner` in SQL.
- **Engineering Reasoning:** Treating AI output as untrusted draft code—requiring type-checks, unit tests, and security review—captures speed without surrendering correctness.
- **Evidence:** `AI_WORKFLOW.md`, `src/lib/autosave.ts`, `src/proxy.ts`, and `supabase/migrations/0001_initial_schema.sql`.
- **Limitations:** Test coverage is strongest on pure domain modules; live E2E browser automation remains future work.
