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
