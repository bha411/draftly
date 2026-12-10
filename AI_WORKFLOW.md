# AI Workflow Log

This file records the exact AI tooling, workflow, manual design decisions, and verification steps used to build **Draftly**.

---

## AI Tools Used

- **Antigravity (Google DeepMind agentic coding assistant)** powered by Gemini, operating inside the local workspace via file editing and shell execution tools.

---

## Where AI Accelerated Development

1. **Phased Scaffolding & Next.js 16 Alignment:**
   - Scaffolded the Next.js 16 + TypeScript + Tailwind CSS v4 project and inspected the installed `node_modules/next/dist/docs/` documentation to adopt `src/proxy.ts` instead of deprecated `middleware.ts` and avoid `cacheComponents` SSR conflicts with cookie-based Supabase auth.
2. **Database Schema & Security Hardening:**
   - Drafted `supabase/migrations/0001_initial_schema.sql` with `SECURITY DEFINER` helper functions to avoid circular RLS recursion between `documents` and `document_shares`, plus triggers preventing `owner_id` mutation and owner self-sharing.
3. **Pure State-Machine & Parser Design:**
   - Extracted monotonic autosave revision tracking (`src/lib/autosave.ts`), permission resolution (`src/lib/permissions.ts`), and Markdown/text-to-TipTap parsing (`src/lib/import-parser.ts`) into pure TypeScript modules so edge cases could be unit-tested deterministically.

---

## Modifications, Rejections & Corrections Made During Build

1. **Rejected TipTap v3 Duplicate `Underline` Configuration:**
   - Inspected `@tiptap/starter-kit` type definitions (`node_modules/@tiptap/starter-kit/dist/index.d.ts`) and discovered TipTap v3 bundles `Underline` inside `StarterKit`. Configured `StarterKit.configure({ underline: false, heading: { levels: [1, 2, 3] } })` alongside `@tiptap/extension-underline` to prevent duplicate extension registration.
2. **Corrected TipTap v3 Toolbar Reactivity (`shouldRerenderOnTransaction`):**
   - Verified in `@tiptap/react` v3 types that `shouldRerenderOnTransaction` defaults to `false`; enabled `shouldRerenderOnTransaction: true` so formatting toolbar `aria-pressed` active states update immediately on selection and mark changes.
3. **Resolved `@types/node` Peer Conflict with Vitest v5:**
   - `create-next-app` installed `@types/node@^20`, which conflicted with `vitest@5.1.2` (`@types/node@^22 || >=24`). Upgraded `@types/node` to `^22` to match the Node v22 runtime cleanly.
4. **Hardened `editor` Ownership Escalation Gap in RLS:**
   - Identified that an `UPDATE` RLS policy allowing `owner_id = auth.uid()` in `WITH CHECK` could theoretically let an `editor` update `owner_id` to their own user ID. Added `enforce_immutable_document_owner` trigger on `public.documents` to unconditionally block `owner_id` changes at the database layer.
5. **Handled Windows Browser Empty MIME Type for `.md` Files:**
   - Refined `validateImportFileMeta` so an empty MIME string `""` is permitted only when the filename extension is `.txt` or `.md`, while any explicit disallowed MIME type (e.g. `text/html`, `application/pdf`) is rejected on both client and server.

---

## Verification Methods

- **Type Checking:** `npx tsc --noEmit` run after each phase.
- **Linting:** `npm run lint` (`eslint-config-next`).
- **Automated Tests:** `npx vitest run` covering permissions, Zod validation, share target checks, file import edge cases, Markdown/text parsing, monotonic autosave race conditions, and `DocumentEditorClient` viewer/owner behavior.
- **Production Build:** `npm run build` verifying all App Router pages, API route handlers, and `src/proxy.ts` compile cleanly.
- **Live Supabase Database Verification:** Not executed in this workspace because `.env.local` with live Supabase project credentials is not configured; live RLS testing requires connecting a Supabase project and running the two-account walkthrough documented in `SUBMISSION.md`.
