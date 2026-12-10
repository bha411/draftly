# Draftly

Draftly is a collaborative rich-text document editor built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **TipTap**, and **Supabase (PostgreSQL + Auth)**. It provides authenticated document CRUD, structured TipTap JSON persistence, race-safe monotonic autosave, owner-controlled sharing (`viewer` and `editor` roles), and `.txt`/`.md` file import backed by matching application-layer permissions and PostgreSQL Row Level Security (RLS).

---

## Tech Stack

- **Framework:** Next.js 16.5.1 (App Router, `src/`, `@/*` alias)
- **Language:** TypeScript
- **Styling & Icons:** Tailwind CSS v4, `lucide-react`
- **Rich-Text Editor:** TipTap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, `@tiptap/pm`)
- **Backend & Auth:** Supabase PostgreSQL & Supabase Auth (`@supabase/supabase-js`, `@supabase/ssr`)
- **Validation:** Zod
- **Testing:** Vitest, Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), `jsdom`

---

## Prerequisites

- **Node.js** 20+ (verified on Node v22.21.1) and **npm** 10+
- A **Supabase** project (free tier works)
- Optional: **Vercel** account for deployment

---

## Setup & Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase project credentials from **Supabase Dashboard → Project Settings → API**:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
   > **Security note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser code or commit `.env.local`.

3. **Run the database migration:**
   Open **Supabase Dashboard → SQL Editor**, paste the full contents of [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql), and run it.

   This creates:
   - `public.profiles` + `on_auth_user_created` `SECURITY DEFINER` trigger on `auth.users`
   - `public.documents` + `updated_at` trigger + immutable `owner_id` trigger
   - `public.document_shares` + owner-share prevention trigger
   - `SECURITY DEFINER` RLS helper functions and strict RLS policies for all tables

4. **Configure Supabase Auth Redirect URLs (Recommended):**
   In **Supabase Dashboard → Authentication → URL Configuration**, add:
   - Site URL: `http://localhost:3000` (or your Vercel production URL)
   - Redirect URLs: `http://localhost:3000/auth/callback` (and `https://your-app.vercel.app/auth/callback`)

---

## Local Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js development server on `http://localhost:3000` |
| `npm run lint` | Run ESLint (`eslint-config-next`) |
| `npx tsc --noEmit` | Run strict TypeScript type-checking |
| `npx vitest run` | Run automated unit & component tests |
| `npm run build` | Build production bundle |
| `npm start` | Start production server after `npm run build` |

---

## Supported File Import Formats

- **Plain Text (`.txt`)** — MIME `text/plain` (max **2 MB**). Splits paragraphs on blank lines and normalizes `CRLF`/`LF` line endings.
- **Markdown (`.md`)** — MIME `text/markdown`, `text/x-markdown`, `text/plain`, or empty browser MIME string when extension is `.md` (max **2 MB**). Parses:
  - Headings (`#`, `##`, `###`)
  - Bullet lists (`- item`, `* item`)
  - Numbered lists (`1. item`)
  - Inline marks (`**bold**`, `*italic*`, `***bold+italic***`, and nested marks)
  - Paragraphs

Both client and server validate file extension, MIME type, non-empty size, and byte length (`<= 2 MB`), and validate the resulting TipTap JSON with Zod before storing in PostgreSQL.

---

## Deploying to Vercel + Supabase

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the repository into **Vercel**.
3. Set Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy.
5. Add your deployed Vercel domain (`https://<your-project>.vercel.app/auth/callback`) to **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**.
