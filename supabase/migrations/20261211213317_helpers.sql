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
