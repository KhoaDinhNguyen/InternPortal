-- One email, one account: a@gmail.com can be an intern OR a NorthStar member OR an admin, never two
-- of them. Each account has exactly one profile with one role, and Auth already refuses a second
-- user with the same email. profiles.email was only unique as typed, though, so "A@Gmail.com" and
-- "a@gmail.com" could both get in through anything that writes profiles without going through Auth.
-- This makes the rule case- and space-insensitive in the database itself.

-- 1. Store emails the way Auth does (trimmed, lower case). Fails here, before the index, if two
--    accounts already differ only by case: merge or delete one of them first.
update public.profiles
set email = lower(trim(email))
where email is distinct from lower(trim(email));

-- 2. The rule itself
create unique index if not exists profiles_email_lower_key
  on public.profiles (lower(trim(email)));

comment on index public.profiles_email_lower_key is
  'One account per email, ignoring case and spaces (an email can hold only one role)';

-- 3. New accounts and email changes copied from Auth are stored the same way.
--    (create or replace keeps the revokes from the privileges migration.)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_role public.user_role := nullif(new.raw_app_meta_data ->> 'role', '')::public.user_role;
begin
  insert into public.profiles (id, email, role, title_id, department, must_change_password)
  values (
    new.id, lower(trim(new.email)), v_role,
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

create or replace function public.handle_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(trim(new.email)) where id = new.id;
  return new;
end;
$$;
