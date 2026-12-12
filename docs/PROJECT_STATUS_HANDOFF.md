# Lalaforever Portal: Project Status and Developer Handoff

**Updated:** December 12, 2026 (first version November 8, 2026)
**Project:** Lalaforever Portal (formerly "Intern Portal")

## 1. Overview

The Lalaforever Portal is a React + TypeScript web app where interns, NorthStar scholars and
admins work in one place: dashboard, direct messages, hours, schedule, events, forms, tickets,
profiles and admin setup pages.

Since December 2026 it runs on a real **Supabase** backend:

- **Auth** for sign-in, first-login password change and password reset
- **Postgres** with Row-Level Security (RLS) on every table, plus database functions for every
  write that has rules
- **Realtime** so chats, notices and lists update without a refresh
- **Storage** for profile photos and chat attachments
- **Vault** to encrypt bank account numbers
- One **Edge Function** (`admin-create-user`) for admin account creation

The front end is a Vite single-page app in `app/`, deployed on Vercel. Every database change
is a migration in `supabase/migrations/`.

For testing without the real project, `npm run dev:mock` runs the app against a local Supabase
in Docker filled with fake data ([mock-data.md](mock-data.md)).

## 2. Documentation map

| Document | Read it for |
| --- | --- |
| [README.md](../README.md) | Running the app, scripts, folder layout |
| [AGENTS.md](../AGENTS.md) | Rules for AI coding agents (no commits, tests before "done", …) |
| [supabase-setup.md](supabase-setup.md) | The database: every table, policy, function and trigger, how auth works in the app, checking RLS, open decisions |
| [email-setup.md](email-setup.md) | Resend: password reset emails now; welcome and award-form emails (planned), with example emails |
| [mock-data.md](mock-data.md) | `npm run dev:mock`, demo accounts, what the fake data contains |
| This file | Status, setup checklist, known gaps, roadmap, open questions |

## 3. Setup checklist

Do these in order for a new environment. Each step links to the detailed instructions.

### 3.1 Local development

1. Install Node 20.19+ or 22.12+, then `cd app && npm install` ([README](../README.md#getting-started)).
2. **Against fake data:** start Docker Desktop, then `npm run dev:mock` ([mock-data.md](mock-data.md)).
3. **Against the real project:** create `app/.env.local` with `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY`, then `npm run dev`
   ([supabase-setup.md §14](supabase-setup.md#14-step-12-connect-the-app)).

### 3.2 Supabase project

Commands run from the repo root. This CLI version targets the **local** stack by default, so
remote commands need `--remote`.

1. Log in and link the project: `npx supabase login`, then
   `npx supabase link --project-ref <project-ref>` (the ref is in the dashboard URL). Background:
   [supabase-setup.md §1](supabase-setup.md#1-before-you-start).
2. Push the migrations: `npx supabase db push --remote --dry-run` to preview, then
   `npx supabase db push --remote`.
3. Deploy the account-creation function: `npx supabase functions deploy admin-create-user`.
4. Regenerate the types after any migration (Git Bash):
   `npx supabase gen types typescript --remote > app/src/lib/database.types.ts`.
5. Auth settings: email provider, password rules, no public sign-ups
   ([§11](supabase-setup.md#11-step-9-auth-settings-and-creating-accounts)).
6. Create the first admin ([§13](supabase-setup.md#13-step-11-seed-data-and-the-first-admin)).
7. Redirect URLs (Authentication → URL Configuration): add `/reset-password` for localhost and
   the Vercel domain ([§15.7](supabase-setup.md#157-forgot-password-and-setting-a-password-from-an-email-link)).
8. Security settings: CAPTCHA, rate limits, two-factor for admins
   ([§15.11](supabase-setup.md#1511-security-settings-to-turn-on)).
9. Check RLS with real accounts ([§16](supabase-setup.md#16-checking-rls-works)).

### 3.3 Email (Resend)

All in [email-setup.md](email-setup.md): verify `lalaforever.com` in Resend, connect it to
Supabase SMTP for password reset emails, paste the reset template. You can test before the
domain is verified ([§1.1](email-setup.md#11-testing-before-the-domain-is-verified)).

### 3.4 Vercel

1. Project root `app/`, build `npm run build`, output `dist` (`app/vercel.json` already rewrites
   every route to `index.html`).
2. Environment variables for Production and Preview: `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY`. Only the publishable key: **never** the service role key.
3. Redeploy after changing them.

### 3.5 Status of the live project (as of December 12, 2026)

| Item | Status |
| --- | --- |
| First 20 migrations (tables through `app_backend_rpcs`) | Pushed; types regenerated |
| `20261212002752_unique_account_email` | **To push** (one email, one account) |
| `admin-create-user` Edge Function (with the duplicate-email message) | **To deploy / redeploy** |
| Redirect URLs for `/reset-password` | To confirm |
| Vercel environment variables | To confirm (names above) |
| Resend + custom SMTP | Not done yet |
| Supabase project name "Lalaforever Portal" (Settings → General) | Optional |

## 4. Features

| Area | What it does | Where |
| --- | --- | --- |
| Sign-in and accounts | Sign in, forgot / reset password, first-login onboarding (new password + profile), sign out. Roles: `intern`, `intern_leader`, `northstar`, `admin`. One email = one account | `features/login`, `lib/authApi.ts`, `pages/Welcome.tsx` |
| Dashboard | Announcements, priority tasks, to-dos, hours, calendar, messages, quick links and docs, availability | `pages/Dashboard.tsx` |
| Direct messages | Direct and title group chats, photos, files, voice notes, replies, reactions, pin, mute, unread counts, live updates | `features/dms`, `lib/dmsApi.ts` |
| Hours log | Log hours (pending until an admin approves), weekly and internship targets, hour reserve | `features/hoursLog`, `lib/hoursApi.ts` |
| Schedule and availability | Meetings for everyone, a title or chosen people; weekly availability and day-off exceptions | `features/schedule`, `features/availability` |
| Events | Company events with contacts, admins create and end them | `features/events` |
| Forms | Admins build award form templates, send them; people fill in and sign; admins review | `features/forms`, `lib/formsApi.ts` |
| Tickets | IT tickets: create, claim, assign, resolve with a note | `features/tickets` |
| Requests and notices | Profile changes and hours wait for admin review; results arrive as notices in the bell | `features/requests`, `features/announcements` |
| Organization | Directory, member profiles, friend invitations | `features/organization`, `features/friends` |
| Profile and payment | Profile, photo, password; Zelle or bank details (account number encrypted in Vault, reveals logged) | `features/profile`, `lib/paymentsApi.ts` |
| Admin setup | Users (create, role, title, permissions), titles, priority tasks, forms, hours targets | `features/admin`, `pages/*Config.tsx` |
| Search, settings, quick tour | Global search, notification settings, dark theme, a guided tour | `features/search`, `features/settings`, `features/tour` |

### Code map

- `app/src/lib/supabaseClient.ts`: the one Supabase client (publishable key only).
- `app/src/lib/*Api.ts`: one file per area; every function returns `{ data, error }`.
- `app/src/lib/live.ts`: one shared Realtime channel; hooks subscribe to topics and reload.
- `app/src/lib/directory.ts`: cached names and avatars of everyone.
- `app/src/lib/db.ts`: error mapping and small helpers; `database.types.ts`: generated types.
- `supabase/migrations/`: schema, RLS, functions, triggers, storage, realtime.
- `supabase/functions/admin-create-user/`: account creation with the service role key (server only).
- `supabase/seed.sql`: fake data for the local stack only.

## 5. Accomplishments

- **Real backend:** moved every feature from browser-only mock data to Supabase, keeping the
  same API shapes so the UI barely changed.
- **Security model:** RLS on every table, writes with rules go through database functions,
  roles can't be self-assigned (they live in `app_metadata`, set only by the Edge Function),
  bank account numbers encrypted in Vault with an access log, no secret key in the browser.
- **Live collaboration:** chats, notices, tickets, to-dos and lists update in real time.
- **Account lifecycle:** admin-created accounts, forced first-login password change, password
  reset by email, unique emails across roles.
- **Testing without risk:** `npm run dev:mock` with a seeded local Supabase.
- **Branding:** renamed to Lalaforever Portal, new favicon and logo.

## 6. Known gaps

- **No automated tests.** There is no test runner yet (`npm test` doesn't exist), although
  AGENTS.md requires tests. Work so far was checked with type check, lint, build and SQL tests
  on a local Postgres. Setting up Vitest + React Testing Library is the top engineering task.
- **Welcome and award-form emails** are designed but not built
  ([email-setup.md part 3](email-setup.md#3-welcome-and-form-emails-edge-functions--resend-api)).
- **Quick tour** still stores "seen" in the browser (the `profiles.tour_completed_at` column and
  `authApi.markTourSeen` are ready), and one tour step still says "Intern Portal".
- **Leftover mock files** no longer used by the app: `lib/supabase.ts`, `lib/paymentVault.ts`,
  and the seed arrays in `features/*/mockData.ts` (the constants there are still used).
  `lib/mockStore.ts` is still used by the tour.
- **Hard-coded lists:** the hours project list is in code, not the database.
- **Default quick link** for new accounts points to `lalaforever.org`; the domain is
  `lalaforever.com`.
- **Two-factor before revealing bank numbers** was deferred.
- **Edge Function CORS** allows any origin; tighten it to the portal's domain.
- **Build warnings:** one lint warning (`DmsWidget` `bottomRef`), and the main bundle is over
  500 kB (code-splitting would help).
- **Removed during the move:** calendar "share with teammate" and assigning a to-do to a
  custom name (neither had a real backing).

## 7. Roadmap

1. Test runner, tests for the core flows, and lint/build/tests in CI.
2. Welcome emails (intern and NorthStar) and award-form emails, with a Full name field on
   Create New User.
3. Optional "Is this a scholarship form?" checkbox on form templates.
4. Move the tour's seen state to the database (only when the tour is next updated).
5. Delete the leftover mock files; move the hours project list into the database.
6. Code-splitting, error monitoring, PNG app icons for phones.

## 8. Open questions

Product:

1. What exactly may NorthStar members and Intern Leaders do beyond interns? Should NorthStar
   members keep getting new-ticket notices?
2. Hours rules: edits after approval, exports, who sees whose hours?
3. Which events should send email, which only in-app notices, and can people opt out?
4. Data retention for messages, hours and payment details; who may delete an account?

Technical:

1. Who owns the Supabase project, the Vercel project and the `lalaforever.com` DNS?
2. Release process: who pushes migrations, and how are they reviewed and rolled back?
3. Privacy, accessibility and security requirements for profile, payment and message data.

More decisions are listed in [supabase-setup.md §17](supabase-setup.md#17-decisions-still-open).
