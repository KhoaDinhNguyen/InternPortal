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
