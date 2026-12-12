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
