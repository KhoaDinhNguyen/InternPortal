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
