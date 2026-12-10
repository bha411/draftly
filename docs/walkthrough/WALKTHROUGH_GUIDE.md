# Draftly — Sequential Screen Recording Guide

Follow this checklist step by step while recording your 4-minute walkthrough. Everything is ordered so you do not need to improvise mid-take.

---

## A. Pre-Recording Preparation

- **Production URL:** `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`
- **Browser Setup:**
  - Open **Window 1 (Main Profile):** Signed out at `/login` (with password autofill disabled or credentials ready to paste cleanly—do not show a password manager popup with personal accounts).
  - Open **Window 2 (Incognito / Second Profile, for Segment 6):** Pre-signed in as **Account B** (a second confirmed test account) on `/`, minimized or behind Window 1 so you can `Alt+Tab` cleanly. *(If a second confirmed account is not ready due to Supabase email rate limits, have `src/lib/permissions.ts` and `supabase/migrations/0001_initial_schema.sql` open in your editor instead.)*
  - Zoom: `100%` or `110%` on a `1920×1080` (or `1280×720`) window so text is crisp.
  - Close extra tabs, bookmarks bar (if personal bookmarks exist), and DevTools unless intentionally showing a network call.
- **Files to Prepare Locally (Desktop or `/tmp` folder):**
  1. `sample-launch-notes.md`:
     ```markdown
     # Product Launch Notes

     Launch readiness for **Draftly** with *core collaboration* enabled.

     ## Checklist
     - Finalize onboarding copy
     - Verify **viewer** and *editor* permissions

     1. Run smoke tests
     2. Publish release notes
     ```
  2. `sample-plain.txt`:
     ```text
     Release Checklist

     Confirm autosave status transitions from Saving to Saved before closing the tab.
     ```
  3. *(Optional for error check)* Any small `.pdf` file to show rejected extension validation, or simply explain it verbally.
- **Sample Text to Type/Paste Live During Segment 3:** See **Section C** below.
- **Audio & Recording Settings:**
  - Record at 1080p / 30fps (`OBS`, `Loom`, or `Clipchamp`).
  - Do a 5-second mic test first to confirm clear voice and no fan/keyboard echo.
  - Enable **Do Not Disturb** / Focus Assist to silence OS, email, and chat notifications.
  - Never open `.env.local` or Supabase Dashboard API keys on camera.

---

## B. Exact Recording Sequence

### Step 1 — Intro (`0:00–0:25`)
1. **Open:** Window 1 at `https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/login`.
2. **Click:** Nothing yet; keep cursor steady.
3. **Enter:** Nothing.
4. **Expected result:** Clean **Draftly** Sign In card is visible.
5. **Say:** Segment 1 narration (introduce Draftly and the focused assessment scope).
6. **If it fails:** If the page is still waking up, wait until `/login` renders before pressing Record.

### Step 2 — Sign In & Dashboard (`0:25–0:55`)
1. **Open:** `/login` in Window 1.
2. **Click:** Email input -> Password input -> **Sign in to Draftly**.
3. **Enter:** Account A email and password.
4. **Expected result:** Redirects to `/` showing sidebar (**All Documents**, **Owned by Me**, **Shared with Me**) and **Owned Documents** / **Shared Documents** sections.
5. **Click:** Type a search term briefly in **Search documents by title...**, clear it, then click **New Document**.
6. **Say:** Segment 2 narration (auth guard, dashboard organization, server-derived ownership on create).
7. **If it fails:** If login fails due to typo or rate limit, pause recording, log in cleanly, and splice from the dashboard load.

### Step 3 — Rich-Text Editing (`0:55–1:45`)
1. **Open:** Newly created `/documents/[id]`.
2. **Click:** Title input (`Untitled document`) -> Editor body -> Toolbar buttons (**H2**, **Bold**, **Italic**, **Underline**, **Bullet List**, **Numbered List**, **Undo**, **Redo**).
3. **Enter:** Rename title to `Product Launch Plan`, paste or type the short sample document from Section C, and toggle the toolbar buttons on selected words/lines.
4. **Expected result:** Active toolbar buttons highlight (`aria-pressed`), formatting renders immediately, and cursor stays intact.
5. **Say:** Segment 3 narration (single-init TipTap lifecycle, structured `jsonb` persistence, Zod validation).
6. **If it fails:** Keep typing—never spam **Undo** across the whole title; demonstrate **Undo** / **Redo** once on the last line.

### Step 4 — Autosave & Persistence (`1:45–2:10`)
1. **Open:** Same `/documents/[id]` editor.
2. **Click:** Type one final sentence at the bottom of the document; keep cursor near the top-right status badge.
3. **Enter:** `"Target launch window: Q1."`
4. **Expected result:** Badge shows **Saving...** briefly, then switches to **Saved** with updated relative timestamp. Press `Ctrl+R` (or `F5`) to reload; title and formatting remain intact.
5. **Say:** Segment 4 narration (debounced autosave, monotonic revision counter, stale-response protection).
6. **If it fails:** If network stalls and badge shows **Save failed**, click **Retry Save**—it actually demonstrates the error-recovery UI cleanly.

### Step 5 — File Import (`.txt` / `.md`) (`2:10–2:35`)
1. **Open:** Click **Dashboard** button to return to `/`.
2. **Click:** **Import File** button in the top bar -> file picker -> select `sample-launch-notes.md` -> click **Import Document**.
3. **Enter:** Leave derived title `sample-launch-notes` (or rename to `Launch Notes`).
4. **Expected result:** Opens a new editable `/documents/[id]` with parsed H1/H2 headings, bold/italic text, bullet list, and numbered list.
5. **Say:** Segment 5 narration (`.txt`/`.md` only, 2 MB limit, dual client/server validation, Markdown-to-TipTap parser).
6. **If it fails:** Verify the file is under 2 MB and ends in `.md` or `.txt`.

### Step 6 — Sharing & Permissions (`2:35–3:15`)
1. **Open:** Click **Share** in the editor header (Window 1, Account A).
2. **Click:** Email input -> Role dropdown (**Viewer**) -> **Share**.
3. **Enter:** Account B's email address.
4. **Expected result:** Account B appears under **People with access** as `Viewer`. Switch to Window 2 (Account B), refresh `/`, open the shared doc -> verify **View only** banner and hidden toolbar. Switch back to Window 1, change Account B's dropdown to **Editor**, then click **Revoke**.
5. **Say:** Segment 6 narration (Owner/Editor/Viewer boundaries, UI vs API vs PostgreSQL RLS).
6. **If it fails (or no second account ready):** Do NOT fake it. Switch to your code editor showing `src/lib/permissions.ts` and `supabase/migrations/0001_initial_schema.sql`, explain the role matrix and RLS policies, and state explicitly that live two-account sharing is verified separately.

### Step 7 — Architecture & Tests (`3:15–3:45`)
1. **Open:** Terminal / IDE showing `ARCHITECTURE.md` (Mermaid diagram) or `npx vitest run` output (`5 passed, 25 passed`).
2. **Click:** Scroll briefly or highlight `src/lib/autosave.ts` / `0001_initial_schema.sql`.
3. **Say:** Segment 7 narration (App Router, Supabase SSR + RLS `SECURITY DEFINER` helpers, deliberate scope cuts, 25 Vitest tests).

### Step 8 — AI Workflow & Wrap-Up (`3:45–4:10`)
1. **Open:** Return to Window 1 on the live Draftly dashboard.
2. **Say:** Segment 8 narration (Antigravity + Gemini acceleration, manual review/fixes on TipTap v3, RLS `owner_id` immutability, autosave race test, confident closing).

---

## C. Suggested Sample Document (Keep Short for Live Typing/Pasting)

**Title:** `Product Launch Plan`

```markdown
## Overview
Draftly gives teams a fast, distraction-free workspace for structured notes and shared specs.

## Objectives
- Ship **role-safe document sharing** with clear viewer and editor boundaries.
- Guarantee zero lost edits through *race-safe* autosave.

## Launch Milestones
1. Complete PostgreSQL RLS audit
2. Verify production deployment on Vercel

## Risks and Mitigations
- Email confirmation rate limits: test with pre-confirmed accounts during evaluation.

## Next Steps
Share this brief with engineering reviewers before final sign-off.
```

---

## D. Recording Mistakes to Avoid

- Do **not** sit silently waiting 10+ seconds during slow page loads—pause or trim dead air.
- Do **not** open `.env.local`, Supabase API keys, or personal email inboxes on screen.
- Do **not** claim real-time Google Docs–style multi-cursor sync (Draftly uses debounced autosave, not CRDTs).
- Do **not** spend more than 30 seconds reading source files line by line—keep the focus on the working product and key architectural highlights.
- Do **not** exceed **5:00**; aim right around **4:00–4:15**.

---

## E. Final Pre-Publish Recording Checklist

- [ ] Audio is clear, balanced, and free of background noise.
- [ ] No secrets, `.env.local` contents, or personal emails appear in any frame.
- [ ] Production URL (`https://draftly-7sut7yp4x-bhavyagupta-ais-projects.vercel.app/`) is visible and matches `docs/submission/SUBMISSION.md`.
- [ ] All 8 segments are covered within 3–5 minutes.
- [ ] Claims in narration match actual implemented & verified features.
- [ ] Uploaded video URL is pasted into `docs/submission/VIDEO_URL.txt` and `docs/submission/SUBMISSION.md`.
