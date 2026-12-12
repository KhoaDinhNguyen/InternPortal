# Setting up real data with Supabase

This guide replaces the portal's mock backend (`app/src/lib/*Api.ts` + `localStorage`) with a real
Supabase project: Auth, Postgres tables, Row-Level Security (RLS), RPC functions, Storage and Realtime.

It is written from what the app does today. Every table and rule below maps to a mock API in
`app/src/lib/` and the types in `app/src/features/*/types.ts`, so the UI can keep working while
`lib/` is swapped over one file at a time.

> **Security model in one line:** the browser only ever has the publishable (anon) key. Every
> permission the mock APIs check in JavaScript is enforced again in the database by RLS or by a
> `security definer` function. Client-side checks (`ProtectedRoute`, hidden buttons) stay as a UI aid only.

---

## Contents

1. [Before you start](#1-before-you-start)
2. [What maps to what](#2-what-maps-to-what)
3. [Step 1: types (enums)](#3-step-1-types-enums)
4. [Step 2: tables](#4-step-2-tables)
5. [Step 3: helper functions](#5-step-3-helper-functions)
6. [Step 4: Row-Level Security](#6-step-4-row-level-security)
7. [Step 5: RPC functions (writes that need rules)](#7-step-5-rpc-functions-writes-that-need-rules)
8. [Step 6: triggers](#8-step-6-triggers)
9. [Step 7: function and table privileges](#9-step-7-function-and-table-privileges)
10. [Step 8: Storage (photos, chat files)](#10-step-8-storage-photos-chat-files)
11. [Step 9: Auth settings and creating accounts](#11-step-9-auth-settings-and-creating-accounts)
12. [Step 10: Realtime](#12-step-10-realtime)
13. [Step 11: seed data and the first admin](#13-step-11-seed-data-and-the-first-admin)
14. [Step 12: connect the app](#14-step-12-connect-the-app)
15. [Authentication in the app](#15-authentication-in-the-app)
16. [Checking RLS works](#16-checking-rls-works)
17. [Decisions still open](#17-decisions-still-open)

---

## 1. Before you start

- A Supabase project (one per environment: development, staging, production).
- The [Supabase CLI](https://supabase.com/docs/guides/cli) if you want migrations in git (recommended):
  `npx supabase init`, then put each SQL step below in its own file under `supabase/migrations/`.
  Otherwise paste each step into **SQL Editor** in order.
- Run steps **in order**: later steps reference earlier tables and functions.

Keys:

| Key                       | Where it goes                                      | Safe in the browser?        |
| ------------------------- | -------------------------------------------------- | --------------------------- |
| Project URL               | `VITE_SUPABASE_URL` in `app/.env.local` and Vercel | Yes                         |
| Publishable / anon key    | `VITE_SUPABASE_PUBLISHABLE_KEY`                    | Yes (RLS protects the data) |
| Secret / service-role key | Edge Function secrets only                         | **Never.** It bypasses RLS. |

---

## 2. What maps to what

| App feature                             | Mock store today (`localStorage` key or in-memory)       | Mock API                                       | Supabase                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Accounts, sign-in                       | `mock-supabase-users`, `mock-supabase-session`           | `lib/supabase.ts`                              | Supabase Auth + `profiles`                                                                                               |
| Profile (basic, background)             | inside the user                                          | `lib/supabase.ts`, `requestsApi.ts`            | `profiles`, `profile_details`                                                                                            |
| Payment details                         | inside the profile (account number in `mock-bank-vault`) | same, `paymentVault.ts`                        | `payment_details` (last 4 digits) + **Supabase Vault** (encrypted account number)                                        |
| Account number reveals                  | `mock-payment-access-log`                                | `paymentsApi.ts`                               | `reveal_account_number()` + `payment_access_log`                                                                         |
| Profile photo                           | `avatarUrl` on the user                                  | `lib/supabase.ts`                              | `profiles.avatar_path` + `avatars` bucket                                                                                |
| Titles (teams)                          | `mock-titles`                                            | `titlesApi.ts`                                 | `titles`                                                                                                                 |
| Title group chats, DMs                  | `mock-group-chats`; DMs in memory                        | `titlesApi.ts`, `features/dms`                 | `conversations`, `conversation_members`, `conversation_settings`, `messages`, `message_attachments`, `message_reactions` |
| Friends                                 | `mock-friend-invitations`                                | `friendsApi.ts`                                | `friend_invitations`                                                                                                     |
| Announcements                           | `mock-announcements`                                     | `announcementsApi.ts`                          | `announcements`, `announcement_recipients`, `announcement_dismissals`                                                    |
| Notices (bell)                          | `mock-notifications`                                     | `requestsApi.ts` (`notifyUsers`)               | `notifications`                                                                                                          |
| Request History (profile, hours, forms) | `mock-profile-requests`                                  | `requestsApi.ts`, `hoursApi.ts`, `formsApi.ts` | `requests`                                                                                                               |
| Hours targets, internship dates         | `mock-intern-config`                                     | `internConfigApi.ts`                           | `intern_requirements`                                                                                                    |
| Reserved hours                          | `mock-reserve-uses`                                      | `hoursReserve.ts`, `hoursApi.ts`               | `reserve_uses` + `reserve_summary()`                                                                                     |
| Tickets                                 | `mock-tickets`                                           | `ticketsApi.ts`                                | `tickets`                                                                                                                |
| Priority tasks                          | `mock-priority-tasks`                                    | `priorityTasksApi.ts`                          | `priority_tasks`                                                                                                         |
| Events (company-wide)                   | `mock-portal-events`                                     | `eventsApi.ts`                                 | `portal_events`, `event_contacts`                                                                                        |
| Meetings (Schedule page)                | `mock-events`                                            | `scheduleApi.ts`                               | `meetings`, `meeting_invitees`                                                                                           |
| Availability                            | `mock-availability`                                      | `availabilityApi.ts`                           | `availability_ranges`, `availability_overrides`, `availability_override_notes`                                           |
| Award forms                             | `mock-forms-v2`, `mock-form-assignments`                 | `formsApi.ts`                                  | `form_templates`, `form_assignments` (+ `requests` for submissions)                                                      |
| Team To-Do                              | in memory                                                | `features/todo`                                | `todos`                                                                                                                  |
| Dashboard calendar                      | in memory                                                | `features/calendar`                            | `calendar_entries`                                                                                                       |
| Quick links / Quick Docs                | in memory                                                | `features/quickLinks`, `features/quickDocs`    | `quick_links`, `quick_docs`                                                                                              |
| Notification settings                   | `mock-notification-settings`                             | `settingsApi.ts`                               | `notification_settings`                                                                                                  |
| Quick tour seen                         | `mock-tour-seen`                                         | `features/tour`                                | `profiles.tour_completed_at`                                                                                             |
| Theme (light / dark)                    | `portal-theme`                                           | `features/settings`                            | **Stays in `localStorage`** (per device, by design)                                                                      |

---

## 3. Step 1: types (enums)

```sql
-- 01_types.sql
create type public.user_role         as enum ('admin', 'intern', 'intern_leader', 'northstar');
create type public.request_type      as enum ('profile', 'hours', 'form');
create type public.request_status    as enum ('pending', 'approved', 'rejected');
create type public.ticket_status     as enum ('open', 'resolved');
create type public.ticket_urgency    as enum ('low', 'medium', 'high');
create type public.priority_status   as enum ('in_progress', 'closed', 'dismissed');
create type public.portal_event_status as enum ('in_progress', 'ended');
create type public.meeting_audience  as enum ('everyone', 'title', 'people');
create type public.override_kind     as enum ('off', 'custom');
create type public.invitation_status as enum ('pending', 'accepted', 'declined');
create type public.conversation_kind as enum ('direct', 'title_group');
create type public.attachment_kind   as enum ('image', 'audio', 'file');
create type public.payment_method    as enum ('zelle', 'bank');
create type public.bank_account_type as enum ('checking', 'savings');
create type public.todo_priority     as enum ('low', 'medium', 'high');
```

A `null` role means "account not activated yet" (the mock's `role: null`).

---

## 4. Step 2: tables

Conventions: `uuid` ids (`gen_random_uuid()`), `timestamptz` times, `date` for calendar days
(`YYYY-MM-DD` in the app), `time` for times of day (`HH:MM`). Length limits match the app's `MAX_*`
constants so the database rejects what the UI would.

### 4.1 People and teams

```sql
-- 02_tables_people.sql

-- Admin-managed titles ("Intern-2027"): the key that groups people into a team and a group chat
create table public.titles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 60),   -- MAX_TITLE_LENGTH
  created_at  timestamptz not null default now()
);
create unique index titles_name_unique on public.titles (lower(name));

-- One row per auth user. Account fields (set by admins) + what everyone may see (the directory).
create table public.profiles (
  id                      uuid primary key references auth.users (id) on delete cascade,
  email                   text not null unique,
  role                    public.user_role,                       -- null = not activated
  title_id                uuid references public.titles (id) on delete restrict,
  department              text not null default '' check (char_length(department) <= 100),
  can_schedule_events     boolean not null default false,          -- may add meetings
  can_post_announcements  boolean not null default false,          -- may post announcements
  must_change_password    boolean not null default true,           -- first-login setup still to do
  full_name               text check (char_length(full_name) <= 100),
  preferred_name          text not null default '' check (char_length(preferred_name) <= 100),
  avatar_path             text,                                    -- object path in the `avatars` bucket
  profile_completed_at    timestamptz,                             -- null until the first profile save
  tour_completed_at       timestamptz,                             -- quick tour seen / closed
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  -- Every account except an admin needs a title; admins never have one
  constraint profiles_title_required check (role is null or role = 'admin' or title_id is not null),
  constraint profiles_admin_no_title  check (role is distinct from 'admin' or title_id is null)
);
create index profiles_title_idx on public.profiles (title_id);

-- What the user fills in beyond their name. Visible to themselves, admins and their own team.
create table public.profile_details (
  id            uuid primary key references public.profiles (id) on delete cascade,
  phone         text not null default '' check (char_length(phone) <= 30),
  skills        text[] not null default '{}',
  languages     text[] not null default '{}',
  -- Arrays shaped like the app's Education / Certificate / Job types
  education     jsonb not null default '[]' check (jsonb_typeof(education) = 'array'),
  certificates  jsonb not null default '[]' check (jsonb_typeof(certificates) = 'array'),
  jobs          jsonb not null default '[]' check (jsonb_typeof(jobs) = 'array'),
  updated_at    timestamptz not null default now()
);

-- Supabase Vault encrypts bank account numbers (on by default in new projects)
create extension if not exists supabase_vault with schema vault;

-- How a person gets paid. Only the person and admins can read it.
-- The bank account number is never stored here: it lives encrypted in Supabase Vault, and this
-- row keeps its last 4 digits and the Vault secret's id. Only reveal_account_number() decrypts it.
create table public.payment_details (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  method             public.payment_method not null,
  zelle_tag          text,
  zelle_phone        text,
  bank_name          text,
  account_holder     text,
  routing_number     text check (routing_number ~ '^[0-9]{9}$'),   -- identifies the bank, not the person
  account_last4      text check (account_last4 ~ '^[0-9]{4}$'),
  account_secret_id  uuid,                                         -- vault.secrets id of the full number
  account_type       public.bank_account_type,
  updated_at         timestamptz not null default now(),
  constraint payment_shape check (
    (method = 'zelle' and coalesce(zelle_tag, zelle_phone) is not null and account_secret_id is null)
    or (method = 'bank' and bank_name is not null and account_holder is not null and routing_number is not null
        and account_last4 is not null and account_secret_id is not null and account_type is not null)
  )
);

-- Every time an admin reveals someone's full account number. Written only by
-- reveal_account_number(); nobody can change or delete a row (Step 7).
create table public.payment_access_log (
  id         bigint generated always as identity primary key,
  viewer_id  uuid references public.profiles (id) on delete set null,
  user_id    uuid references public.profiles (id) on delete set null,
  viewed_at  timestamptz not null default now()
);
create index payment_access_log_user_idx on public.payment_access_log (user_id, viewed_at desc);
```

> **How bank numbers are protected**
>
> - **Encrypted at rest.** The account number is a Vault secret. Vault keeps its encryption key
>   outside the database, so a dump, a backup or a stray `select *` shows only ciphertext.
> - **Masked everywhere.** Normal reads (profile, Organization page, Request History) get
>   `account_last4` only. Profile-change requests store the masked profile too, and a pending new
>   number waits in Vault (`requests.new_account_secret_id`) until an admin reviews it.
> - **Reveal is logged.** An admin sees the full number only by calling `reveal_account_number()`,
>   which writes a `payment_access_log` row first. Requiring two-factor for it is a one-function
>   follow-up once the app has an MFA step ([15.11](#1511-security-settings-to-turn-on)).
> - **Changes are announced.** The owner gets a notice whenever their payment details change, so a
>   swapped account number doesn't go unnoticed.
> - **Not protected from:** someone with the database password or the secret key (they can query
>   `vault.decrypted_secrets`). Keep both out of the app, out of chats and out of git. For more,
>   encrypt in an Edge Function with a key only that function holds.
>
> The routing number stays plain: it identifies the bank, not the person.

### 4.2 Messaging and friends

```sql
-- 03_tables_messaging.sql

-- A direct chat (two members) or a title's group chat (members = everyone holding the title)
create table public.conversations (
  id          uuid primary key default gen_random_uuid(),
  kind        public.conversation_kind not null,
  title_id    uuid unique references public.titles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint conversation_title_matches_kind check ((kind = 'title_group') = (title_id is not null))
);

-- Members of DIRECT chats only (group membership comes from profiles.title_id)
create table public.conversation_members (
  conversation_id  uuid references public.conversations (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete cascade,
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

-- Per person, per chat: pinned, muted, and how far they've read (drives unread counts and "seen")
create table public.conversation_settings (
  conversation_id  uuid references public.conversations (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete cascade,
  is_pinned        boolean not null default false,
  is_muted         boolean not null default false,
  last_read_at     timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid not null references public.profiles (id) on delete cascade,
  body             text not null default '' check (char_length(body) <= 4000),
  reply_to_id      uuid references public.messages (id) on delete set null,
  created_at       timestamptz not null default now(),
  edited_at        timestamptz,
  deleted_at       timestamptz                    -- "Message deleted" placeholder
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- Photos (up to 4), files (up to 4, 5 MB each) and one voice message per message
create table public.message_attachments (
  id            uuid primary key default gen_random_uuid(),
  message_id    uuid not null references public.messages (id) on delete cascade,
  kind          public.attachment_kind not null,
  storage_path  text not null,                    -- object in the `dm-attachments` bucket
  name          text not null check (char_length(name) <= 255),
  size_bytes    integer check (size_bytes >= 0),
  duration_sec  integer check (duration_sec between 0 and 120),   -- MAX_VOICE_SECONDS
  created_at    timestamptz not null default now()
);
create index message_attachments_message_idx on public.message_attachments (message_id);

create table public.message_reactions (
  message_id  uuid references public.messages (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete cascade,
  emoji       text not null check (char_length(emoji) <= 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table public.friend_invitations (
  id            uuid primary key default gen_random_uuid(),
  from_id       uuid not null references public.profiles (id) on delete cascade,
  to_id         uuid not null references public.profiles (id) on delete cascade,
  message       text check (char_length(message) <= 300),        -- MAX_INVITE_MESSAGE
  status        public.invitation_status not null default 'pending',
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  constraint friend_not_self check (from_id <> to_id)
);
-- At most one pending invitation between two people, whichever way it was sent
create unique index friend_invitations_one_pending
  on public.friend_invitations (least(from_id, to_id), greatest(from_id, to_id))
  where status = 'pending';
```

### 4.3 Announcements and notices

```sql
-- 04_tables_announcements.sql

create table public.announcements (
  id              bigint generated always as identity primary key,
  title           text not null check (char_length(trim(title)) between 1 and 200),
  body            text not null default '' check (char_length(body) <= 5000),
  tag             text not null default 'General' check (char_length(tag) <= 40),
  for_everyone    boolean not null default false,  -- also reaches people who join later
  audience_label  text not null default '',        -- "Everyone", "Intern-2027 and 2 others"
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);

-- Who an announcement was sent to (empty when for_everyone)
create table public.announcement_recipients (
  announcement_id  bigint references public.announcements (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete cascade,
  primary key (announcement_id, user_id)
);
create index announcement_recipients_user_idx on public.announcement_recipients (user_id);

-- "Dismiss" hides an announcement for that one person
create table public.announcement_dismissals (
  announcement_id  bigint references public.announcements (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete cascade,
  dismissed_at     timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

-- Personal notices in the bell (request decisions, tickets, forms, events, meetings…)
create table public.notifications (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  kind          text not null check (kind in (
                  'approved', 'rejected', 'ticket', 'ticketClaimed', 'ticketAssigned',
                  'ticketUnclaimed', 'ticketResolved', 'hoursPending', 'formSubmitted',
                  'formAssigned', 'event', 'meeting', 'eventCancelled', 'paymentChanged')),
  title         text not null,
  body          text not null default '',
  link_label    text,
  link_to       text check (link_to is null or link_to like '/%'),   -- portal paths only
  created_at    timestamptz not null default now(),
  dismissed_at  timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc) where dismissed_at is null;
```

### 4.4 Forms, requests, hours

```sql
-- 05_tables_requests.sql

-- Award form templates (admins only). JSON arrays use the app's FormVariable / FormField / FormStatement shapes.
create table public.form_templates (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(trim(name)) between 1 and 120),
  heading         text not null default '',
  subheading      text not null default '',
  message         text not null default '',
  variables       jsonb not null default '[]' check (jsonb_typeof(variables) = 'array'),
  fields          jsonb not null default '[]' check (jsonb_typeof(fields) = 'array'),
  statements      jsonb not null default '[]' check (jsonb_typeof(statements) = 'array'),
  signature_note  text not null default '',
  created_by      uuid references public.profiles (id) on delete set null,
  updated_at      timestamptz not null default now()
);

-- A form sent to one person. Keeps its own copy of the template so later edits don't change it.
create table public.form_assignments (
  id               uuid primary key default gen_random_uuid(),
  template_id      uuid references public.form_templates (id) on delete set null,
  template         jsonb not null,                                     -- FormTemplate as sent
  variable_values  jsonb not null default '{}' check (jsonb_typeof(variable_values) = 'object'),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  assigned_at      timestamptz not null default now(),
  assigned_by      uuid references public.profiles (id) on delete set null
);
create index form_assignments_user_idx on public.form_assignments (user_id);

-- Everything that waits for an admin: profile changes, logged hours, submitted award forms
create table public.requests (
  id             uuid primary key default gen_random_uuid(),
  type           public.request_type not null,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  status         public.request_status not null default 'pending',
  submitted_at   timestamptz not null default now(),
  reviewed_at    timestamptz,
  reviewed_by    uuid references public.profiles (id) on delete set null,
  admin_note     text check (char_length(admin_note) <= 1000),
  -- type = 'profile': whole Profile objects (app shape), before and after. Bank account numbers
  -- appear only as `accountLast4`; a new full number waits encrypted in Vault until the review.
  old_profile    jsonb,
  new_profile    jsonb,
  new_account_secret_id uuid,                                         -- vault.secrets id; cleared on review
  -- type = 'hours'
  work_date      date,
  project        text check (char_length(project) <= 60),
  description    text check (char_length(description) <= 1000),
  hours          numeric(4, 2) check (hours > 0 and hours <= 24),          -- MAX_HOURS_PER_LOG
  -- type = 'form': the exact wording that was signed (FormSnapshot)
  assignment_id  uuid references public.form_assignments (id) on delete cascade,
  form_snapshot  jsonb,
  constraint request_shape check (
       (type = 'profile' and old_profile is not null and new_profile is not null)
    or (type = 'hours'   and work_date is not null and project is not null and description is not null and hours is not null)
    or (type = 'form'    and assignment_id is not null and form_snapshot is not null)
  ),
  -- A full account number never lands in a snapshot (it belongs in Vault)
  constraint request_no_account_number check (
    old_profile #> '{payment,accountNumber}' is null and new_profile #> '{payment,accountNumber}' is null
  )
);
create unique index requests_one_pending_profile on public.requests (user_id) where type = 'profile' and status = 'pending';
create index requests_user_idx  on public.requests (user_id, submitted_at desc);
create index requests_hours_idx on public.requests (user_id, work_date) where type = 'hours';
create index requests_pending_idx on public.requests (submitted_at) where status = 'pending';

-- Targets and internship dates per intern / Intern Leader / NorthStar (Hours Setup page)
create table public.intern_requirements (
  user_id           uuid primary key references public.profiles (id) on delete cascade,
  weekly_hours      numeric(5, 2) not null default 16  check (weekly_hours between 0 and 80),       -- MAX_WEEKLY_HOURS
  internship_hours  numeric(6, 2) not null default 160 check (internship_hours between 0 and 2000), -- MAX_INTERNSHIP_HOURS
  start_date        date,
  end_date          date,
  updated_at        timestamptz not null default now(),
  updated_by        uuid references public.profiles (id) on delete set null,
  constraint internship_dates check (start_date is null or end_date is null or start_date <= end_date)
);

-- Reserved hours moved into a short week (the balance itself is computed, never stored)
create table public.reserve_uses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  week_start  date not null check (extract(isodow from week_start) = 1),   -- a Monday
  hours       numeric(5, 2) not null check (hours > 0),
  used_at     timestamptz not null default now()
);
create index reserve_uses_user_idx on public.reserve_uses (user_id, week_start);
```

### 4.5 Work: tickets, priority tasks, to-dos

```sql
-- 06_tables_work.sql

create table public.tickets (
  id               uuid primary key default gen_random_uuid(),
  author_id        uuid not null references public.profiles (id) on delete cascade,
  title            text not null check (char_length(trim(title)) between 1 and 200),
  description      text not null check (char_length(trim(description)) between 1 and 5000),
  category         text not null check (category in ('Account & Access', 'Hardware', 'Software', 'Network / Wi-Fi', 'Other')),
  urgency          public.ticket_urgency not null default 'medium',
  status           public.ticket_status not null default 'open',
  created_at       timestamptz not null default now(),
  assignee_id      uuid references public.profiles (id) on delete set null,
  assigned_by      uuid references public.profiles (id) on delete set null,   -- null when claimed
  assigned_at      timestamptz,
  resolved_at      timestamptz,
  resolved_by      uuid references public.profiles (id) on delete set null,
  resolution_note  text check (char_length(resolution_note) <= 2000),
  constraint ticket_resolution check (status = 'open' or (resolved_at is not null and coalesce(trim(resolution_note), '') <> ''))
);
create index tickets_status_idx on public.tickets (status, created_at desc);
create index tickets_assignee_idx on public.tickets (assignee_id) where status = 'open';

create table public.priority_tasks (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (char_length(trim(title)) between 1 and 120),   -- MAX_PRIORITY_TITLE
  description         text check (char_length(description) <= 2000),                      -- MAX_PRIORITY_DESCRIPTION
  link_kind           text check (link_kind in ('internal', 'external')),
  link_target         text,
  user_id             uuid not null references public.profiles (id) on delete cascade,
  form_assignment_id  uuid references public.form_assignments (id) on delete cascade,     -- task created by sending a form
  status              public.priority_status not null default 'in_progress',
  user_can_close      boolean not null default false,
  created_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete set null,
  updated_at          timestamptz not null default now(),
  closed_at           timestamptz,
  closed_by           uuid references public.profiles (id) on delete set null,
  constraint priority_link_pair     check ((link_kind is null) = (link_target is null)),
  constraint priority_link_external check (link_kind is distinct from 'external' or link_target ~* '^https?://'),
  constraint priority_link_internal check (link_kind is distinct from 'internal' or link_target ~ '^/[^/]')
);
create index priority_tasks_user_idx on public.priority_tasks (user_id) where status = 'in_progress';

-- Team To-Do. Tasks that come from tickets are NOT stored here: build them from `tickets` in the client.
create table public.todos (
  id           bigint generated always as identity primary key,
  text         text not null check (char_length(trim(text)) between 1 and 300),
  done         boolean not null default false,
  priority     public.todo_priority not null default 'medium',
  author_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  assignee_id  uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  done_at      timestamptz
);
create index todos_assignee_idx on public.todos (assignee_id);
create index todos_author_idx on public.todos (author_id);
```

### 4.6 Events, meetings, availability, calendar

```sql
-- 07_tables_schedule.sql

-- Company-wide events (admins create; everyone sees)
create table public.portal_events (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(trim(title)) between 1 and 120),   -- MAX_EVENT_TITLE
  description  text not null default '' check (char_length(description) <= 4000),
  status       public.portal_event_status not null default 'in_progress',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  ended_at     timestamptz
);

-- People running an event (may not have an account, so details are typed in)
create table public.event_contacts (
  id        uuid primary key default gen_random_uuid(),
  event_id  uuid not null references public.portal_events (id) on delete cascade,
  name      text not null check (char_length(trim(name)) between 1 and 100),
  role      text not null default '',
  email     text not null default '',
  phone     text not null default '',
  position  smallint not null default 0
);

-- Meetings added on the Schedule page
create table public.meetings (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (char_length(trim(title)) between 1 and 120),
  meeting_date       date not null,
  start_time         time not null,
  end_time           time not null,                                     -- '24:00' allowed
  location           text check (char_length(location) <= 200),
  description        text check (char_length(description) <= 1000),
  audience           public.meeting_audience not null,
  audience_title_id  uuid references public.titles (id) on delete cascade,
  created_by         uuid not null references public.profiles (id) on delete cascade,
  created_at         timestamptz not null default now(),
  constraint meeting_times check (end_time > start_time),
  constraint meeting_title_audience check ((audience = 'title') = (audience_title_id is not null))
);
create index meetings_date_idx on public.meetings (meeting_date);

-- Invitees when audience = 'people'
create table public.meeting_invitees (
  meeting_id  uuid references public.meetings (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete cascade,
  primary key (meeting_id, user_id)
);
create index meeting_invitees_user_idx on public.meeting_invitees (user_id);

-- The repeating weekly schedule: one row per block of time (up to 3 per day, enforced by save_weekly_availability)
create table public.availability_ranges (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6),   -- 0 = Sunday, like Date.getDay()
  start_time  time not null,
  end_time    time not null,
  created_at  timestamptz not null default now(),
  constraint availability_range_order check (end_time > start_time)
);
create index availability_ranges_user_idx on public.availability_ranges (user_id, weekday);

-- One-off exceptions for a date (time off, or different hours)
create table public.availability_overrides (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  override_date  date not null,
  kind           public.override_kind not null,
  ranges         jsonb not null default '[]' check (jsonb_typeof(ranges) = 'array'),   -- [{start,end}]
  created_at     timestamptz not null default now(),
  unique (user_id, override_date),
  constraint override_off_has_no_ranges check (kind = 'custom' or ranges = '[]'::jsonb)
);

-- Exception notes are personal ("Dentist"): kept apart so teammates can read the exception but not the note
create table public.availability_override_notes (
  override_id  uuid primary key references public.availability_overrides (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  note         text not null check (char_length(note) <= 120)   -- MAX_OVERRIDE_NOTE
);

-- Personal entries on the dashboard calendar widget (meetings come from `meetings`)
create table public.calendar_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  entry_date    date not null,
  title         text not null check (char_length(trim(title)) between 1 and 120),
  color         text not null default '#2b6cb0' check (color ~ '^#[0-9a-fA-F]{6}$'),
  repeat_freq   text check (repeat_freq in ('daily', 'weekly', 'monthly', 'yearly')),
  repeat_ends   text check (repeat_ends in ('never', 'on', 'after')),
  repeat_until  date,
  repeat_count  integer check (repeat_count > 0),
  created_at    timestamptz not null default now()
);
create index calendar_entries_user_idx on public.calendar_entries (user_id, entry_date);
```

### 4.7 Personal settings and shortcuts

```sql
-- 08_tables_personal.sql

create table public.quick_links (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label       text not null check (char_length(trim(label)) between 1 and 30),
  url         text not null check (url ~* '^https?://'),
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);
create index quick_links_user_idx on public.quick_links (user_id, position);

create table public.quick_docs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null check (char_length(trim(title)) between 1 and 60),
  url         text not null check (url ~* '^https?://'),
  doc_type    text not null default 'Doc' check (doc_type in ('Doc', 'PDF', 'Form', 'Sheet', 'Slide')),
  position    integer not null default 0,
  updated_at  timestamptz not null default now()
);
create index quick_docs_user_idx on public.quick_docs (user_id, position);

-- The NotificationSettings object as JSON (features / channels / reminders); defaults are filled in by the app
create table public.notification_settings (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  settings    jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
  updated_at  timestamptz not null default now()
);
```

---

## 5. Step 3: helper functions

Small functions RLS policies call. They are `security definer` so they can read `profiles` without
running into `profiles`' own policies (which would otherwise recurse), and `stable` so Postgres
evaluates them once per query when wrapped in `(select …)`.

```sql
-- 09_helpers.sql

create or replace function public.my_role()
returns public.user_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.my_title_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select title_id from public.profiles where id = auth.uid()
$$;

-- Signed in AND activated (has a role)
create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role is not null from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- Interns and Intern Leaders (claim and resolve tickets)
create or replace function public.is_intern(r public.user_role)
returns boolean language sql immutable as $$
  select coalesce(r in ('intern', 'intern_leader'), false)
$$;

-- Roles that log hours and have requirements
create or replace function public.logs_hours(r public.user_role)
returns boolean language sql immutable as $$
  select coalesce(r in ('intern', 'intern_leader', 'northstar'), false)
$$;

-- Admins and Intern Leaders hand tickets out
create or replace function public.can_assign_tickets()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('admin', 'intern_leader') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.can_post_announcements()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' or (role is not null and can_post_announcements)
                   from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.can_schedule_meetings()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' or (role is not null and can_schedule_events)
                   from public.profiles where id = auth.uid()), false)
$$;

-- Direct chat: a member. Title group chat: holds that title (admins are in no group chat).
create or replace function public.can_access_conversation(cid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_members m
                 where m.conversation_id = cid and m.user_id = auth.uid())
      or exists (select 1 from public.conversations c
                 join public.profiles p on p.id = auth.uid()
                 where c.id = cid and c.kind = 'title_group'
                   and p.role is not null and p.role <> 'admin' and p.title_id = c.title_id)
$$;

-- Same check from a Storage folder name (first folder of the object path = conversation id)
create or replace function public.can_access_conversation_folder(folder text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if folder !~ '^[0-9a-fA-F-]{36}$' then return false; end if;
  return public.can_access_conversation(folder::uuid);
end $$;

-- Authorship checks used by child tables (avoids policies on two tables querying each other)
create or replace function public.is_announcement_author(aid bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.announcements where id = aid and created_by = auth.uid())
$$;

create or replace function public.is_meeting_author(mid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.meetings where id = mid and created_by = auth.uid())
$$;

create or replace function public.is_message_sender(mid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.messages where id = mid and sender_id = auth.uid())
$$;

create or replace function public.message_conversation(mid uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select conversation_id from public.messages where id = mid
$$;

-- Internal: writes notices for people (never callable from the browser, see Step 7)
create or replace function public.notify_users(
  p_user_ids uuid[], p_kind text, p_title text, p_body text,
  p_link_label text default null, p_link_to text default null
) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, title, body, link_label, link_to)
  select distinct u, p_kind, p_title, p_body, p_link_label, p_link_to
  from unnest(p_user_ids) as u
  where u is not null
$$;

create or replace function public.admin_ids()
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(id), '{}') from public.profiles where role = 'admin'
$$;

-- Keeps updated_at current on tables that have it
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Internal: a typed bank account number as digits only, or null when blank.
-- Same rule as the app's validateDraft: 4 to 17 digits.
create or replace function public.clean_account_number(p_value text)
returns text language plpgsql immutable set search_path = '' as $$
declare v text := regexp_replace(coalesce(p_value, ''), '[^0-9]', '', 'g');
begin
  if v = '' then return null; end if;
  if char_length(v) not between 4 and 17 then raise exception 'Account number must be 4 to 17 digits'; end if;
  return v;
end $$;

-- Internal: a Profile's payment JSON as it may be stored or shown: the full account number
-- removed and `accountLast4` set (null payment stays null)
create or replace function public.masked_payment(p_payment jsonb, p_last4 text)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when p_payment is null or jsonb_typeof(p_payment) <> 'object' then null
    when p_payment ->> 'method' = 'bank' then (p_payment - 'accountNumber') || jsonb_build_object('accountLast4', p_last4)
    else p_payment - 'accountNumber' - 'accountLast4'
  end
$$;
```

---

## 6. Step 4: Row-Level Security

Turn RLS on for **every** table, then add policies. A table with RLS on and no policy for an
action denies that action. Writes that need more than "is it mine?" go through the RPC functions in
Step 5 instead of direct table writes, so many tables below have **select-only** policies on purpose.

`(select auth.uid())` and `(select public.is_admin())` are wrapped in `select` so Postgres runs them
once per query instead of once per row.

```sql
-- 10_rls.sql

do $$
declare t text;
begin
  foreach t in array array[
    'titles', 'profiles', 'profile_details', 'payment_details', 'payment_access_log',
    'conversations', 'conversation_members', 'conversation_settings', 'messages',
    'message_attachments', 'message_reactions', 'friend_invitations',
    'announcements', 'announcement_recipients', 'announcement_dismissals', 'notifications',
    'form_templates', 'form_assignments', 'requests', 'intern_requirements', 'reserve_uses',
    'tickets', 'priority_tasks', 'todos',
    'portal_events', 'event_contacts', 'meetings', 'meeting_invitees',
    'availability_ranges', 'availability_overrides', 'availability_override_notes', 'calendar_entries',
    'quick_links', 'quick_docs', 'notification_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
```

### 6.1 Who can do what (summary)

| Table                                                                    | Read                                                                                             | Write                                                                                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `titles`                                                                 | Any signed-in user                                                                               | Admins                                                                                                                                        |
| `profiles`                                                               | Yourself; any **activated** user sees everyone's directory row (name, email, role, title, photo) | Yourself: `avatar_path`, `tour_completed_at` only. Everything else via RPC (`save_my_profile`, `complete_onboarding`, `admin_update_account`) |
| `profile_details`                                                        | Yourself, admins, people with your title                                                         | Via RPC only (profile changes need approval)                                                                                                  |
| `payment_details`                                                        | **Yourself and admins only** (account number as last 4 digits)                                   | Via RPC only                                                                                                                                  |
| `payment_access_log`                                                     | Admins                                                                                           | Nobody directly; `reveal_account_number()` adds rows                                                                                          |
| `conversations`, `conversation_members`                                  | Members (direct) / title holders (group)                                                         | Via RPC `open_direct_conversation`; group chats by trigger                                                                                    |
| `conversation_settings`                                                  | Your own rows                                                                                    | Your own rows                                                                                                                                 |
| `messages`, `message_reactions`, `message_attachments`                   | Anyone in the chat                                                                               | Send as yourself in a chat you're in; edit / delete your own                                                                                  |
| `friend_invitations`                                                     | Sender and recipient                                                                             | Send as yourself; the recipient accepts / declines                                                                                            |
| `announcements`                                                          | Admins all; others: for everyone, sent to them, or their own                                     | Admins and people allowed to post                                                                                                             |
| `notifications`                                                          | Your own                                                                                         | Dismiss your own. Created only by server functions                                                                                            |
| `requests`                                                               | Your own; admins all                                                                             | Via RPC (`log_hours`, `save_my_profile`, `submit_form`, `review_request`)                                                                     |
| `intern_requirements`                                                    | Your own; admins all                                                                             | Admins                                                                                                                                        |
| `reserve_uses`                                                           | Your own; admins all                                                                             | Via RPC `apply_reserve`                                                                                                                       |
| `tickets`                                                                | Any activated user                                                                               | Report as yourself; everything else via ticket RPCs                                                                                           |
| `priority_tasks`                                                         | Your own; admins all                                                                             | Admins; you close your own via RPC if allowed                                                                                                 |
| `todos`                                                                  | Author and assignee                                                                              | Author creates / deletes; author or assignee ticks                                                                                            |
| `portal_events`, `event_contacts`                                        | Any activated user                                                                               | Admins                                                                                                                                        |
| `meetings`, `meeting_invitees`                                           | Admins; the creator; the invited (everyone / their title / named)                                | Admins and people allowed to schedule; creator or admin cancels                                                                               |
| `availability_ranges`, `availability_overrides`                          | Any activated user                                                                               | Your own                                                                                                                                      |
| `availability_override_notes`                                            | **Your own only**                                                                                | Your own                                                                                                                                      |
| `form_templates`                                                         | Admins                                                                                           | Admins                                                                                                                                        |
| `form_assignments`                                                       | Your own; admins all                                                                             | Admins                                                                                                                                        |
| `calendar_entries`, `quick_links`, `quick_docs`, `notification_settings` | Your own                                                                                         | Your own                                                                                                                                      |

### 6.2 Policies

```sql
-- 11_policies.sql

-- titles
create policy "titles: signed-in users read"  on public.titles for select to authenticated using (true);
create policy "titles: admins manage"         on public.titles for all    to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- profiles (writes: see column grants in Step 7 and the RPCs in Step 5)
create policy "profiles: read self or as an activated user" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_active()));
create policy "profiles: update own photo and tour" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- profile_details: you, admins, and people who share your title (never admins' teammates, they have none)
create policy "profile_details: self, admins, team" on public.profile_details for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.profiles p
      where p.id = profile_details.id
        and p.role is not null and p.role <> 'admin'
        and p.title_id is not null and p.title_id = (select public.my_title_id())
    )
  );

-- payment_details: you and admins only
create policy "payment_details: self and admins" on public.payment_details for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- payment_access_log: admins read who revealed which account number; rows come only from the RPC
create policy "payment_access_log: admins read" on public.payment_access_log for select to authenticated
  using ((select public.is_admin()));

-- conversations
create policy "conversations: members read" on public.conversations for select to authenticated
  using (public.can_access_conversation(id));
create policy "conversation_members: chat members read" on public.conversation_members for select to authenticated
  using (public.can_access_conversation(conversation_id));
create policy "conversation_settings: own" on public.conversation_settings for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_access_conversation(conversation_id));

-- messages
create policy "messages: chat members read" on public.messages for select to authenticated
  using (public.can_access_conversation(conversation_id));
create policy "messages: send as yourself" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_access_conversation(conversation_id));
create policy "messages: edit or delete own" on public.messages for update to authenticated
  using (sender_id = (select auth.uid())) with check (sender_id = (select auth.uid()));

create policy "message_attachments: chat members read" on public.message_attachments for select to authenticated
  using (public.can_access_conversation(public.message_conversation(message_id)));
create policy "message_attachments: add to own message" on public.message_attachments for insert to authenticated
  with check (public.is_message_sender(message_id));

create policy "message_reactions: chat members read" on public.message_reactions for select to authenticated
  using (public.can_access_conversation(public.message_conversation(message_id)));
create policy "message_reactions: react as yourself" on public.message_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_access_conversation(public.message_conversation(message_id)));
create policy "message_reactions: remove own" on public.message_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- friend_invitations
create policy "friend_invitations: sender and recipient read" on public.friend_invitations for select to authenticated
  using (from_id = (select auth.uid()) or to_id = (select auth.uid()));
create policy "friend_invitations: send as yourself" on public.friend_invitations for insert to authenticated
  with check (from_id = (select auth.uid()) and status = 'pending' and (select public.is_active()));
create policy "friend_invitations: recipient answers" on public.friend_invitations for update to authenticated
  using (to_id = (select auth.uid()) and status = 'pending')
  with check (to_id = (select auth.uid()) and status in ('accepted', 'declined'));

-- announcements
create policy "announcements: who may see" on public.announcements for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_active()) and for_everyone)
    or created_by = (select auth.uid())
    or exists (select 1 from public.announcement_recipients r
               where r.announcement_id = announcements.id and r.user_id = (select auth.uid()))
  );
create policy "announcements: allowed people post" on public.announcements for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.can_post_announcements()));
create policy "announcements: admins and authors delete" on public.announcements for delete to authenticated
  using ((select public.is_admin()) or created_by = (select auth.uid()));

create policy "announcement_recipients: self, admins, author read" on public.announcement_recipients for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or public.is_announcement_author(announcement_id));
create policy "announcement_recipients: author adds" on public.announcement_recipients for insert to authenticated
  with check (public.is_announcement_author(announcement_id));

create policy "announcement_dismissals: own" on public.announcement_dismissals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- notifications (inserted only by security-definer functions)
create policy "notifications: read own"    on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: dismiss own" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- forms
create policy "form_templates: admins" on public.form_templates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "form_assignments: admins manage" on public.form_assignments for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "form_assignments: read own" on public.form_assignments for select to authenticated
  using (user_id = (select auth.uid()));

-- requests (all writes through RPCs)
create policy "requests: own or admin" on public.requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- hours
create policy "intern_requirements: own or admin" on public.intern_requirements for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "intern_requirements: admins write" on public.intern_requirements for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "reserve_uses: own or admin" on public.reserve_uses for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- tickets (status changes through RPCs)
create policy "tickets: activated users read" on public.tickets for select to authenticated
  using ((select public.is_active()));
create policy "tickets: report as yourself" on public.tickets for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_active())
              and status = 'open' and assignee_id is null and resolved_at is null);

-- priority tasks
create policy "priority_tasks: admins manage" on public.priority_tasks for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "priority_tasks: read own" on public.priority_tasks for select to authenticated
  using (user_id = (select auth.uid()));

-- todos
create policy "todos: author and assignee read" on public.todos for select to authenticated
  using (author_id = (select auth.uid()) or assignee_id = (select auth.uid()));
create policy "todos: create as yourself" on public.todos for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_active()));
create policy "todos: author or assignee update" on public.todos for update to authenticated
  using (author_id = (select auth.uid()) or assignee_id = (select auth.uid()))
  with check (author_id = (select auth.uid()) or assignee_id = (select auth.uid()));
create policy "todos: author deletes" on public.todos for delete to authenticated
  using (author_id = (select auth.uid()));

-- events
create policy "portal_events: activated users read" on public.portal_events for select to authenticated
  using ((select public.is_active()));
create policy "portal_events: admins manage" on public.portal_events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "event_contacts: activated users read" on public.event_contacts for select to authenticated
  using ((select public.is_active()));
create policy "event_contacts: admins manage" on public.event_contacts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- meetings
create policy "meetings: admins, creator, invited" on public.meetings for select to authenticated
  using (
    (select public.is_admin())
    or created_by = (select auth.uid())
    or ((select public.is_active()) and audience = 'everyone')
    or (audience = 'title' and audience_title_id = (select public.my_title_id()))
    or (audience = 'people' and exists (select 1 from public.meeting_invitees i
                                        where i.meeting_id = meetings.id and i.user_id = (select auth.uid())))
  );
create policy "meetings: allowed people add" on public.meetings for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.can_schedule_meetings()));
create policy "meetings: creator or admin cancels" on public.meetings for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()));

create policy "meeting_invitees: self, admin, creator read" on public.meeting_invitees for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or public.is_meeting_author(meeting_id));
create policy "meeting_invitees: creator adds" on public.meeting_invitees for insert to authenticated
  with check (public.is_meeting_author(meeting_id));

-- availability
create policy "availability_ranges: activated users read" on public.availability_ranges for select to authenticated
  using ((select public.is_active()));
create policy "availability_ranges: own" on public.availability_ranges for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "availability_overrides: activated users read" on public.availability_overrides for select to authenticated
  using ((select public.is_active()));
create policy "availability_overrides: own" on public.availability_overrides for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "availability_override_notes: own only" on public.availability_override_notes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- personal tables
create policy "calendar_entries: own" on public.calendar_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "quick_links: own" on public.quick_links for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "quick_docs: own" on public.quick_docs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notification_settings: own" on public.notification_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
```

---

## 7. Step 5: RPC functions (writes that need rules)

These run as the table owner (`security definer`), check the caller themselves, and do several
writes in one transaction. Call them from the app with `supabase.rpc("name", { args })`; a
`raise exception 'message'` arrives in the browser as `error.message`, the same `{ data, error }`
shape the mock APIs return today.

### 7.1 Profiles and onboarding

```sql
-- 12_rpc_profiles.sql

-- Internal: the person's profile as the app's Profile JSON (for profile-change requests).
-- The bank account number appears only as its last 4 digits.
create or replace function public.profile_json(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', coalesce(p.full_name, ''),
    'preferredName', p.preferred_name,
    'phone', coalesce(d.phone, ''),
    'skills', to_jsonb(coalesce(d.skills, '{}')),
    'languages', to_jsonb(coalesce(d.languages, '{}')),
    'education', coalesce(d.education, '[]'),
    'certificates', coalesce(d.certificates, '[]'),
    'jobs', coalesce(d.jobs, '[]'),
    'payment', (
      select case pay.method
        when 'zelle' then jsonb_build_object('method', 'zelle', 'zelleTag', coalesce(pay.zelle_tag, ''), 'zellePhone', coalesce(pay.zelle_phone, ''))
        else jsonb_build_object('method', 'bank', 'bankName', pay.bank_name, 'accountHolder', pay.account_holder,
                                'routingNumber', pay.routing_number, 'accountLast4', pay.account_last4,
                                'accountType', pay.account_type)
      end
      from public.payment_details pay where pay.user_id = p_user)
  )
  from public.profiles p
  left join public.profile_details d on d.id = p.id
  where p.id = p_user
$$;

-- Internal: writes a Profile JSON onto the person's rows (first save, admin save, approved change).
-- Bank account: a new `accountNumber` is encrypted into Vault; left out, the number on file is kept.
create or replace function public.apply_profile(p_user uuid, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  pay      jsonb := p -> 'payment';
  v_bank   boolean := p #>> '{payment,method}' = 'bank';
  cur      public.payment_details;
  v_number text;
  v_secret uuid;
  v_last4  text;
begin
  update public.profiles
     set full_name = trim(p ->> 'name'),
         preferred_name = coalesce(trim(p ->> 'preferredName'), ''),
         profile_completed_at = coalesce(profile_completed_at, now())
   where id = p_user;

  insert into public.profile_details (id, phone, skills, languages, education, certificates, jobs)
  values (
    p_user,
    coalesce(trim(p ->> 'phone'), ''),
    array(select jsonb_array_elements_text(coalesce(p -> 'skills', '[]'))),
    array(select jsonb_array_elements_text(coalesce(p -> 'languages', '[]'))),
    coalesce(p -> 'education', '[]'),
    coalesce(p -> 'certificates', '[]'),
    coalesce(p -> 'jobs', '[]')
  )
  on conflict (id) do update set
    phone = excluded.phone, skills = excluded.skills, languages = excluded.languages,
    education = excluded.education, certificates = excluded.certificates, jobs = excluded.jobs;

  if pay is null or jsonb_typeof(pay) = 'null' then
    delete from public.payment_details where user_id = p_user;   -- the trigger drops its Vault secret
    return;
  end if;

  if v_bank then
    select * into cur from public.payment_details where user_id = p_user;
    v_number := public.clean_account_number(pay ->> 'accountNumber');
    if v_number is not null then
      v_secret := vault.create_secret(v_number, null, 'Bank account number');
      v_last4 := right(v_number, 4);
    elsif cur.method = 'bank' then
      v_secret := cur.account_secret_id;   -- left blank: keep the number on file
      v_last4 := cur.account_last4;
    else
      raise exception 'Enter the account number';
    end if;
  end if;

  insert into public.payment_details (user_id, method, zelle_tag, zelle_phone, bank_name, account_holder,
                                      routing_number, account_last4, account_secret_id, account_type)
  values (
    p_user, (pay ->> 'method')::public.payment_method,
    case when not v_bank then nullif(pay ->> 'zelleTag', '') end,
    case when not v_bank then nullif(pay ->> 'zellePhone', '') end,
    case when v_bank then nullif(trim(pay ->> 'bankName'), '') end,
    case when v_bank then nullif(trim(pay ->> 'accountHolder'), '') end,
    case when v_bank then nullif(regexp_replace(coalesce(pay ->> 'routingNumber', ''), '[^0-9]', '', 'g'), '') end,
    v_last4, v_secret,
    case when v_bank then nullif(pay ->> 'accountType', '')::public.bank_account_type end
  )
  on conflict (user_id) do update set
    method = excluded.method, zelle_tag = excluded.zelle_tag, zelle_phone = excluded.zelle_phone,
    bank_name = excluded.bank_name, account_holder = excluded.account_holder,
    routing_number = excluded.routing_number, account_last4 = excluded.account_last4,
    account_secret_id = excluded.account_secret_id,   -- a replaced secret is dropped by the trigger
    account_type = excluded.account_type;
end $$;

-- First login (non-admins): basic info. The new password is set with supabase.auth.updateUser
-- first; the trigger in Step 6 then clears must_change_password.
create or replace function public.complete_onboarding(p_full_name text, p_preferred_name text, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.role is null then raise exception 'Your account is not activated yet'; end if;
  if me.role = 'admin' then raise exception 'Admins don''t need the first-login setup'; end if;
  if me.profile_completed_at is not null and not me.must_change_password then
    raise exception 'Your profile is already set up. Change it on My Profile.';
  end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'Enter your full name'; end if;
  if coalesce(trim(p_phone), '') = '' then raise exception 'Enter your phone number'; end if;

  update public.profiles
     set full_name = trim(p_full_name), preferred_name = coalesce(trim(p_preferred_name), ''),
         profile_completed_at = coalesce(profile_completed_at, now())
   where id = me.id;
  insert into public.profile_details (id, phone) values (me.id, trim(p_phone))
  on conflict (id) do update set phone = excluded.phone;
end $$;

-- My Profile "Save": admins and first-time saves apply straight away; everyone else sends a request.
-- A new bank account number waits encrypted in Vault; the request itself keeps only its last 4 digits.
create or replace function public.save_my_profile(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me       public.profiles;
  cur      public.payment_details;
  v_number text;
  v_secret uuid;
  v_last4  text;
  v_masked jsonb;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.role is null then raise exception 'Your account is not activated yet'; end if;
  if coalesce(trim(p ->> 'name'), '') = '' then raise exception 'Enter your full name'; end if;

  if me.role = 'admin' or me.profile_completed_at is null then
    perform public.apply_profile(me.id, p);
    return 'saved';
  end if;

  if p #>> '{payment,method}' = 'bank' then
    select * into cur from public.payment_details where user_id = me.id;
    v_number := public.clean_account_number(p #>> '{payment,accountNumber}');
    if v_number is not null then
      v_secret := vault.create_secret(v_number, null, 'Bank account number (profile update waiting for review)');
      v_last4 := right(v_number, 4);
    elsif cur.method = 'bank' then
      v_last4 := cur.account_last4;
    else
      raise exception 'Enter the account number';
    end if;
  end if;

  v_masked := public.masked_payment(p -> 'payment', v_last4);
  insert into public.requests (type, user_id, old_profile, new_profile, new_account_secret_id)
  values ('profile', me.id, public.profile_json(me.id),
          (p - 'payment') || case when v_masked is null then '{}'::jsonb else jsonb_build_object('payment', v_masked) end,
          v_secret);
  -- Admins see it through the Request History count (pending requests), as in the app
  return 'pending';
exception when unique_violation then
  -- Raising undoes the whole call, the Vault secret included
  raise exception 'You already have a profile update waiting for review';
end $$;

-- Admins: the full bank account number behind "Reveal". Each call is logged first.
-- To require two-factor sign-in for it later, see 15.11.
create or replace function public.reveal_account_number(p_user uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_number text;
begin
  if not public.is_admin() then
    raise exception 'Only admins can see full account numbers' using errcode = '42501';
  end if;

  select s.decrypted_secret into v_number
    from public.payment_details pd
    join vault.decrypted_secrets s on s.id = pd.account_secret_id
   where pd.user_id = p_user and pd.method = 'bank';
  if v_number is null then raise exception 'No bank account on file' using errcode = 'P0002'; end if;

  insert into public.payment_access_log (viewer_id, user_id) values (auth.uid(), p_user);
  return v_number;
end $$;

-- Admins: role, title, department and permissions on the Users page
create or replace function public.admin_update_account(
  p_user uuid, p_role public.user_role, p_title_id uuid, p_department text,
  p_can_schedule_events boolean, p_can_post_announcements boolean
) returns public.profiles language plpgsql security definer set search_path = '' as $$
declare r public.profiles;
begin
  if not public.is_admin() then raise exception 'Only admins can change accounts'; end if;
  if p_user = auth.uid() and p_role is distinct from 'admin' then
    raise exception 'You can''t remove your own admin role';
  end if;
  update public.profiles
     set role = p_role,
         title_id = case when p_role = 'admin' then null else p_title_id end,
         department = coalesce(trim(p_department), ''),
         can_schedule_events = coalesce(p_can_schedule_events, false),
         can_post_announcements = coalesce(p_can_post_announcements, false),
         updated_at = now()
   where id = p_user
  returning * into r;
  if not found then raise exception 'User not found'; end if;
  if public.logs_hours(p_role) then
    insert into public.intern_requirements (user_id) values (p_user) on conflict do nothing;
  end if;
  return r;
end $$;
```

### 7.2 Requests and hours

```sql
-- 13_rpc_requests.sql

-- Hours Log "Log hours": pending until an admin approves; only days inside the internship
create or replace function public.log_hours(p_date date, p_project text, p_description text, p_hours numeric)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare
  me  public.profiles;
  req public.intern_requirements;
  r   public.requests;
begin
  select * into me from public.profiles where id = auth.uid();
  if not public.logs_hours(me.role) then raise exception 'Only interns and NorthStar log hours'; end if;
  if coalesce(trim(p_description), '') = '' then raise exception 'Describe what you worked on'; end if;
  if coalesce(trim(p_project), '') = '' then raise exception 'Pick a project'; end if;
  if p_hours is null or p_hours <= 0 or p_hours > 24 then raise exception 'Hours must be more than 0 and at most 24'; end if;

  select * into req from public.intern_requirements where user_id = me.id;
  if (req.start_date is not null and p_date < req.start_date) or (req.end_date is not null and p_date > req.end_date) then
    raise exception 'You can only log days inside your internship';
  end if;

  insert into public.requests (type, user_id, work_date, project, description, hours)
  values ('hours', me.id, p_date, trim(p_project), trim(p_description), p_hours)
  returning * into r;

  perform public.notify_users(public.admin_ids(), 'hoursPending', 'Hours to approve',
                              coalesce(me.full_name, me.email) || ' logged ' || p_hours || 'h.', 'Review', '/history');
  return r;
end $$;

-- Request History: admins approve or reject any pending request
create or replace function public.review_request(p_id uuid, p_decision public.request_status, p_note text default null)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare
  r         public.requests;
  v_profile jsonb;
  v_number  text;
begin
  if not public.is_admin() then raise exception 'Only admins can review requests'; end if;
  if p_decision = 'pending' then raise exception 'Choose approve or reject'; end if;

  update public.requests
     set status = p_decision, reviewed_at = now(), reviewed_by = auth.uid(), admin_note = nullif(trim(p_note), '')
   where id = p_id and status = 'pending'
  returning * into r;
  if not found then raise exception 'Request not found or already reviewed'; end if;

  if r.type = 'profile' and p_decision = 'approved' then
    v_profile := r.new_profile;
    -- A new bank account number waited in Vault: hand it to apply_profile, which stores its own copy
    if r.new_account_secret_id is not null then
      select decrypted_secret into v_number from vault.decrypted_secrets where id = r.new_account_secret_id;
      v_profile := jsonb_set(v_profile, '{payment,accountNumber}', to_jsonb(v_number));
    end if;
    perform public.apply_profile(r.user_id, v_profile);
  end if;
  -- Approved or rejected, the waiting copy is no longer needed (the trigger drops it from Vault)
  if r.new_account_secret_id is not null then
    update public.requests set new_account_secret_id = null where id = r.id returning * into r;
  end if;
  if r.type = 'form' and p_decision = 'approved' then
    update public.priority_tasks set status = 'closed', closed_at = now(), closed_by = auth.uid(), updated_at = now()
     where form_assignment_id = r.assignment_id and status = 'in_progress';
  end if;

  perform public.notify_users(
    array[r.user_id], p_decision::text,
    case r.type when 'profile' then 'Profile update ' when 'hours' then 'Hours ' else 'Award form ' end || p_decision::text,
    coalesce(nullif(trim(p_note), ''), ''),
    case when r.type = 'form' and p_decision = 'rejected' then 'Recomplete' end,
    case when r.type = 'form' and p_decision = 'rejected' then '/forms/' || r.assignment_id end
  );
  return r;
end $$;

-- Reserve: hours approved over the weekly target, minus what's been used.
-- A week's reserved hours count as worked, so if a filled week later gets more hours approved,
-- the reserved hours it no longer needs go back into the reserve (same maths as hoursLog/utils.ts).
create or replace function public.reserve_summary(p_user uuid)
returns table (earned numeric, used numeric, balance numeric)
language sql stable security definer set search_path = '' as $$
  with req as (
    select coalesce((select weekly_hours from public.intern_requirements where user_id = p_user), 16) as weekly,
           (select start_date from public.intern_requirements where user_id = p_user) as start_date,
           (select end_date from public.intern_requirements where user_id = p_user) as end_date
  ),
  approved as (
    select date_trunc('week', r.work_date)::date as week_start, sum(r.hours) as hours
    from public.requests r, req
    where r.user_id = p_user and r.type = 'hours' and r.status = 'approved'
      and (req.start_date is null or r.work_date >= req.start_date)
      and (req.end_date is null or r.work_date <= req.end_date)
    group by 1
  ),
  reserved as (
    select week_start, sum(hours) as hours from public.reserve_uses where user_id = p_user group by 1
  ),
  weeks as (
    select coalesce(a.hours, 0) + coalesce(u.hours, 0) as worked
    from approved a full join reserved u on u.week_start = a.week_start
  ),
  totals as (
    select
      case when (select weekly from req) <= 0 then 0
           else coalesce(sum(greatest(0, worked - (select weekly from req))), 0) end as earned,
      (select coalesce(sum(hours), 0) from public.reserve_uses where user_id = p_user) as used
    from weeks
  )
  select round(earned, 2), round(used, 2), greatest(0, round(earned - used, 2)) from totals
$$;

-- My own balance (what the Hours Log page calls); admins read anyone's
create or replace function public.my_reserve(p_user uuid default null)
returns table (earned numeric, used numeric, balance numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_user is not null and p_user <> auth.uid() and not public.is_admin() then
    raise exception 'Only admins can see someone else''s reserve';
  end if;
  return query select * from public.reserve_summary(coalesce(p_user, auth.uid()));
end $$;

-- "Use Xh for this week": tops the week up from the reserve. No approval (the hours were approved already).
create or replace function public.apply_reserve(p_week_start date)
returns public.reserve_uses language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  req public.intern_requirements;
  v_weekly numeric; v_balance numeric; v_approved numeric; v_reserved numeric; v_fill numeric;
  r public.reserve_uses;
begin
  if not public.logs_hours(public.my_role()) then raise exception 'Only interns and NorthStar log hours'; end if;
  if p_week_start is null or extract(isodow from p_week_start) <> 1 then raise exception 'Pick a valid week'; end if;

  select * into req from public.intern_requirements where user_id = v_uid;
  v_weekly := coalesce(req.weekly_hours, 16);
  if (req.start_date is not null and p_week_start + 6 < req.start_date)
     or (req.end_date is not null and p_week_start > req.end_date) then
    raise exception 'Reserved hours can only fill weeks of your internship';
  end if;

  -- One reserve change at a time per person (two quick clicks can't spend the same hours twice)
  perform pg_advisory_xact_lock(hashtext('reserve:' || v_uid::text));

  select s.balance into v_balance from public.reserve_summary(v_uid) s;
  select coalesce(sum(hours), 0) into v_approved from public.requests
   where user_id = v_uid and type = 'hours' and status = 'approved'
     and work_date between p_week_start and p_week_start + 6;
  select coalesce(sum(hours), 0) into v_reserved from public.reserve_uses
   where user_id = v_uid and week_start = p_week_start;

  if v_balance <= 0 then raise exception 'You have no reserved hours to use'; end if;
  v_fill := round(greatest(0, least(v_balance, v_weekly - v_approved - v_reserved)), 2);
  if v_fill <= 0 then raise exception 'This week already meets the weekly requirement'; end if;

  insert into public.reserve_uses (user_id, week_start, hours) values (v_uid, p_week_start, v_fill)
  returning * into r;
  return r;
end $$;
```

### 7.3 Tickets, priority tasks, chats, availability, quick links

```sql
-- 14_rpc_work.sql

-- Interns: take an unassigned open ticket; the rest of the intern team hears who has it
create or replace function public.claim_ticket(p_id uuid)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets;
begin
  if not public.is_intern(public.my_role()) then raise exception 'Only interns can claim tickets'; end if;
  update public.tickets set assignee_id = auth.uid(), assigned_by = null, assigned_at = now()
   where id = p_id and status = 'open' and assignee_id is null
  returning * into t;
  if not found then raise exception 'Ticket not found, already taken or resolved'; end if;
  perform public.notify_users(
    array(select id from public.profiles where role in ('intern', 'intern_leader') and id <> auth.uid()),
    'ticketClaimed', 'Ticket claimed', t.title, 'Open', '/tickets');
  return t;
end $$;

-- Admins and Intern Leaders: give an open ticket to an intern (or move it)
create or replace function public.assign_ticket(p_id uuid, p_assignee uuid)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets;
begin
  if not public.can_assign_tickets() then raise exception 'Only admins and Intern Leaders can assign tickets'; end if;
  if not exists (select 1 from public.profiles where id = p_assignee and role in ('intern', 'intern_leader')) then
    raise exception 'Tickets can only be assigned to interns';
  end if;
  update public.tickets set assignee_id = p_assignee, assigned_by = auth.uid(), assigned_at = now()
   where id = p_id and status = 'open'
  returning * into t;
  if not found then raise exception 'Ticket not found or already resolved'; end if;
  perform public.notify_users(array[p_assignee], 'ticketAssigned', 'Ticket assigned to you', t.title, 'Open', '/tickets');
  return t;
end $$;

-- The assignee, an admin or an Intern Leader hands the ticket back so anyone can claim it
create or replace function public.unclaim_ticket(p_id uuid)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets; v_prev uuid;
begin
  select assignee_id into v_prev from public.tickets where id = p_id and status = 'open';
  if v_prev is null then raise exception 'No one is working on this ticket'; end if;
  if v_prev <> auth.uid() and not public.can_assign_tickets() then
    raise exception 'Only the assignee, an admin or an Intern Leader can unclaim this ticket';
  end if;
  update public.tickets set assignee_id = null, assigned_by = null, assigned_at = null
   where id = p_id returning * into t;
  perform public.notify_users(
    array(select id from public.profiles where role in ('intern', 'intern_leader') and id <> auth.uid()),
    'ticketUnclaimed', 'Ticket open again', t.title, 'Open', '/tickets');
  return t;
end $$;

-- The assignee closes it with a note on what's new after the fix
create or replace function public.resolve_ticket(p_id uuid, p_note text)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets;
begin
  if not public.is_intern(public.my_role()) then raise exception 'Only interns can resolve tickets'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Describe what''s new after the fix'; end if;
  update public.tickets
     set status = 'resolved', resolved_at = now(), resolved_by = auth.uid(), resolution_note = trim(p_note)
   where id = p_id and status = 'open' and assignee_id = auth.uid()
  returning * into t;
  if not found then raise exception 'Claim this ticket before resolving it'; end if;
  perform public.notify_users(array[t.author_id, t.assigned_by], 'ticketResolved', 'Ticket resolved', t.title, 'Open', '/tickets');
  return t;
end $$;

-- A user closes their own priority task when the admin allowed it
create or replace function public.close_my_priority_task(p_id uuid)
returns public.priority_tasks language plpgsql security definer set search_path = '' as $$
declare t public.priority_tasks;
begin
  update public.priority_tasks
     set status = 'closed', closed_at = now(), closed_by = auth.uid(), updated_at = now()
   where id = p_id and user_id = auth.uid() and status = 'in_progress' and user_can_close
  returning * into t;
  if not found then raise exception 'Task not found, already closed, or only an admin can close it'; end if;
  return t;
end $$;

-- "Message" on Organization/Team, search or a friend: finds or starts the 1:1 chat
create or replace function public.open_direct_conversation(p_other uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); cid uuid;
begin
  if not public.is_active() then raise exception 'Your account is not activated yet'; end if;
  if p_other = v_me then raise exception 'You can''t message yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_other and role is not null) then
    raise exception 'That person wasn''t found';
  end if;
  perform pg_advisory_xact_lock(hashtext('dm:' || least(v_me, p_other)::text || greatest(v_me, p_other)::text));

  select m1.conversation_id into cid
  from public.conversation_members m1
  join public.conversation_members m2 on m2.conversation_id = m1.conversation_id
  join public.conversations c on c.id = m1.conversation_id
  where c.kind = 'direct' and m1.user_id = v_me and m2.user_id = p_other
  limit 1;

  if cid is null then
    insert into public.conversations (kind) values ('direct') returning id into cid;
    insert into public.conversation_members (conversation_id, user_id) values (cid, v_me), (cid, p_other);
  end if;
  return cid;
end $$;

-- My Availability "Save": replaces the whole weekly schedule in one go
-- p_ranges: [{ "weekday": 1, "start": "09:00", "end": "17:00" }, …]
create or replace function public.save_weekly_availability(p_ranges jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if jsonb_typeof(p_ranges) <> 'array' then raise exception 'Send the week as a list'; end if;
  if exists (select 1 from jsonb_array_elements(p_ranges) e group by (e ->> 'weekday') having count(*) > 3) then
    raise exception 'Up to 3 blocks of time per day';
  end if;
  delete from public.availability_ranges where user_id = auth.uid();
  insert into public.availability_ranges (user_id, weekday, start_time, end_time)
  select auth.uid(), (e ->> 'weekday')::smallint, (e ->> 'start')::time, (e ->> 'end')::time
  from jsonb_array_elements(p_ranges) e;
end $$;

-- Update quick links "Confirm": replaces the list in the order given. RLS still applies (security invoker).
-- p_links: [{ "label": "GitHub", "url": "https://github.com" }, …]
create or replace function public.replace_quick_links(p_links jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.quick_links where user_id = auth.uid();
  insert into public.quick_links (user_id, label, url, position)
  select auth.uid(), trim(e ->> 'label'), e ->> 'url', (ord - 1)::int
  from jsonb_array_elements(p_links) with ordinality as x(e, ord);
end $$;

-- Same for Quick Docs. p_docs: [{ "title": "...", "url": "...", "type": "PDF" }, …]
create or replace function public.replace_quick_docs(p_docs jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.quick_docs where user_id = auth.uid();
  insert into public.quick_docs (user_id, title, url, doc_type, position)
  select auth.uid(), trim(e ->> 'title'), e ->> 'url', coalesce(e ->> 'type', 'Doc'), (ord - 1)::int
  from jsonb_array_elements(p_docs) with ordinality as x(e, ord);
end $$;
```

### 7.4 Functions to write in the same style

These follow the mock APIs one to one; the rules are listed so whoever writes them doesn't have to
reverse-engineer the mocks.

> **Status (2026-12-11):** all of these are now written in `app/src/lib/*Api.ts` against the real
> client. The server-side pieces they need (form assign/submit, events, meetings, announcements,
> ticket notices, the hours digest trigger, extra Realtime tables) are in the migration
> `supabase/migrations/20261211225030_app_backend_rpcs.sql`, and account creation is the Edge
> Function `supabase/functions/admin-create-user`. Push the migration and deploy the function
> before you use the app against the project.

| Function                                                                             | Replaces                            | Rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `submit_form(p_assignment uuid, p_values jsonb, p_accepted jsonb, p_signature text)` | `formsApi.submitForm`               | Caller is the assignment's user, not an admin. No pending or approved submission for it already (a rejected one can be resent). Required fields filled, required statements accepted, signature has at least two words. **Build the snapshot on the server** from `form_assignments.template` + `variable_values` (fill `{{name}}` and `{{key}}`), never from text the browser sends. Insert a `requests` row (`type = 'form'`), notify admins (`formSubmitted`). Easiest as an Edge Function that reuses `fillPlaceholders` from `features/forms/utils.ts`. |
| `assign_form(p_template uuid, p_user_ids uuid[], p_values jsonb)`                    | `formsApi.assignForm`               | Admin only. Required variables filled. Per user: copy the template into `form_assignments`, add a `priority_tasks` row (`link_kind = 'internal'`, `/forms/<id>`, `form_assignment_id`), notify (`formAssigned`).                                                                                                                                                                                                                                                                                                                                             |
| `create_portal_event` / `end_portal_event`                                           | `eventsApi`                         | Admin only. Creating notifies every other activated user (`event`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `create_meeting(...)` / `cancel_meeting(p_id)`                                       | `scheduleApi`                       | Wraps the meeting + invitees insert in one transaction and notifies the invited (`meeting` / `eventCancelled`). RLS already allows the plain inserts if you prefer to do them from the client.                                                                                                                                                                                                                                                                                                                                                               |
| `post_announcement(p_title, p_body, p_tag, p_recipient_ids uuid[])`                  | `announcementsApi.postAnnouncement` | Allowed posters only. If every activated user is chosen, store `for_everyone = true` instead of recipients. Fill `audience_label`.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `respond_to_invitation(p_id, p_accept)`                                              | `friendsApi.respondToInvitation`    | Plain RLS update works; an RPC lets accepting also open the DM in one call.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `mark_conversation_read(p_id)`                                                       | DM unread counts                    | Upsert `conversation_settings.last_read_at = now()` for the caller.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

---

## 8. Step 6: triggers

```sql
-- 15_triggers.sql

-- New auth user → profile, details, default quick links, hours targets.
-- Role, title and department come from app_metadata, which only the admin Edge Function
-- (service role) can set. Users can't write app_metadata, so they can't make themselves admins.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_role public.user_role := nullif(new.raw_app_meta_data ->> 'role', '')::public.user_role;
begin
  insert into public.profiles (id, email, role, title_id, department, must_change_password)
  values (
    new.id, new.email, v_role,
    nullif(new.raw_app_meta_data ->> 'title_id', '')::uuid,
    coalesce(new.raw_app_meta_data ->> 'department', ''),
    v_role is distinct from 'admin'
  );
  insert into public.profile_details (id) values (new.id);
  insert into public.quick_links (user_id, label, url, position) values
    (new.id, 'Lalaforever', 'https://lalaforever.org/home', 0),
    (new.id, 'Google Chats', 'https://chat.google.com/', 1);
  if public.logs_hours(v_role) then
    insert into public.intern_requirements (user_id) values (new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Choosing a new password ends the first-login requirement
create or replace function public.handle_password_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update public.profiles set must_change_password = false where id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_password_changed
  after update of encrypted_password on auth.users
  for each row execute function public.handle_password_change();

-- Email changes in Auth are copied to the directory
create or replace function public.handle_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

create trigger on_auth_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function public.handle_email_change();

-- Each title gets its group chat
create or replace function public.handle_new_title()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.conversations (kind, title_id) values ('title_group', new.id);
  return new;
end $$;

create trigger on_title_created
  after insert on public.titles
  for each row execute function public.handle_new_title();

-- Bank account numbers: when a row stops pointing at a Vault secret (number replaced, switched to
-- Zelle, request reviewed, row deleted), delete that secret so no stray copy stays in Vault.
-- tg_argv[0] is the column that holds the secret id.
create or replace function public.drop_replaced_secret()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  old_id uuid := (to_jsonb(old) ->> tg_argv[0])::uuid;
  new_id uuid := case when tg_op = 'UPDATE' then (to_jsonb(new) ->> tg_argv[0])::uuid end;
begin
  if old_id is not null and old_id is distinct from new_id then
    delete from vault.secrets where id = old_id;
  end if;
  return null;
end $$;

create trigger drop_replaced_account_secret
  after update of account_secret_id or delete on public.payment_details
  for each row execute function public.drop_replaced_secret('account_secret_id');

create trigger drop_pending_account_secret
  after update of new_account_secret_id or delete on public.requests
  for each row execute function public.drop_replaced_secret('new_account_secret_id');

-- The owner gets a notice whenever their payment details change, whoever changed them: a swapped
-- account number is a common fraud. (Email needs an Edge Function, see decision 7 in section 17.)
create or replace function public.announce_payment_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user uuid := coalesce(new.user_id, old.user_id);
begin
  -- Deleting the whole account removes the profile first: nobody left to tell
  if not exists (select 1 from public.profiles where id = v_user) then return null; end if;
  perform public.notify_users(
    array[v_user], 'paymentChanged', 'Payment details changed',
    'Your payment details were updated. If you didn''t make this change, tell an admin right away.',
    'Review payment', '/profile?section=payment'
  );
  return null;
end $$;

create trigger on_payment_details_added_or_removed
  after insert or delete on public.payment_details
  for each row execute function public.announce_payment_change();

create trigger on_payment_details_changed
  after update on public.payment_details
  for each row
  when ((old.method, old.zelle_tag, old.zelle_phone, old.bank_name, old.account_holder,
         old.routing_number, old.account_secret_id, old.account_type)
        is distinct from
        (new.method, new.zelle_tag, new.zelle_phone, new.bank_name, new.account_holder,
         new.routing_number, new.account_secret_id, new.account_type))
  execute function public.announce_payment_change();

-- updated_at
create trigger set_updated_at before update on public.profiles            for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profile_details     for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.payment_details     for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.form_templates      for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.intern_requirements for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.priority_tasks      for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.portal_events       for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.quick_docs          for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.notification_settings for each row execute function public.set_updated_at();
```

> If an admin resets someone's password from the dashboard or the admin API, the password trigger
> clears `must_change_password`. The admin Edge Function should set it back to `true` after a reset
> so the person still has to choose their own.

---

## 9. Step 7: function and table privileges

Supabase grants `anon` and `authenticated` broad table privileges and lets everyone execute new
functions by default. RLS protects rows; these grants close the remaining gaps.

```sql
-- 16_privileges.sql

-- The portal has no public pages: signed-out visitors get nothing
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;

-- Internal functions: only other functions and triggers call them
revoke execute on function public.notify_users(uuid[], text, text, text, text, text) from authenticated;
revoke execute on function public.admin_ids()                                         from authenticated;
revoke execute on function public.apply_profile(uuid, jsonb)                          from authenticated;
revoke execute on function public.profile_json(uuid)                                  from authenticated;
revoke execute on function public.reserve_summary(uuid)                               from authenticated;
revoke execute on function public.handle_new_user()                                   from authenticated;
revoke execute on function public.handle_password_change()                            from authenticated;
revoke execute on function public.handle_email_change()                               from authenticated;
revoke execute on function public.handle_new_title()                                  from authenticated;
revoke execute on function public.clean_account_number(text)                          from authenticated;
revoke execute on function public.masked_payment(jsonb, text)                         from authenticated;
revoke execute on function public.drop_replaced_secret()                              from authenticated;
revoke execute on function public.announce_payment_change()                           from authenticated;

-- Helpers used by policies, and the RPCs the app calls
grant execute on function
  public.my_role(), public.my_title_id(), public.is_active(), public.is_admin(),
  public.is_intern(public.user_role), public.logs_hours(public.user_role),
  public.can_assign_tickets(), public.can_post_announcements(), public.can_schedule_meetings(),
  public.can_access_conversation(uuid), public.can_access_conversation_folder(text),
  public.is_announcement_author(bigint), public.is_meeting_author(uuid),
  public.is_message_sender(uuid), public.message_conversation(uuid),
  public.complete_onboarding(text, text, text), public.save_my_profile(jsonb), public.reveal_account_number(uuid),
  public.admin_update_account(uuid, public.user_role, uuid, text, boolean, boolean),
  public.log_hours(date, text, text, numeric), public.review_request(uuid, public.request_status, text),
  public.my_reserve(uuid), public.apply_reserve(date),
  public.claim_ticket(uuid), public.assign_ticket(uuid, uuid), public.unclaim_ticket(uuid),
  public.resolve_ticket(uuid, text), public.close_my_priority_task(uuid),
  public.open_direct_conversation(uuid), public.save_weekly_availability(jsonb),
  public.replace_quick_links(jsonb), public.replace_quick_docs(jsonb)
to authenticated;

-- Column-level limits on top of RLS
revoke insert, update, delete on public.profiles from authenticated;
grant  update (avatar_path, tour_completed_at) on public.profiles to authenticated;

revoke insert, update, delete on public.profile_details, public.payment_details, public.requests,
                               public.reserve_uses, public.conversations, public.conversation_members
  from authenticated;

-- The reveal log can't be written, edited or wiped from the browser, admins included
revoke insert, update, delete, truncate on public.payment_access_log from authenticated;

-- Vault stays server-side: only security definer functions (owned by postgres) read or write it
revoke all on schema vault from anon, authenticated;

revoke update on public.notifications from authenticated;
grant  update (dismissed_at) on public.notifications to authenticated;

revoke update on public.messages from authenticated;
grant  update (body, edited_at, deleted_at) on public.messages to authenticated;

revoke update on public.friend_invitations from authenticated;
grant  update (status, responded_at) on public.friend_invitations to authenticated;

revoke update, delete on public.tickets from authenticated;   -- status changes via ticket RPCs

revoke update on public.todos from authenticated;
grant  update (text, done, priority, done_at) on public.todos to authenticated;
```

Run this step again (or the matching part of it) whenever you add a table or function later.

---

## 10. Step 8: Storage (photos, chat files)

Store files in buckets and keep only the object **path** in the database. Both buckets are private;
the app shows files with `createSignedUrl` (or `download`).

```sql
-- 17_storage.sql

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', false, 1048576,               -- 1 MB; the app uploads a 256 px JPEG
   array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('dm-attachments', 'dm-attachments', false, 10485760, -- 10 MB (photos); files are capped at 5 MB in the app
   null);

-- avatars/<user id>/<file>: everyone signed in can see photos; you manage only your own folder
create policy "avatars: activated users read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (select public.is_active()));
create policy "avatars: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- dm-attachments/<conversation id>/<message id>/<file>: only people in that chat
create policy "dm files: chat members read" on storage.objects for select to authenticated
  using (bucket_id = 'dm-attachments' and public.can_access_conversation_folder((storage.foldername(name))[1]));
create policy "dm files: chat members upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'dm-attachments' and public.can_access_conversation_folder((storage.foldername(name))[1]));
create policy "dm files: uploader deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'dm-attachments' and owner_id = (select auth.uid())::text);
```

Upload flow for a message: insert the `messages` row → upload each file to
`<conversation id>/<message id>/<file name>` → insert `message_attachments` rows with that path.

Award-form PDFs are generated in the browser (`features/forms/pdf.ts`) and are not stored.

---

## 11. Step 9: Auth settings and creating accounts

In **Authentication → Providers / Settings**:

- **Email** provider on; **turn off "Allow new users to sign up"**: only admins create accounts (as in the app).
- Set **Site URL** and **Redirect URLs** to the Vercel domain (and `http://localhost:5173` for development).
- Minimum password length 8; the app also requires a letter and a number (`weakPasswordError`).
- Edit the email templates (invite, reset password) with the portal's name.
- Set up custom SMTP, CAPTCHA and two-factor for admins: see [15.11](#1511-security-settings-to-turn-on).

How the app signs people in, handles the first login, resets passwords and switches accounts off is
in [section 15](#15-authentication-in-the-app).

### Admin "Create user" → Edge Function

Creating users needs the secret key, so it can't happen in the browser. Create
`supabase/functions/admin-create-user/index.ts`:

```ts
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*", // tighten to the portal's domain in production
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  // 1. Who is calling? Use their own token, so RLS and is_admin() see them.
  const asCaller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: isAdmin } = await asCaller.rpc("is_admin");
  if (!isAdmin) return reply({ data: null, error: { message: "Only admins can create accounts", status: 403 } }, 403);

  // 2. Same checks as accountError() in app/src/lib/supabase.ts
  const { email, password, role, titleId, department } = await req.json();
  if (role !== "admin" && !titleId) return reply({ data: null, error: { message: "Choose a title", status: 400 } }, 400);

  // 3. Create with the secret key. app_metadata can't be edited by users.
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password, // temporary; the person must change it on first login
    email_confirm: true,
    app_metadata: { role, title_id: role === "admin" ? null : titleId, department: department ?? "" },
  });
  if (error) return reply({ data: null, error: { message: error.message, status: 400 } }, 400);
  return reply({ data: { user: data.user }, error: null });
});
```

Deploy with `npx supabase functions deploy admin-create-user`. The app calls it with
`supabase.functions.invoke("admin-create-user", { body })`. Alternatively use
`admin.auth.admin.inviteUserByEmail` so people set their own password from an email link.

---

## 12. Step 10: Realtime

The mock's `subscribe(key)` (cross-tab `storage` events) becomes Realtime subscriptions.
Realtime respects RLS, so people only receive rows they're allowed to read.

```sql
-- 18_realtime.sql
alter publication supabase_realtime add table
  public.profiles,            -- your own account updates live (section 15.2)
  public.messages, public.message_reactions, public.notifications,
  public.announcements, public.tickets, public.requests, public.priority_tasks;
```

```ts
supabase
  .channel("my-notices")
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, reload)
  .subscribe();
```

---

## 13. Step 11: seed data and the first admin

Run in the SQL Editor (it runs as `postgres`, so RLS doesn't block it):

```sql
-- 19_seed.sql
insert into public.titles (name) values ('Intern-2027'), ('NorthStar-2026');   -- each gets its group chat
```

First admin (there's no admin yet to use the Edge Function):

1. **Authentication → Users → Add user**: email + password, "Auto confirm" on.
2. Then:

```sql
update public.profiles
   set role = 'admin', title_id = null, must_change_password = false
 where email = 'admin@your-domain.org';
```

From then on that admin creates everyone else from the Users page. Don't create the mock demo
accounts (`features/login/mockData.ts`) in production; keep them for a local or demo project only.

---

## 14. Step 12: connect the app

1. `cd app && npm install @supabase/supabase-js`
2. `app/.env.local` (and the same variables in Vercel → Project → Environment Variables):

   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>
   ```

3. Generate types and keep them in `lib/`:
   `npx supabase gen types typescript --project-id <project-ref> > src/lib/database.types.ts`
4. Replace the mock in `src/lib/supabase.ts` with the real client:

   ```ts
   import { createClient } from "@supabase/supabase-js";
   import type { Database } from "./database.types";

   export const supabase = createClient<Database>(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
   ```

5. Swap each `lib/*Api.ts` one at a time. Keep each function's name and its `{ data, error }`
   return shape so the hooks and components don't change. Map rows (snake_case) to the existing
   feature types (camelCase) inside `lib/`. Examples:

   | Mock call                                                                            | Real call                                                                                                                                                               |
   | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `hoursApi.logHours(log)`                                                             | `supabase.rpc("log_hours", { p_date, p_project, p_description, p_hours })`                                                                                              |
   | `hoursApi.applyReserve(week)`                                                        | `supabase.rpc("apply_reserve", { p_week_start: week })`                                                                                                                 |
   | `requestsApi.reviewRequest(id, d, note)`                                             | `supabase.rpc("review_request", { p_id: id, p_decision: d, p_note: note })`                                                                                             |
   | `ticketsApi.listTickets()`                                                           | `supabase.from("tickets").select("*, author:profiles!author_id(full_name, email), assignee:profiles!assignee_id(full_name)").order("created_at", { ascending: false })` |
   | `titlesApi.getMemberProfile(id)`                                                     | `profiles` + `profile_details` + (admins) `payment_details` selects; RLS returns nothing the caller may not see                                                         |
   | `paymentsApi.revealAccountNumber(id)`                                                | `supabase.rpc("reveal_account_number", { p_user: id })` (admins; logged)                                                                                                |
   | `supabase.auth.updateUser({ profile })` / `requestsApi.submitProfileUpdate(profile)` | `supabase.rpc("save_my_profile", { p: profile })`. Send `payment.accountNumber` only when the person typed a new one; never put it in local state after saving          |
   | `supabase.auth.updateUser({ avatarUrl })`                                            | upload to `avatars/<uid>/photo.jpg`, then `from("profiles").update({ avatar_path }).eq("id", uid)`                                                                      |
   | `subscribe(KEY, load)`                                                               | a Realtime channel (Step 10)                                                                                                                                            |

6. Delete `mockStore.ts` keys and seed data from a feature once its API is fully on Supabase.
7. Add `.env.local` to `.gitignore` if it isn't already; never commit keys.

---

## 15. Authentication in the app

Step 9 set up Supabase Auth on the server. This section covers the app side: signing in, keeping the
session, the first login, passwords, signing out, and switching accounts off.

### 15.1 How the pieces fit

| Piece                               | Lives in                     | Holds                                                                                                        |
| ----------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Authentication** (who you are)    | Supabase Auth (`auth.users`) | Email, password hash, sessions. supabase-js keeps the session in `localStorage` and refreshes it on its own. |
| **Account and role**                | `public.profiles`            | Role, title, permissions, `must_change_password`, name, photo                                                |
| **Authorization** (what you may do) | RLS + functions (Steps 3–7)  | Every rule, checked against `auth.uid()` on every query                                                      |

The session token proves who someone is; it does **not** carry the role (unless you add the
optional hook in 15.9). So after sign-in the app reads the person's `profiles` row to build the same
`User` object it uses today, and the role check in `ProtectedRoute` stays a UI aid. The database
decides what the person can actually read and change.

### 15.2 The auth context (`AuthProvider`)

Keep `useAuth()` returning `{ user, loading }` with the app's existing `User` shape, so pages,
`ProtectedRoute` and `needsOnboarding` don't change. Add `reload()` for after the person's own
account changes (photo, first-login setup, an approved profile update).

Load the person's rows in one place in `lib/`:

```ts
// app/src/lib/authApi.ts
import type { User as AuthUser } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { User } from "./supabase.types";
import type { PaymentInfo } from "../features/profile/types";

/** Builds the app's User from the person's profiles / profile_details / payment_details rows */
export async function loadPortalUser(authUser: AuthUser): Promise<{ data: User | null; error: Error | null }> {
  const [profileRes, detailsRes, paymentRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", authUser.id).single(),
    supabase.from("profile_details").select("*").eq("id", authUser.id).maybeSingle(),
    supabase.from("payment_details").select("*").eq("user_id", authUser.id).maybeSingle(),
  ]);
  const p = profileRes.data;
  if (profileRes.error || !p) return { data: null, error: profileRes.error };

  const d = detailsRes.data;
  const pay = paymentRes.data;
  const payment: PaymentInfo | undefined = !pay
    ? undefined
    : pay.method === "zelle"
      ? { method: "zelle", zelleTag: pay.zelle_tag ?? "", zellePhone: pay.zelle_phone ?? "" }
      : {
          method: "bank",
          bankName: pay.bank_name ?? "",
          accountHolder: pay.account_holder ?? "",
          routingNumber: pay.routing_number ?? "",
          // Only the last 4 digits ever reach the browser here; admins reveal the rest (logged)
          accountLast4: pay.account_last4 ?? "",
          accountType: pay.account_type ?? "checking",
        };

  // Private bucket: a link that works for an hour (create a new one on reload)
  const avatarUrl = p.avatar_path ? (await supabase.storage.from("avatars").createSignedUrl(p.avatar_path, 3600)).data?.signedUrl : undefined;

  return {
    data: {
      id: p.id,
      email: p.email,
      role: p.role,
      titleId: p.title_id,
      department: p.department,
      canScheduleEvents: p.can_schedule_events,
      canPostAnnouncements: p.can_post_announcements,
      mustChangePassword: p.must_change_password,
      avatarUrl,
      // null until the first profile save, like the mock
      profile: p.profile_completed_at
        ? {
            name: p.full_name ?? "",
            preferredName: p.preferred_name,
            phone: d?.phone ?? "",
            skills: d?.skills ?? [],
            languages: d?.languages ?? [],
            education: d?.education ?? [],
            certificates: d?.certificates ?? [],
            jobs: d?.jobs ?? [],
            payment,
          }
        : null,
    },
    error: null,
  };
}
```

```tsx
// app/src/features/login/AuthProvider.tsx
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { loadPortalUser } from "../../lib/authApi";
import type { User } from "../../lib/supabase.types";
import { AuthContext } from "./useAuth";

/** The only place that listens to Supabase Auth; everything else reads `useAuth()` */
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (next: AuthUser | null) => {
    setAuthUser(next);
    if (!next) {
      setUser(null);
      setLoading(false);
      return;
    }
    const { data } = await loadPortalUser(next);
    setUser(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    // Fires INITIAL_SESSION straight away (restoring a saved session), then SIGNED_IN, SIGNED_OUT,
    // USER_UPDATED, TOKEN_REFRESHED, PASSWORD_RECOVERY while the app is open.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return; // same person, nothing to reload
      // Don't await other Supabase calls inside this callback (supabase-js can deadlock); run them right after
      setTimeout(() => load(session?.user ?? null), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  // An admin approving a profile update or changing the role shows up without a reload
  useEffect(() => {
    if (!authUser) return;
    const channel = supabase
      .channel(`my-profile-${authUser.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${authUser.id}` }, () => load(authUser))
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [authUser, load]);

  const reload = useCallback(() => load(authUser), [authUser, load]);

  return <AuthContext.Provider value={{ user, loading, reload }}>{children}</AuthContext.Provider>;
}
```

`useAuth.ts` gains `reload: () => Promise<void>` in `AuthState`. For the Realtime update above,
also add `public.profiles` to the publication in Step 10.

### 15.3 Sign in

`features/login/hooks.ts` already calls `supabase.auth.signInWithPassword`. Two changes:

1. **Error messages.** Supabase answers a wrong email _or_ password with the same error
   (`code: "invalid_credentials"`), which is good: it doesn't reveal which emails have accounts.
   Keep the app's single "Incorrect email or password." message. Also handle
   `over_request_rate_limit` ("Too many attempts. Wait a minute and try again.").
2. **Accounts not activated yet.** The mock refused them with a 403. With Supabase they _can_
   sign in, so check the role straight after and sign them out:

```ts
const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
if (error) {
  return error.code === "over_request_rate_limit"
    ? { field: "password", message: "Too many attempts. Wait a minute and try again." }
    : { field: "password", message: "Incorrect email or password." };
}
const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
if (!profile?.role) {
  await supabase.auth.signOut({ scope: "local" });
  return { field: "email", message: "This account hasn't been activated yet. Ask your program administrator to activate it." };
}
return NO_LOGIN_ERROR;
```

RLS already gives a not-activated account nothing but its own profile row, so this is about a clear
message, not about security.

The demo-account chips (`DemoAccounts.tsx`) must stay off in production
(`VITE_SHOW_DEMO_ACCOUNTS` unset), and those accounts should only exist in a development project.

### 15.4 Route guard

`ProtectedRoute` keeps working as is, because `useAuth()` returns the same `User` shape:
signed out → `/login`; first login → `/welcome`; admin without a profile → `/profile`; wrong role → `/`.
Treat it as navigation only: a person who skips it still gets nothing from the database that
RLS doesn't allow.

### 15.5 First login (`/welcome`)

Interns, Intern Leaders and NorthStar members start with a temporary password from the admin
(`must_change_password = true`). `useOnboarding` becomes three calls, in this order:

```ts
// 1. New password. Supabase checks length and character rules from the Auth settings.
if (user.mustChangePassword) {
  const { error } = await supabase.auth.updateUser({ password: draft.password });
  if (error) {
    // "same_password" (it's the temporary one) and "weak_password" belong under the password field
    return setErrors(["same_password", "weak_password"].includes(error.code ?? "") ? { password: error.message } : { form: error.message });
  }
  // The trigger from Step 6 has now cleared must_change_password
}

// 2. Basic info
const { error } = await supabase.rpc("complete_onboarding", {
  p_full_name: draft.name,
  p_preferred_name: draft.preferredName,
  p_phone: draft.phone,
});
if (error) return setErrors({ form: error.message });

// 3. Pick up the new state, then go to the dashboard
await reload();
navigate("/", { replace: true });
```

If step 2 fails after step 1 worked, the person is still sent to `/welcome` (no profile yet), but
their password is already changed. Hide the password fields when `user.mustChangePassword` is
false so they only fill in the rest.

### 15.6 Change password (Profile → Security)

`usePasswordChange` keeps calling `supabase.auth.updateUser({ password })`; map `same_password` and
`weak_password` to the password field as above.

Recommended: ask for the **current password** too, so someone at an unlocked computer can't
change it. Check it first by signing in again, then update:

```ts
const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: draft.currentPassword });
if (wrong) return setErrors({ currentPassword: "That isn't your current password" });
const { error } = await supabase.auth.updateUser({ password: draft.password });
```

Alternatively turn on **Authentication → Providers → Email → Secure password change**, which
makes Supabase ask for a one-time code by email (`supabase.auth.reauthenticate()`) when the
session is older than 24 hours.

### 15.7 Forgot password and setting a password from an email link

Two new public pages (outside `ProtectedRoute`, next to `/login`):

**`/forgot-password`**: one email field, and a "Forgot password?" link on the sign-in form.

```ts
await supabase.auth.resetPasswordForEmail(email.trim(), {
  redirectTo: `${window.location.origin}/reset-password`,
});
// Always show the same message, whether or not the email has an account:
// "If that email has an account, we've sent a link to reset the password."
```

**`/reset-password`**: the link in the email signs the person in for this one purpose; supabase-js
reads it from the URL on its own (`detectSessionInUrl`, on by default) and fires `PASSWORD_RECOVERY`.

```tsx
export default function ResetPasswordPage() {
  const { user, loading } = useAuth();
  // …new password + confirm, reusing profile/components/PasswordFields and passwordErrors()
  async function submit() {
    const { error } = await supabase.auth.updateUser({ password: draft.password });
    if (error) return setErrors({ password: error.message });
    toast("Password updated");
    navigate("/", { replace: true });
  }
  if (loading) return <SkeletonRows rows={2} label="Checking your link" />;
  if (!user)
    return (
      <p>
        This link has expired or was already used. <Link to="/forgot-password">Send a new one</Link>.
      </p>
    );
  // …render the form
}
```

Also:

- Add `https://<your-domain>/reset-password` (and the localhost one) to **Authentication → URL
  Configuration → Redirect URLs**, or Supabase won't send people there.
- Edit the **Reset password** email template (Authentication → Emails) to sound like the portal.
- If you create accounts with **invite emails** instead of temporary passwords
  (`inviteUserByEmail` in the Edge Function), point the invite's `redirectTo` at the same
  `/reset-password` page, titled "Choose your password". Then `must_change_password` can start as
  `false` for invited people.

### 15.8 Sign out

`supabase.auth.signOut()` (used in `UserMenuButton` and `/welcome`) works unchanged. By default it
signs the person out on **every** device; pass `{ scope: "local" }` to sign out only this browser.
`AuthProvider` receives `SIGNED_OUT` and clears the user. Also call `supabase.removeAllChannels()`
so Realtime subscriptions from the old session stop.

### 15.9 Optional: the role inside the session token

Every page today reads the role from `useAuth()` after `loadPortalUser`. If you want the role
without that query (for example in an Edge Function, or to show the right menu sooner), add a
**Custom Access Token Hook** that copies it into the token:

```sql
-- 20_auth_hook.sql
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb language plpgsql stable as $$
declare v_role public.user_role;
begin
  select role into v_role from public.profiles where id = (event ->> 'user_id')::uuid;
  return jsonb_set(event, '{claims,user_role}', coalesce(to_jsonb(v_role::text), 'null'::jsonb));
end $$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select on table public.profiles to supabase_auth_admin;
create policy "auth server reads roles" on public.profiles for select to supabase_auth_admin using (true);
```

Turn it on in **Authentication → Hooks → Customize Access Token**. Read it in the app from the
decoded access token (`user_role` claim).

Keep the RLS helpers reading `profiles`, **not** the token: a token stays valid for up to an hour
(the JWT expiry), so a role an admin just removed would otherwise keep working until it expires.

### 15.10 Deactivating and deleting accounts

**Deactivate** (someone leaves; keep their hours, forms and messages). Add a column and include it
in the activity checks, so the change takes effect on the very next query:

```sql
-- 21_deactivation.sql
alter table public.profiles add column deactivated_at timestamptz;

create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role is not null and deactivated_at is null
                   from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' and deactivated_at is null
                   from public.profiles where id = auth.uid()), false)
$$;
-- Same "and deactivated_at is null" in my_role(), can_assign_tickets(), can_post_announcements(), can_schedule_meetings()
```

Then, from an admin Edge Function (secret key), stop them signing in again:

```ts
await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" }); // about 100 years
await admin.from("profiles").update({ deactivated_at: new Date().toISOString() }).eq("id", userId);
// Reactivate: ban_duration: "none" and deactivated_at: null
```

The ban blocks new sign-ins and session refreshes. The `deactivated_at` check matters because
the person's current token keeps working until it expires.

**Delete** (for example a privacy request): `admin.auth.admin.deleteUser(userId)`. The `on delete
cascade` rules remove their profile and everything they own (messages, requests, hours,
availability, files' rows); records they only created for others keep existing with the author set
to null. Prefer deactivation for people who simply left, since deleting removes their logged hours
and submitted forms too.

### 15.11 Security settings to turn on

| Setting                                           | Where                                           | Why                                                                                                                     |
| ------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Custom SMTP (Resend, SendGrid, Postmark…)         | Authentication → Emails → SMTP Settings         | The built-in sender is for testing: very low limits and only to your team's addresses. Reset and invite emails need it. |
| Password rules: 8+ characters, letters and digits | Authentication → Providers → Email              | Matches `weakPasswordError` / `PASSWORD_HINT` in the app                                                                |
| Rate limits                                       | Authentication → Rate Limits                    | Caps sign-in attempts and emails per hour                                                                               |
| CAPTCHA (hCaptcha or Cloudflare Turnstile)        | Authentication → Attack Protection              | Stops scripted password guessing. Pass `options: { captchaToken }` to `signInWithPassword` and `resetPasswordForEmail`. |
| Two-factor sign-in (TOTP) for admins              | Authentication → Multi-Factor                   | Admins can read bank details. See below.                                                                                |
| Leaked-password check                             | Authentication → Attack Protection (paid plans) | Refuses passwords known from data breaches                                                                              |
| Session limits (time-box, inactivity timeout)     | Authentication → Sessions (paid plans)          | Signs people out of shared computers                                                                                    |
| JWT expiry: keep 3600 s or lower                  | Project Settings → JWT Keys                     | How long a removed permission can linger in a token                                                                     |

**Two-factor for admins.** Admins enrol an authenticator app once
(`supabase.auth.mfa.enroll({ factorType: "totp" })`, then `challenge` + `verify` with a 6-digit
code). After that, require the second factor in the database so a stolen admin password alone
isn't enough:

```sql
-- Admin powers only with a two-factor session (aal2)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' and deactivated_at is null
                   from public.profiles where id = auth.uid()), false)
     and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
$$;
```

Turn this on only after every admin has enrolled, and give the app a step that asks for the code
when `supabase.auth.mfa.getAuthenticatorAssuranceLevel()` reports `nextLevel: "aal2"`.

**Two-factor only for revealing account numbers.** A smaller first step than the whole `is_admin()`
change above: once the app has the MFA step, add this as a new migration
(`npx supabase migration new reveal_requires_mfa`). The app should then ask for the code when
"Reveal" returns error code `42501` with the two-factor message.

```sql
-- 22_reveal_requires_mfa.sql
create or replace function public.reveal_account_number(p_user uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_number text;
begin
  if not public.is_admin() then
    raise exception 'Only admins can see full account numbers' using errcode = '42501';
  end if;
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'Sign in with two-factor to see full account numbers' using errcode = '42501';
  end if;

  select s.decrypted_secret into v_number
    from public.payment_details pd
    join vault.decrypted_secrets s on s.id = pd.account_secret_id
   where pd.user_id = p_user and pd.method = 'bank';
  if v_number is null then raise exception 'No bank account on file' using errcode = 'P0002'; end if;

  insert into public.payment_access_log (viewer_id, user_id) values (auth.uid(), p_user);
  return v_number;
end $$;
```

### 15.12 Files to change in the app

| File                                                                    | Change                                                                                                                             |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `lib/supabase.ts`                                                       | Real client (Step 12) instead of the mock                                                                                          |
| `lib/authApi.ts` (new)                                                  | `loadPortalUser` (15.2)                                                                                                            |
| `lib/supabase.types.ts`                                                 | Keep `User`; drop the mock `Session` / `AuthChangeEvent` types once nothing uses them                                              |
| `features/login/AuthProvider.tsx`, `useAuth.ts`                         | 15.2, with `reload()`                                                                                                              |
| `features/login/hooks.ts`                                               | Error codes and the not-activated check (15.3)                                                                                     |
| `features/login/components/LoginForm.tsx`                               | "Forgot password?" link                                                                                                            |
| `features/profile/hooks.ts`                                             | `useOnboarding` (15.5), `usePasswordChange` (15.6), `useProfilePhoto` uploads to Storage, `useProfileForm` calls `save_my_profile` |
| `pages/Welcome.tsx`                                                     | Hide password fields once the password is changed                                                                                  |
| `pages/ForgotPassword.tsx`, `pages/ResetPassword.tsx` (new) + `App.tsx` | 15.7, as public routes                                                                                                             |
| `features/admin/hooks.ts`                                               | Create users through the Edge Function; account changes through `admin_update_account`; deactivate (15.10)                         |
| `components/UserMenuButton.tsx`                                         | Sign-out scope and `removeAllChannels()` (15.8)                                                                                    |
| `lib/paymentsApi.ts`                                                    | `revealAccountNumber` calls the `reveal_account_number` RPC                                                                        |
| `lib/paymentVault.ts`                                                   | Delete: Vault and the RPCs do its job                                                                                              |

---

## 16. Checking RLS works

Test each role before real people use it. In the SQL Editor, impersonate a user inside a
transaction that you roll back:

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '<intern user id>', 'role', 'authenticated')::text, true);

select count(*) from public.payment_details;          -- expect 1 (their own) or 0
select count(*) from public.payment_access_log;       -- expect 0 (admins only)
select count(*) from public.requests;                 -- only their own
select count(*) from public.profile_details;          -- themselves + their title team
select public.apply_reserve('2026-07-06');            -- works only for hours roles

-- Each line below should fail. An error ends the transaction, so run them one at a time
-- (begin; set local role …; set_config …; <line>; rollback;)
update public.profiles set role = 'admin' where id = '<intern user id>';   -- expect: permission denied
select public.reveal_account_number('<intern user id>');                   -- expect: Only admins can see full account numbers
select count(*) from vault.decrypted_secrets;                              -- expect: permission denied
rollback;
```

Checklist (one line per rule the mock enforced):

- [ ] Signed-out requests (`anon`) read nothing.
- [ ] A not-activated account (role null) sees only its own profile.
- [ ] An intern can't read another team's `profile_details`, anyone's `payment_details`, or others' `requests`.
- [ ] An admin can read every `payment_details` row.
- [ ] Nobody but admins changes roles, titles or permissions; no one can edit `requests` directly.
- [ ] A second pending profile update is refused.
- [ ] `apply_reserve` can't spend more than the balance, even when called twice at once.
- [ ] Only interns claim/resolve tickets; only admins and Intern Leaders assign; only the assignee resolves.
- [ ] Group chat messages are visible only to people with that title; DMs only to the two members.
- [ ] Exception notes (`availability_override_notes`) are invisible to teammates.
- [ ] Announcements and meetings reach exactly their audience.
- [ ] **Advisors → Security Advisor** in the dashboard reports no tables without RLS.
- [ ] Public sign-up is off: `supabase.auth.signUp()` from the browser is refused.
- [ ] A not-activated account is signed straight back out with the "not activated" message.
- [ ] First login: the temporary password can't be reused, and `/welcome` can't be skipped.
- [ ] Forgot password always shows the same message, and the reset link works once.
- [ ] A deactivated person loses access on their next request, not an hour later.
- [ ] (If turned on) an admin without a second factor can't read `payment_details`.

Bank account numbers (run as `postgres` in the SQL Editor after saving a test bank account):

```sql
-- No full account number anywhere in plain text: both expect 0
select count(*) from public.requests where (old_profile::text || new_profile::text) ~ 'accountNumber';
select count(*) from public.payment_details where method = 'bank' and account_secret_id is null;

-- Every Vault secret belongs to a payment row or a pending request: expect 0
select count(*) from vault.secrets s
 where not exists (select 1 from public.payment_details where account_secret_id = s.id)
   and not exists (select 1 from public.requests where new_account_secret_id = s.id);
```

- [ ] `payment_details` holds only `account_last4` and `account_secret_id`; `vault.secrets.secret` is ciphertext.
- [ ] An admin's "Reveal" returns the full number and adds one `payment_access_log` row; an intern's call is refused.
- [ ] Nobody can update or delete `payment_access_log` rows from the browser, admins included.
- [ ] Saving a bank account with the account number left blank keeps the number on file.
- [ ] A profile update with a new account number: the request shows only the last 4 digits; approving it
      moves the number onto the account; approving or rejecting it leaves no extra Vault secret behind.
- [ ] Changing, adding or removing payment details gives the owner a "Payment details changed" notice.

---

## 17. Decisions still open

These come from places where the prototype is looser than a real system. Decide them before launch:

1. **Team To-Do sharing.** The app shows "your team's shared to-dos" but assigns by free-text name.
   The schema uses real account ids and shows a to-do to its author and assignee. If the whole
   title team should see each other's to-dos, add a `title_id` and a team read policy.
2. **Quick Docs scope.** Stored per person here (the old add form said "Private to you"). If they
   should be shared by everyone or by a team, add a scope column and a matching read policy.
3. **Friends directory.** The mock directory includes coworkers without accounts; here only real
   accounts can be invited.
4. **Who may DM whom.** Anyone activated can start a DM (as in the app). Restrict in
   `open_direct_conversation` if DMs should need an accepted friend invitation.
5. **"Hours waiting" notice.** The mock keeps one rolling notice for admins; `log_hours` here adds
   one notice per log. Replace with a single upserted notice per admin if that gets noisy.
6. **Payment security follow-ups.** Account numbers are encrypted in Vault, masked everywhere and
   every reveal is logged (see the note under 4.1). Still to decide: when to require two-factor
   for "Reveal" (15.11), how long to keep `payment_access_log`, and who reviews it. Check with
   whoever handles legal or compliance whether Nacha's account-number rules or state breach laws
   ask for more.
7. **Email notifications.** `notification_settings` stores the choices; sending email or browser
   push needs an Edge Function (or a database webhook) and an email provider.
8. **Data retention.** How long to keep resolved tickets, dismissed notices, chat files and
   reviewed requests, and who can delete an account (cascade rules above delete a person's data
   with their auth user).
