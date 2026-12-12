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
