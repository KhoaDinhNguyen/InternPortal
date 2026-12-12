# Lalaforever Portal

The portal for Lalaforever interns, NorthStar scholars and admins: dashboard, direct messages,
hours, schedule, events, forms, tickets, profiles and admin setup, in one place.

- **Front end:** React + TypeScript single-page app in `app/`, deployed on Vercel.
- **Back end:** Supabase (Auth, Postgres with Row-Level Security, Realtime, Storage, Vault, one
  Edge Function), defined in `supabase/`.

Project status, the full setup checklist and the roadmap are in
[docs/PROJECT_STATUS_HANDOFF.md](docs/PROJECT_STATUS_HANDOFF.md).

## Tech stack

- React 19 + TypeScript 6
- Vite 8 (with the React Compiler)
- React Router 7
- Tailwind CSS 4
- Supabase (`@supabase/supabase-js`, Supabase CLI for migrations)
- Vercel

## Getting started

### Requirements

- [Node.js](https://nodejs.org/) **20.19+** or **22.12+** (Vite 8 needs one of these). Check with `node -v`.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), only to run with fake data.

### Install

```bash
git clone https://github.com/aJAYGamin/InternPortal.git
cd InternPortal/app
npm install
```

Run every npm command from `app/`.

### Option A: run with fake data (recommended for trying things out)

Start Docker Desktop, then:

```bash
npm run dev:mock
```

This starts a local Supabase in Docker, fills it with demo accounts and data, and opens the app
on <http://localhost:5173>. The first run downloads the Docker images and takes a few minutes.
Nothing touches the real database. Details: [docs/mock-data.md](docs/mock-data.md).

| Email | Password | Role |
| --- | --- | --- |
| `admin@portal.com` | `admin123` | Admin |
| `maya@portal.com` | `maya123` | Intern |
| `lead@portal.com` | `lead123` | Intern Leader |
| `priya@portal.com` | `priya123` | NorthStar |
| `new@portal.com` | `new12345` | Intern on first login (onboarding) |

These accounts exist only in the local database.

### Option B: run against the real Supabase project

Create `app/.env.local` (it's gitignored; ask the project owner for the values):

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

Then `npm run dev`. Only the publishable key goes in the front end, never the service role key.
Accounts are created by an admin in the app (Users page).

## Scripts

Run from `app/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server against the project in `.env.local` |
| `npm run dev:mock` | Dev server against a local Supabase with fake data |
| `npm run mock:reset` | Reload the fake data (and any new migrations) into the local database |
| `npm run mock:stop` | Stop the local Supabase |
| `npm run build` | Type check and production build into `app/dist` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |

Before opening a pull request, make sure `npm run lint` and `npm run build` pass.

## Database changes

The schema lives in `supabase/migrations/`; never change the database by hand in the dashboard.
From the repo root:

```bash
npx supabase migration new <name>              # create a migration file, then write the SQL
npm --prefix app run mock:reset                # try it on the local database
npx supabase db push --remote                  # apply it to the real project
npx supabase gen types typescript --remote > app/src/lib/database.types.ts
```

How every table, policy and function works: [docs/supabase-setup.md](docs/supabase-setup.md).

## Project structure

```
InternPortal/
├── AGENTS.md                Rules for AI coding agents (read before using one)
├── docs/
│   ├── PROJECT_STATUS_HANDOFF.md   Status, setup checklist, roadmap, open questions
│   ├── supabase-setup.md           Database, security and auth guide
│   ├── email-setup.md              Resend email setup and example emails
│   └── mock-data.md                Running with fake data
├── supabase/
│   ├── config.jsonc         Local Supabase settings
│   ├── migrations/          Database schema, policies, functions, triggers
│   ├── functions/           Edge Functions (admin-create-user)
│   └── seed.sql             Fake data for the local database only
└── app/
    ├── vercel.json          Vercel build and SPA route rewrites
    ├── scripts/             mock-env.mjs (used by npm run dev:mock)
    └── src/
        ├── App.tsx          Route table
        ├── pages/           One file per route
        ├── layouts/         Portal shell (header, sidebar) and shared stores
        ├── components/      Shared UI (cards, modal, badges, icons)
        ├── features/<name>/ One folder per feature: components/, hooks, types, constants
        ├── lib/             Supabase client, one API file per area, Realtime, helpers
        └── styles/          Colors and shared Tailwind class strings
```

Import aliases: `@components/*`, `@icons/*`, `@lib/*`, `@styles/*` (see `app/vite.config.ts`).

## Using AI coding agents

If you use an AI agent (Claude Code, Codex, Cursor, Copilot, …), give it [AGENTS.md](AGENTS.md)
first. In short: agents may not commit, push or merge, and a task isn't done until its tests
pass and the agent has run them.

## Deployment

Vercel builds from `app/` (`npm run build`, output `dist`); `vercel.json` sends every route to
`index.html` so refreshing a page like `/hours` works. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` in the Vercel project settings. Email setup:
[docs/email-setup.md](docs/email-setup.md).
