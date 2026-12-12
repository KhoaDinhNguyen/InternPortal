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
