# Submission Checklist — Draftly

## Deliverables Checklist

- [x] Next.js App Router + TypeScript + Tailwind CSS (`src/`, `@/*` alias)
- [x] `.env.example` and `.gitignore`
- [x] `supabase/migrations/0001_initial_schema.sql` (`profiles`, `documents`, `document_shares`, triggers, RLS policies)
- [x] Single shared permission resolver (`src/lib/permissions.ts`)
- [x] Zod client & server validation (`src/lib/validation.ts`)
- [x] Supabase SSR/browser helpers & Next.js 16 auth proxy (`src/lib/supabase/*`, `src/proxy.ts`)
- [x] Authentication (`/login`, `/auth/callback`)
- [x] Dashboard (`/`) with Owned vs Shared sections, search, create, import, and owner-only delete
- [x] TipTap rich-text editor (`/documents/[id]`) with single-init cursor preservation, toolbar, viewer read-only mode, `beforeunload` + dirty navigation warnings
- [x] Race-safe monotonic revision autosave (`src/lib/autosave.ts`)
- [x] Owner-only sharing API & modal (`src/app/api/documents/[id]/shares/*`, `src/components/ShareModal.tsx`)
- [x] `.txt` / `.md` file import parser, API, and modal (`src/lib/import-parser.ts`, `src/app/api/documents/import/route.ts`, `src/components/ImportModal.tsx`)
- [x] Vitest automated tests (`src/lib/__tests__/*`, `src/components/__tests__/*`)
- [x] `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `SUBMISSION.md`, `VIDEO_URL.txt`

---

## Implemented vs. Unverified Scope

- **Verified Locally (Unit, Component & Build):**
  - TypeScript type-checking (`npx tsc --noEmit`)
  - ESLint (`npm run lint`)
  - Vitest unit & mocked component tests (`npx vitest run`)
  - Next.js production build (`npm run build`)
- **Not Yet Executed (Requires Live Supabase Credentials & Vercel Account):**
  - Live end-to-end authentication, database queries, and PostgreSQL RLS verification against a live Supabase project (`.env.local` is not configured in this workspace).
  - Live Vercel production deployment.

---

## Deployment URL

`DEPLOYMENT_URL_PENDING — Deploy to Vercel after configuring Supabase credentials and running 0001_initial_schema.sql.`

---

## How to Run Tests Locally

```bash
npm install
npm run lint
npx tsc --noEmit
npx vitest run
npm run build
```

---

## Two-Account Sharing & RLS Test Walkthrough

Once `.env.local` is configured and `supabase/migrations/0001_initial_schema.sql` has been applied:

1. **Create Account A (Owner):**
   - Open `/login`, switch to **Create Account**, and register `owner@example.com`.
   - On `/`, click **New Document**, add a title (`Team Plan`) and formatted content, and verify `Saved` status appears.
   - Refresh the page and verify the formatted TipTap JSON content persists.
2. **Import a File:**
   - Return to Dashboard, click **Import File**, upload a `.md` file (`<= 2 MB`) with headings, lists, and `**bold**`/`*italic*` text, and verify it opens as an editable document.
   - Attempt to upload an unsupported `.pdf` or `> 2 MB` file and verify clear validation error feedback.
3. **Create Account B (Collaborator):**
   - In a private/incognito browser window, open `/login` and register `collaborator@example.com`.
   - Confirm Account B's Dashboard shows zero documents and cannot access Account A's document URL directly (shows `Access denied` / `Document not found`).
4. **Test `viewer` Role:**
   - As Account A, open `Team Plan`, click **Share**, invite `collaborator@example.com` as **Viewer**.
   - As Account B, refresh Dashboard → `Team Plan` appears under **Shared Documents** with a `Viewer` badge (no Delete button).
   - Open `Team Plan` as Account B → verify `View only` banner, hidden formatting toolbar, non-editable editor, and no Share button.
   - Verify direct `PATCH` or `DELETE` calls to `/api/documents/[id]` as Account B return `403 Forbidden`.
5. **Test `editor` Role & Privilege Boundaries:**
   - As Account A, open **Share** modal and change Account B from **Viewer** to **Editor**.
   - As Account B, reload `Team Plan` → verify toolbar appears, edits autosave cleanly, and **Share** / **Delete** remain unavailable.
6. **Test Revocation & Owner Deletion:**
   - As Account A, click **Revoke** next to Account B in the Share modal.
   - As Account B, reload `Team Plan` → verify access is immediately blocked.
   - As Account A, delete a document from the Dashboard and confirm it is removed.

---

## Next Steps

1. Create a Supabase project and apply `supabase/migrations/0001_initial_schema.sql`.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local` (and Vercel environment variables).
3. Run the two-account walkthrough above against the live database.
4. Deploy to Vercel and record your demo URL in `VIDEO_URL.txt`.
