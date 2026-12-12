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
