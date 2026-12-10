# Draftly — Assessment Submission

## 1. Product

**Draftly** is a collaborative rich-text document editor built with Next.js App Router, TypeScript, Tailwind CSS, TipTap, and Supabase (PostgreSQL + Auth). It implements authenticated document management, structured TipTap JSON persistence, race-safe monotonic autosave, `.txt`/`.md` file import, and owner-controlled sharing (`viewer` and `editor` roles) backed by matching application permissions and PostgreSQL Row Level Security (RLS).

---

## 2. Live Demo

- **Production URL:** https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/

---

## 3. Source Code

- Built with Next.js `16.5.1` (`src/`, `@/*` alias):
  - `src/proxy.ts` & `src/lib/supabase/`: Supabase SSR clients and auth session boundary.
  - `src/lib/`: Pure domain logic (`permissions.ts`, `validation.ts`, `autosave.ts`, `import-parser.ts`, `documents-server.ts`, `types.ts`, `format.ts`).
  - `src/app/`: App Router pages (`/`, `/login`, `/auth/callback`, `/documents/[id]`) and REST Route Handlers (`/api/documents`, `/api/documents/[id]`, `/api/documents/import`, `/api/documents/[id]/shares`, `/api/documents/[id]/shares/[shareId]`).
  - `src/components/`: UI components (`AuthForm`, `DashboardClient`, `ImportModal`, `DocumentEditorClient`, `EditorToolbar`, `ShareModal`).
  - `supabase/migrations/0001_initial_schema.sql`: Database schema, triggers, and RLS policies.

**Recommended Google Drive Delivery Structure (`Draftly_Assessment/`):**
```text
Draftly_Assessment/
├── source/                  # Clean copy of repo (exclude .env.local, node_modules, .next, draftly/.git)
├── README.md
├── ARCHITECTURE.md
├── AI_WORKFLOW.md
├── SUBMISSION.md
├── VIDEO_URL.txt
├── WALKTHROUGH_SCRIPT.md
├── WALKTHROUGH_GUIDE.md
├── ASSESSMENT_ANSWERS.md
└── INTERVIEW_QA.md
```
*(In the current Git repository, documentation deliverables are organized under `docs/architecture/`, `docs/walkthrough/`, and `docs/submission/`, with `README.md` at the repository root. When exporting `source/` for Google Drive, omit `.env.local`, `node_modules/`, `.next/`, `tsconfig.tsbuildinfo`, and the unused `draftly/` subfolder.)*

---

## 4. Deliverables

- `README.md`
- `docs/architecture/ARCHITECTURE.md`
- `docs/architecture/AI_WORKFLOW.md`
- `docs/walkthrough/WALKTHROUGH_SCRIPT.md`
- `docs/walkthrough/WALKTHROUGH_GUIDE.md`
- `docs/submission/SUBMISSION.md`
- `docs/submission/VIDEO_URL.txt`
- `docs/submission/ASSESSMENT_ANSWERS.md`
- `docs/submission/INTERVIEW_QA.md`

---

## 5. Features

| Feature | Status | Notes |
|---|---|---|
| Auth & session persistence (`/login`, `/auth/callback`, `src/proxy.ts`) | Implemented | Unauthenticated prod redirects verified; live signup uses Supabase email confirmation |
| Dashboard CRUD (`/`, search, Owned vs. Shared, owner-only delete) | Implemented | Reported working by author against live Supabase; no automated Dashboard UI test |
| TipTap rich-text editor & toolbar (`H1–H3`, B/I/U, lists, undo/redo) | Implemented | `jsonb` persistence; viewer read-only mode tested in Vitest |
| Race-safe monotonic autosave (`src/lib/autosave.ts`) | Implemented | 3 Vitest unit tests + dirty navigation guard test passing |
| `.txt` & `.md` file import (`<= 2 MB`, client + server validation) | Implemented | 5 parser tests + file metadata validation tests passing |
| Sharing (`viewer` / `editor` / revoke) & PostgreSQL RLS | Implemented | 7 permission unit tests passing; multi-account sharing tested manually by author |

---

## 6. Verification

**Automated Checks (Local):**
- `npm run lint` — **Passed** (exit code `0`)
- `npx tsc --noEmit` — **Passed** (exit code `0`)
- `npx vitest run` — **Passed** (**5 test files, 25/25 tests** across `permissions.test.ts`, `validation.test.ts`, `import-parser.test.ts`, `autosave.test.ts`, and mocked `DocumentEditorClient.test.tsx`)
- `npm run build` — **Passed** (Next.js 16.5.1 production build)

**Live Infrastructure & Deployment Probes (Unauthenticated):**
- Supabase REST check confirmed `profiles`, `documents`, and `document_shares` exist and return `200 []` for unauthenticated `anon` queries under RLS; `GET /auth/v1/settings` confirmed `mailer_autoconfirm: false`.
- Production Vercel probe (`https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`): `GET /` → `307` (`/login`), `GET /login` → `200`, `GET /documents/<uuid>` → `307` (`/login`), `GET /api/documents` → `401 Unauthorized`.

**Manual Production Testing:**
- Author verified live Supabase connection, document creation, and multi-account sharing end to end on the live Vercel production deployment (`https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`); automated CI/Vitest execution of a live two-account RLS flow has **not** been run.

---

## 7. Setup

1. `npm install`
2. `cp .env.example .env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Run `supabase/migrations/0001_initial_schema.sql` in Supabase SQL Editor.
4. Add `http://localhost:3000/auth/callback` (and production `/auth/callback`) in Supabase Auth **Redirect URLs**.
5. Run `npm run dev` (or `npm run build` then `npm start`).

---

## 8. Reviewer Testing Instructions

1. Open https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/ (redirects to `/login`).
2. Create an account (or sign in) and confirm redirect to `/` Dashboard.
3. Click **New Document**, edit title and formatted content (headings, bold/italic/underline, lists), observe **Saving...** → **Saved**, then refresh the page to confirm persistence.
4. Return to `/`, click **Import File**, upload a `.md` or `.txt` file (`<= 2 MB`), and verify parsed content opens in the editor.
5. *(With a second registered account)* Click **Share** → add Account B as **Viewer** (verify read-only mode in a second/incognito browser), upgrade to **Editor** (verify editing works while Share/Delete remain hidden), then click **Revoke** (verify access is removed).

---

## 9. Test Accounts

No pre-seeded test credentials are committed to this repository for security reasons. Reviewers can register fresh accounts on `/login` (note that Supabase's default email rate limit applies when `Confirm email` is enabled; see `SUBMISSION` / `README` redirect URL setup).

---

## 10. Known Limitations

- Automated component test (`DocumentEditorClient.test.tsx`) mocks `next/navigation`; `DashboardClient`, `ImportModal`, `ShareModal`, and API route handlers do not have automated Vitest integration tests.
- Live two-account sharing/RLS has not been executed via an automated test harness in this session.
- Supabase Auth email delivery (`mailer_autoconfirm: false`) has a restrictive default rate limit.
- Ensure `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/auth/callback` is added to Supabase **Redirect URLs** before testing email confirmation links in production.
- No real-time CRDT co-editing, comments, or version history (intentional scope cuts).

---

## 11. Next Steps

With another 2–4 hours:
1. Add optimistic concurrency checks (`expectedUpdatedAt` on `PATCH /api/documents/[id]`) to detect concurrent editor overwrites.
2. Add an automated live Supabase RLS integration test suite (`supabase start` or dedicated CI test users) plus Route Handler tests.
3. Add document `.md`/`.txt` export from the editor.

---

## 12. Walkthrough Video

`[DEMO_VIDEO_URL_PLACEHOLDER — Paste recorded 4-minute walkthrough URL here and in docs/submission/VIDEO_URL.txt]`
