# AI Workflow Note — Draftly

This document records how AI tooling was used to build **Draftly**, where it accelerated delivery, what generated code was modified or rejected, and how the final system was verified.

---

### Question 1: Which AI tools did you use?

- **Google Antigravity** (agentic coding workspace) running **Gemini** as the underlying model for planning, code generation, terminal verification, and documentation.
- No external AI assistants (such as ChatGPT) were used inside this workspace workflow.

---

### Question 2: Where did AI materially speed up your work?

1. **Phased Project Scaffolding & Next.js 16 Alignment:** Initialized Next.js 16.5.1 (App Router, TypeScript, Tailwind CSS v4) and configured Supabase SSR helpers (`src/lib/supabase/*`) and Next.js 16's `src/proxy.ts` auth boundary in structured, build-verified increments.
2. **Database Schema & RLS Drafting:** Generated `supabase/migrations/0001_initial_schema.sql` with `profiles`, `documents`, `document_shares`, triggers, and `SECURITY DEFINER` helper functions (`is_document_owner`, `has_document_share`) to avoid circular RLS recursion.
3. **API Routes & Zod Validation:** Generated consistent server-side session checks (`supabase.auth.getUser()`), Zod schemas (`src/lib/validation.ts`), and REST route handlers (`src/app/api/documents/**`) sharing a single permission resolver (`src/lib/permissions.ts`).
4. **UI Components & Rich-Text Wiring:** Built `AuthForm`, `DashboardClient`, `ImportModal`, `DocumentEditorClient`, `EditorToolbar`, and `ShareModal` with accessible labels and Tailwind CSS styling.
5. **Pure Module Extraction & Automated Tests:** Extracted pure modules for permissions, Markdown/text parsing (`src/lib/import-parser.ts`), and monotonic autosave (`src/lib/autosave.ts`), paired with 25 Vitest unit and component tests.
6. **Documentation & Auditing:** Produced and cross-checked `README.md`, `ARCHITECTURE.md`, `SUBMISSION.md`, and walkthrough guides against the actual files in the repository.

---

### Question 3: What AI-generated output did you change or reject?

Several generated defaults and first-pass implementations were modified or rejected after inspecting library types, Next.js 16 docs, and test failures:

1. **Removed `create-next-app` `cacheComponents: true` / `partialPrefetching: true` (`next.config.ts`) & Replaced `middleware.ts` with `src/proxy.ts`:**
   - *Why:* Inspecting `node_modules/next/dist/docs/` revealed that Next.js 16 deprecates `middleware.ts` in favor of `proxy.ts`, and `cacheComponents: true` wraps routes in React `<Activity>` + strict PPR boundaries that conflict with cookie-driven SSR auth and clean editor unmounting on navigation.
2. **Corrected TipTap v3 Extension Registration & Toolbar Reactivity (`DocumentEditorClient.tsx`):**
   - *Why:* Inspecting `@tiptap/starter-kit` and `@tiptap/react` v3 type definitions showed `StarterKit` bundles `Underline` by default (causing duplicate registration unless `underline: false` is set) and `shouldRerenderOnTransaction` defaults to `false` (which prevented toolbar `aria-pressed` states from updating on cursor movement).
3. **Fixed Out-of-Order Autosave Bug Caught by Vitest (`src/lib/autosave.ts`):**
   - *Why:* In the initial `failSaveRevision` and `completeSaveRevision` logic, when Revision 4 finished first and stale Revision 3 later timed out, `inFlightRevisions` cleared while `status` stayed `"saving"` instead of settling back to `"saved"`. Updated both transitions so `lastSavedRevision >= latestRevision` reliably resolves to `"saved"` without letting stale errors overwrite newer saves.
4. **Closed Editor `owner_id` Reassignment Risk in RLS (`supabase/migrations/0001_initial_schema.sql`):**
   - *Why:* An `UPDATE` policy checking `owner_id = auth.uid()` in `WITH CHECK` could allow a shared `editor` to change `owner_id` to themselves if `owner_id` wasn't protected separately. Added the `enforce_immutable_document_owner` `BEFORE UPDATE` trigger to reject `owner_id` changes unconditionally at the database level.
5. **Refined Windows `.md` MIME Handling & Node Types (`src/lib/validation.ts`, `package.json`):**
   - *Why:* Windows browsers often report `file.type === ""` for `.md` files, so `validateImportFileMeta` was adjusted to allow `""` only when the extension is `.txt` or `.md`, while rejecting explicit disallowed MIME types. Upgraded `@types/node` from `^20` to `^22` to satisfy Vitest v5 peer requirements.

---

### Question 4: How did you verify correctness, UX quality, and implementation reliability?

Verification combined automated checks, live infrastructure probes, and manual testing—kept strictly distinct:

- **Automated Checks (Local):**
  - `npm run lint` (`eslint` / `eslint-config-next`) — passed.
  - `npx tsc --noEmit` — passed.
  - `npx vitest run` — **25/25 tests passed** across 5 files (`permissions.test.ts`, `validation.test.ts`, `import-parser.test.ts`, `autosave.test.ts`, plus `DocumentEditorClient.test.tsx` with mocked `next/navigation`).
  - `npm run build` — Next.js 16.5.1 production build succeeded.
- **Live Infrastructure & Deployment Probes (Unauthenticated):**
  - Queried the configured Supabase REST endpoint and confirmed `profiles`, `documents`, and `document_shares` exist and return `200 []` for unauthenticated `anon` queries under RLS, and checked `GET /auth/v1/settings` (`mailer_autoconfirm: false`).
  - Verified the live Vercel URL (`https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`) returns `307` redirects to `/login` for `/` and `/documents/<uuid>`, `200` on `/login`, and `401 Unauthorized` on `/api/documents`.
- **Manual Production Testing (Developer-Executed, Not Independently Re-Run in Automated Suite):**
  - Confirmed Supabase connection, document creation, and multi-account sharing end to end on the live Vercel production URL (`https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`). Automated live two-account RLS execution remains unverified in CI because `mailer_autoconfirm` is `false` and no seeded test credentials or `SUPABASE_SERVICE_ROLE_KEY` are stored in the repository.

AI materially accelerated boilerplate, schema drafting, and test authoring, while every architectural boundary, security rule, bug fix, and verification claim remained the responsibility of the developer.
