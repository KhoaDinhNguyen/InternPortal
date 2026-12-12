# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot, etc.) working in this repository.
Developers: give this file to your agent before starting a task. Agents: read it all before you change anything.

---

## 1. Hard rules (non-negotiable)

### 1.1 No commits, pushes, or merges
AI agents **must not** change git history or the remote. You may **not** run:

- `git commit`, `git commit --amend`
- `git push` (any form, including `--force`)
- `git merge`, `git rebase`, `git cherry-pick`, `git pull`
- `git reset --hard`, `git checkout -- <file>`, `git restore`, `git stash`, `git clean` (these throw away work)
- `git tag`, `git branch -d/-D`
- `gh pr create`, `gh pr merge`, or merging through any web UI or API

Read-only git commands are fine: `git status`, `git diff`, `git log`, `git show`, `git blame`.

Leave all your changes **unstaged in the working tree**. The developer reviews, commits, and pushes.
If a task seems to require a commit, push, or merge, stop and ask the developer to do it.

### 1.2 A task is not done until the tests pass and you ran them
Before you report a task as done:

1. Every component, hook, or util you **created or changed** has a test.
   If there isn't one yet, write it (see section 4).
2. You **ran** those tests yourself in this session and they **pass**.
3. `npm run lint` and `npm run build` pass (the build also runs the type check).
4. Your final message includes the exact commands you ran and a summary of the results.

Do not say "tests should pass" or "I didn't run them but...". If you could not run the tests
(missing tooling, environment error, failing tests you couldn't fix), say the task is
**not done** and explain why. Never delete, skip (`.skip`, `.only`), or weaken a test to make it pass.

### 1.3 Change the quick tour only when the developer asks
To save tokens, update the quick tour (`app/src/features/tour/`, and the `data-tour` markers on
the dashboard widgets and sidebar tabs) **only** when the developer explicitly asks you to.
Do not update it on your own, even when the dashboard, the pages, or the design change a lot
and the tour no longer matches them.

---

## 2. Project context

- React 19 + TypeScript 6 + Vite 8 single-page app, React Router 7, Tailwind CSS 4, React Compiler on.
- All app code lives in `app/`. Run every npm command from `app/`.
- The backend is **Supabase** (Auth, Postgres with Row-Level Security, Realtime, Storage, Vault,
  one Edge Function). The app talks to it only through `src/lib/supabaseClient.ts` and the
  `src/lib/*Api.ts` files. Everything about the database is in `supabase/` (migrations, the
  `admin-create-user` function, `seed.sql`) and explained in `docs/supabase-setup.md`.
- Security lives in the database: RLS policies and database functions. Client-side role checks
  (`ProtectedRoute allow={[...]}`) are only a UI aid.
- The browser only ever gets the **publishable key**. Never put the service role key, a Resend
  key or any other secret in `app/`, in a `VITE_*` variable or in a committed file.
- Roles: `intern`, `intern_leader`, `northstar`, `admin`. One email = one account = one role.
- Fake data for testing: `npm run dev:mock` runs the app against a local Supabase in Docker filled
  from `supabase/seed.sql` (demo accounts in `docs/mock-data.md`). `src/lib/supabase.ts`,
  `src/lib/paymentVault.ts` and the seed arrays in `mockData.ts` files are leftovers from the old
  browser-only mock: don't build on them.
- Deployed to Vercel (`app/vercel.json` rewrites all routes to `index.html`).
- Status, setup checklist and roadmap: `docs/PROJECT_STATUS_HANDOFF.md`. Email: `docs/email-setup.md`.

## 3. Commands (run from `app/`)

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the dev server (real project from `app/.env.local`) |
| `npm run dev:mock` | Start the dev server against the local Supabase with fake data (needs Docker) |
| `npm run mock:reset` | Reapply all migrations and the fake data to the local database |
| `npm test` | Run the test suite once (Vitest) |
| `npx vitest run <path>` | Run only the tests for the files you touched |
| `npm run lint` | ESLint |
| `npm run build` | Type check (`tsc -b`) and production build |

If `npm test` does not exist yet (no test runner installed), **stop and tell the developer**.
Do not install a test framework on your own unless the task asks for it.

## 4. Testing conventions

- Runner: **Vitest** with **React Testing Library** and `jsdom`.
- Put the test next to the file it tests: `TicketRow.tsx` → `TicketRow.test.tsx`, `utils.ts` → `utils.test.ts`.
- Test behaviour the user sees (rendered text, roles, clicks, form submit), not implementation details.
  Prefer `getByRole` / `getByLabelText` over test ids.
- The APIs (`src/lib/*Api.ts`) call Supabase. In component and hook tests, mock the API module
  (`vi.mock("@lib/ticketsApi")`) or `@lib/supabaseClient`; never call the real project from a test.
  Code that still uses `localStorage` (theme, tour): call `localStorage.clear()` in `beforeEach`.
- Database changes (migrations, policies, functions) are checked against the local stack
  (`npm run mock:reset`), never against the real project.
- Components that use `useAuth`, `usePortal`, or React Router need their providers in the test
  (`MemoryRouter`, `AuthProvider`, or a small test wrapper). Reuse a shared wrapper if one exists
  in `src/test/` instead of writing a new one.
- Fake timers (`vi.useFakeTimers()`) for anything that uses `delay()` or `setTimeout`.

## 5. Code structure and conventions

```
app/src/
  App.tsx              Route table
  main.tsx             Entry point
  pages/               One file per route. Thin: compose feature components, no business logic.
  layouts/             Portal shell (header, sidebar) and the shared stores (usePortalStores)
  components/          Shared UI used by 2+ features (Card, Modal, badges/, icons/)
  features/<name>/     Everything for one feature:
    components/        Feature UI
    hooks.ts           State and actions (or hooks/ folder when there are several)
    types.ts           Feature types
    mockData.ts        Constants (labels, limits, options); old seed arrays here are unused
    utils.ts           Pure helpers
  lib/                 supabaseClient, one API file per area (*Api.ts), live.ts (Realtime),
                       directory.ts (names/avatars), db.ts (errors, helpers),
                       database.types.ts (generated), cn()
  styles/              colors.ts and shared Tailwind class strings (ui.ts)

supabase/
  migrations/          One file per change, applied in order
  functions/           Edge Functions (server only; may use the service role key)
  seed.sql             Fake data for the local stack only
```

Rules:

- **New feature** → new folder in `features/` following the layout above. Don't add feature code to `components/`.
- **New route** → page file in `pages/`, registered in `App.tsx`. Admin-only routes go inside
  `<ProtectedRoute allow={["admin"]}>`.
- **State shared across pages** (sidebar counts, data that must survive page changes) goes through
  `layouts/usePortalStores.ts` and is read with `usePortal()`.
- **Imports**: use the path aliases `@components/*`, `@icons/*`, `@lib/*`, `@styles/*` instead of
  long `../../` paths. Relative imports are fine inside the same feature folder.
- **Styling**: Tailwind classes. Reuse class strings from `@styles/ui` and colors from `@styles/colors`.
  Merge classes with `cn()` from `@lib/cn`.
- **Types**: no `any`. Keep types in the feature's `types.ts`.
- **APIs** live in `src/lib/*Api.ts` and return `{ data, error }`. Components and hooks never call
  `supabaseClient` directly. After a write, call `changed(<topic>)` from `@lib/live` so other
  views reload.
- **Database changes** go in a new migration (`npx supabase migration new <name>`, from the repo
  root). Never edit a migration that has been pushed; write a new one. Every new table gets RLS
  and policies; writes with rules go through a `security definer` function with
  `set search_path = ''`. Add new tables the app listens to to the Realtime publication.
- **Types:** after a migration, `src/lib/database.types.ts` must match it. Regenerate it
  (`npx supabase gen types typescript > app/src/lib/database.types.ts` from the repo root with
  the local stack running: this CLI targets the local stack by default) instead of editing it
  by hand.
- **The real project is the developer's:** don't run `supabase db push --remote`,
  `supabase functions deploy`, `supabase secrets set`, or anything else that changes the live
  project. Read-only checks need `--read-only`. Give the developer the commands instead.
- Keep changes focused on the task. Don't rename, move, or reformat unrelated files.

## 6. When you finish, report

1. What you changed (files and a one-line reason each).
2. The test, lint, and build commands you ran and their results.
3. Anything you could not do, any assumptions, and anything the developer should check by hand.
4. A reminder that the changes are uncommitted and ready for the developer to review.
