# Draftly

**Collaborative rich-text documents** — built with Next.js App Router, TypeScript, Tailwind CSS, TipTap, and Supabase (PostgreSQL + Auth).

**Live Production URL:** https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/

---

## Overview

Draftly provides a focused, secure document workspace where authenticated users can create rich-text documents, edit with a full formatting toolbar, import `.txt` and `.md` files, and share documents with collaborators using **Owner**, **Editor**, and **Viewer** permissions enforced across UI, server routes, and PostgreSQL Row Level Security (RLS).

## Main Features

- **Authentication & SSR Session Persistence:** Sign up, sign in, sign out, and `/auth/callback` code exchange powered by `@supabase/ssr` and Next.js 16 `src/proxy.ts`.
- **Document Dashboard (`/`):** Filterable sidebar (**All Documents**, **Owned by Me**, **Shared with Me**), title search, separated **Owned Documents** and **Shared Documents** sections with role badges, and owner-only deletion.
- **Rich-Text Editor (`/documents/[id]`):** TipTap v3 persisting structured TipTap JSON (`jsonb`) with Bold, Italic, Underline, Paragraph, Headings `H1`–`H3`, Bullet List, Numbered List, Undo, and Redo.
- **Race-Safe Autosave:** 800 ms debounced autosave backed by a monotonic revision counter (`src/lib/autosave.ts`), manual **Save / Retry** button, `beforeunload` warning, and dirty back-navigation confirmation.
- **File Import (`.txt`, `.md` up to 2 MB):** Client and server validation (extension, MIME type, non-empty, `<= 2 MB` byte check) converting plain text and Markdown into Zod-validated TipTap JSON.
- **Owner-Controlled Sharing & RLS:** Invite existing registered users by email as `viewer` or `editor`, update roles, or revoke access—mirrored 1:1 between `src/lib/permissions.ts` and PostgreSQL RLS policies.

---

## Documentation

| Folder | Document | Purpose |
|---|---|---|
| `docs/architecture/` | [ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) | System layers, Mermaid flow, RLS design, autosave, scope cuts |
| `docs/architecture/` | [AI_WORKFLOW.md](docs/architecture/AI_WORKFLOW.md) | AI tooling used, generated code corrections, verification summary |
| `docs/walkthrough/` | [WALKTHROUGH_SCRIPT.md](docs/walkthrough/WALKTHROUGH_SCRIPT.md) | Timestamped 4-minute demo video script |
| `docs/walkthrough/` | [WALKTHROUGH_GUIDE.md](docs/walkthrough/WALKTHROUGH_GUIDE.md) | Sequential screen recording checklist & sample content |
| `docs/submission/` | [SUBMISSION.md](docs/submission/SUBMISSION.md) | Final submission summary, features, verification, test instructions |
| `docs/submission/` | [ASSESSMENT_ANSWERS.md](docs/submission/ASSESSMENT_ANSWERS.md) | Answers to assessment evaluation criteria (A–I) |
| `docs/submission/` | [INTERVIEW_QA.md](docs/submission/INTERVIEW_QA.md) | 17 engineering & product interview Q&As |
| `docs/submission/` | [VIDEO_URL.txt](docs/submission/VIDEO_URL.txt) | Walkthrough video URL placeholder |

---

## Technology Stack

- **Framework:** Next.js `16.5.1` (App Router, `src/`, `@/*`)
- **Language:** TypeScript (`^5`)
- **UI & Styling:** React `19.3.1`, Tailwind CSS `4.3.3`, `lucide-react`
- **Editor:** TipTap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, `@tiptap/pm`)
- **Backend & Auth:** Supabase PostgreSQL & Auth (`@supabase/supabase-js`, `@supabase/ssr`)
- **Validation:** Zod (`^4.6.7`)
- **Testing:** Vitest (`^5.1.2`), Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), `jsdom`
- **Deployment:** Vercel + Supabase

---

## Screenshots

*(Screenshots placeholder — capture from the live deployment during walkthrough recording)*

- `[Placeholder: Login & Registration View (/login)]`
- `[Placeholder: Dashboard with Owned & Shared Documents (/)]`
- `[Placeholder: TipTap Document Editor & Share Modal (/documents/[id])]`

---

## Prerequisites

- **Node.js** 20+ (verified on Node `v22.21.1`) and **npm** 10+
- A **Supabase** project
- Optional: **Vercel** account for production hosting

---

## Local Setup & Supabase Configuration

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Reference `.env.example`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

# Optional: Server-only service role key (NEVER expose to browser)
# SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```
Find `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in **Supabase Dashboard → Project Settings → API**. Never commit `.env.local`.

### 3. Apply the SQL migration
Open **Supabase Dashboard → SQL Editor**, paste the entire contents of [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql), and execute it.

This creates:
- `public.profiles` + `on_auth_user_created` (`SECURITY DEFINER`) trigger
- `public.documents` + `set_documents_updated_at` and `enforce_immutable_document_owner` triggers
- `public.document_shares` + `enforce_no_owner_share` trigger
- `is_document_owner` and `has_document_share` (`SECURITY DEFINER`) helpers and RLS policies across all tables

### 4. Configure Supabase Auth Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration**, add:
- **Site URL:** `http://localhost:3000` (or your Vercel production URL)
- **Redirect URLs:**
  - `http://localhost:3000/auth/callback`
  - `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/auth/callback`

### 5. Start local development
```bash
npm run dev
```
Open `http://localhost:3000`.

---

## Scripts (`package.json`)

| Script / Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production Next.js bundle |
| `npm start` | Start production server (after `npm run build`) |
| `npm run lint` | Run ESLint (`eslint-config-next`) |
| `npm test` (or `npx vitest run`) | Run Vitest unit and component tests |
| `npx tsc --noEmit` | Run strict TypeScript type-checking |

---

## Supported File Import Formats

- **`.txt`** (`text/plain`, max **2 MB**): Normalizes `CRLF`/`LF` line endings and splits paragraphs on blank lines.
- **`.md`** (`text/markdown`, `text/x-markdown`, `text/plain`, or empty MIME when `.md` extension is present; max **2 MB**): Parses `#`/`##`/`###` headings, `-`/`*` bullet lists, `1.` numbered lists, paragraphs, and `**bold**` / `*italic*` / `***bold+italic***` / nested inline marks into TipTap JSON.

---

## Deployment Instructions (Vercel)

1. Push the repository to GitHub (`.gitignore` excludes `.env*` while keeping `.env.example`).
2. Import the project in **Vercel**.
3. Configure **Environment Variables** in Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy and copy your production domain.
5. Add `https://<your-vercel-domain>/auth/callback` to **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**.

---

## Known Limitations

- **No real-time CRDT co-editing:** Concurrent edits by multiple editors use debounced last-writer-wins autosave rather than Yjs/WebSockets.
- **No comments, suggestion mode, or version history** (intentional scope cuts).
- **Supabase email rate limits & confirmation:** With default Supabase email settings (`mailer_autoconfirm: false`), rapid test account sign-ups can hit email delivery rate limits unless confirmation is temporarily disabled or pre-confirmed accounts are used.
- **Test coverage scope:** Automated Vitest tests cover pure domain modules (23 unit tests) and mocked `DocumentEditorClient` behavior (2 tests); live two-account sharing is not automated in CI.
