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
