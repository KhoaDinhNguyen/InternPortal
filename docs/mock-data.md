# Mock data (local testing)

`npm run dev:mock` runs the portal against a **local Supabase in Docker**, filled with fake
accounts and data from [`supabase/seed.sql`](../supabase/seed.sql). It runs the same code as
production, but nothing touches the real database, and no real email is sent.

For testing only. The demo passwords are public.

## Before the first run

- **Docker Desktop** installed and **running** (whale icon steady, "Engine running").
- Nothing else using ports 54321–54327.

## Commands (from `app/`)

| Command | What it does |
| --- | --- |
| `npm run dev:mock` | Starts local Supabase if it isn't running, then the app on http://localhost:5173 with fake data. The first run downloads the Docker images (a few GB, several minutes) |
| `npm run mock:reset` | Wipes the local database, reapplies every migration and loads the fake data again. Run it after pulling new migrations, or to undo your test changes |
| `npm run mock:stop` | Stops the local Supabase containers (the data is kept for next time) |
| `npm run dev` | The normal app against the real project (`app/.env.local`), as before |

The browser tab says **[Mock] Lalaforever Portal** while you're on fake data.

## Demo accounts

The Admin, Intern and NorthStar buttons on the login page fill these in for you.

| Email | Password | Role | Notes |
| --- | --- | --- | --- |
| `admin@portal.com` | `admin123` | Admin | Taylor Brooks |
| `maya@portal.com` | `maya123` | Intern (Intern-2027) | Most data: hours, chats, tasks, calendar |
| `lead@portal.com` | `lead123` | Intern Leader | Can schedule meetings and post announcements |
| `sam.lee@portal.com` | `sam123` | Intern | Sent Maya a friend invitation |
| `alex.kim@portal.com` | `alex123` | Intern | |
| `priya@portal.com` | `priya123` | NorthStar (NorthStar-2026) | Has an award form to complete |
| `nora@portal.com` | `nora123` | NorthStar | |
| `new@portal.com` | `new12345` | Intern | First login: shows the password + profile onboarding |

## What's in it

- **Messages:** the Intern-2027 group chat (two unread for Maya), and direct chats
  Taylor–Maya, Maya–Jordan and Taylor–Priya, with a reaction.
- **Hours:** two weeks of weekdays for Maya, Jordan and Priya. Older days are approved, the
  last few are pending for the admin to review.
- **Tickets:** one open, one claimed by the admin, one resolved.
- **To-dos, priority tasks, announcements** (one for everyone, one for Intern-2027), **notices**.
- **Schedule:** an all-hands, an intern standup, a 1:1 with Maya, the Fall Volunteer Drive event,
  weekly availability, and a day off for Maya.
- **Forms:** the "2026 North Star Scholar – Award Acceptance" template, sent to Priya.

Dates are relative to the day the data was loaded. Run `npm run mock:reset` to bring them up to
date.

## Useful local pages

`npm run dev:mock` prints these when it starts:

- **Studio** (browse and edit the tables): http://127.0.0.1:54323
- **Email inbox** (password reset emails land here, nothing is really sent): http://127.0.0.1:54324

## Changing the fake data

Edit `supabase/seed.sql`, then run `npm run mock:reset`. Keep everyone fictional, and keep
`@portal.com` emails.

## Safety

- `seed.sql` only runs on the local stack (`supabase start` and `supabase db reset`).
  `supabase db push` never runs it. **Never** add `--include-seed` when pushing to the real
  project.
- `dev:mock` writes the local URL and key to `app/.env.mock.local` (gitignored). The app refuses
  to start in mock mode if that URL isn't `localhost` or `127.0.0.1`.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "Couldn't start local Supabase" or `dockerDesktopLinuxEngine` errors | Docker Desktop isn't running, or stopped during the download. Open it, wait for "Engine running", run `npm run dev:mock` again |
| Downloads keep failing halfway | Docker Desktop → Settings → Resources: give it more memory (4 GB or more) and disk space, then retry |
| Port already in use | Another local Supabase project is running: `npx supabase stop --all`, then retry |
| Login says the email or password is wrong | The data didn't load: `npm run mock:reset` |
| New tables or functions are missing | You pulled new migrations: `npm run mock:reset` |
