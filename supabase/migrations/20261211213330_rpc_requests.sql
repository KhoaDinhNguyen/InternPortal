-- 13_rpc_requests.sql

-- Hours Log "Log hours": pending until an admin approves; only days inside the internship
create or replace function public.log_hours(p_date date, p_project text, p_description text, p_hours numeric)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare
  me  public.profiles;
  req public.intern_requirements;
  r   public.requests;
begin
  select * into me from public.profiles where id = auth.uid();
  if not public.logs_hours(me.role) then raise exception 'Only interns and NorthStar log hours'; end if;
  if coalesce(trim(p_description), '') = '' then raise exception 'Describe what you worked on'; end if;
  if coalesce(trim(p_project), '') = '' then raise exception 'Pick a project'; end if;
  if p_hours is null or p_hours <= 0 or p_hours > 24 then raise exception 'Hours must be more than 0 and at most 24'; end if;

  select * into req from public.intern_requirements where user_id = me.id;
  if (req.start_date is not null and p_date < req.start_date) or (req.end_date is not null and p_date > req.end_date) then
    raise exception 'You can only log days inside your internship';
  end if;

  insert into public.requests (type, user_id, work_date, project, description, hours)
  values ('hours', me.id, p_date, trim(p_project), trim(p_description), p_hours)
  returning * into r;

  perform public.notify_users(public.admin_ids(), 'hoursPending', 'Hours to approve',
                              coalesce(me.full_name, me.email) || ' logged ' || p_hours || 'h.', 'Review', '/history');
  return r;
end $$;

-- Request History: admins approve or reject any pending request
create or replace function public.review_request(p_id uuid, p_decision public.request_status, p_note text default null)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare
  r         public.requests;
  v_profile jsonb;
  v_number  text;
begin
  if not public.is_admin() then raise exception 'Only admins can review requests'; end if;
  if p_decision = 'pending' then raise exception 'Choose approve or reject'; end if;

  update public.requests
     set status = p_decision, reviewed_at = now(), reviewed_by = auth.uid(), admin_note = nullif(trim(p_note), '')
   where id = p_id and status = 'pending'
  returning * into r;
  if not found then raise exception 'Request not found or already reviewed'; end if;

  if r.type = 'profile' and p_decision = 'approved' then
    v_profile := r.new_profile;
    -- A new bank account number waited in Vault: hand it to apply_profile, which stores its own copy
    if r.new_account_secret_id is not null then
      select decrypted_secret into v_number from vault.decrypted_secrets where id = r.new_account_secret_id;
      v_profile := jsonb_set(v_profile, '{payment,accountNumber}', to_jsonb(v_number));
    end if;
    perform public.apply_profile(r.user_id, v_profile);
  end if;
  -- Approved or rejected, the waiting copy is no longer needed (the trigger drops it from Vault)
  if r.new_account_secret_id is not null then
    update public.requests set new_account_secret_id = null where id = r.id returning * into r;
  end if;
  if r.type = 'form' and p_decision = 'approved' then
    update public.priority_tasks set status = 'closed', closed_at = now(), closed_by = auth.uid(), updated_at = now()
     where form_assignment_id = r.assignment_id and status = 'in_progress';
  end if;

  perform public.notify_users(
    array[r.user_id], p_decision::text,
    case r.type when 'profile' then 'Profile update ' when 'hours' then 'Hours ' else 'Award form ' end || p_decision::text,
    coalesce(nullif(trim(p_note), ''), ''),
    case when r.type = 'form' and p_decision = 'rejected' then 'Recomplete' end,
    case when r.type = 'form' and p_decision = 'rejected' then '/forms/' || r.assignment_id end
  );
  return r;
end $$;

-- Reserve: hours approved over the weekly target, minus what's been used.
-- A week's reserved hours count as worked, so if a filled week later gets more hours approved,
-- the reserved hours it no longer needs go back into the reserve (same maths as hoursLog/utils.ts).
create or replace function public.reserve_summary(p_user uuid)
returns table (earned numeric, used numeric, balance numeric)
language sql stable security definer set search_path = '' as $$
  with req as (
    select coalesce((select weekly_hours from public.intern_requirements where user_id = p_user), 16) as weekly,
           (select start_date from public.intern_requirements where user_id = p_user) as start_date,
           (select end_date from public.intern_requirements where user_id = p_user) as end_date
  ),
  approved as (
    select date_trunc('week', r.work_date)::date as week_start, sum(r.hours) as hours
    from public.requests r, req
    where r.user_id = p_user and r.type = 'hours' and r.status = 'approved'
      and (req.start_date is null or r.work_date >= req.start_date)
      and (req.end_date is null or r.work_date <= req.end_date)
    group by 1
  ),
  reserved as (
    select week_start, sum(hours) as hours from public.reserve_uses where user_id = p_user group by 1
  ),
  weeks as (
    select coalesce(a.hours, 0) + coalesce(u.hours, 0) as worked
    from approved a full join reserved u on u.week_start = a.week_start
  ),
  totals as (
    select
      case when (select weekly from req) <= 0 then 0
           else coalesce(sum(greatest(0, worked - (select weekly from req))), 0) end as earned,
      (select coalesce(sum(hours), 0) from public.reserve_uses where user_id = p_user) as used
    from weeks
  )
  select round(earned, 2), round(used, 2), greatest(0, round(earned - used, 2)) from totals
$$;

-- My own balance (what the Hours Log page calls); admins read anyone's
create or replace function public.my_reserve(p_user uuid default null)
returns table (earned numeric, used numeric, balance numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_user is not null and p_user <> auth.uid() and not public.is_admin() then
    raise exception 'Only admins can see someone else''s reserve';
  end if;
  return query select * from public.reserve_summary(coalesce(p_user, auth.uid()));
end $$;

-- "Use Xh for this week": tops the week up from the reserve. No approval (the hours were approved already).
create or replace function public.apply_reserve(p_week_start date)
returns public.reserve_uses language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  req public.intern_requirements;
  v_weekly numeric; v_balance numeric; v_approved numeric; v_reserved numeric; v_fill numeric;
  r public.reserve_uses;
begin
  if not public.logs_hours(public.my_role()) then raise exception 'Only interns and NorthStar log hours'; end if;
  if p_week_start is null or extract(isodow from p_week_start) <> 1 then raise exception 'Pick a valid week'; end if;

  select * into req from public.intern_requirements where user_id = v_uid;
  v_weekly := coalesce(req.weekly_hours, 16);
  if (req.start_date is not null and p_week_start + 6 < req.start_date)
     or (req.end_date is not null and p_week_start > req.end_date) then
    raise exception 'Reserved hours can only fill weeks of your internship';
  end if;

  -- One reserve change at a time per person (two quick clicks can't spend the same hours twice)
  perform pg_advisory_xact_lock(hashtext('reserve:' || v_uid::text));

  select s.balance into v_balance from public.reserve_summary(v_uid) s;
  select coalesce(sum(hours), 0) into v_approved from public.requests
   where user_id = v_uid and type = 'hours' and status = 'approved'
     and work_date between p_week_start and p_week_start + 6;
  select coalesce(sum(hours), 0) into v_reserved from public.reserve_uses
   where user_id = v_uid and week_start = p_week_start;

  if v_balance <= 0 then raise exception 'You have no reserved hours to use'; end if;
  v_fill := round(greatest(0, least(v_balance, v_weekly - v_approved - v_reserved)), 2);
  if v_fill <= 0 then raise exception 'This week already meets the weekly requirement'; end if;

  insert into public.reserve_uses (user_id, week_start, hours) values (v_uid, p_week_start, v_fill)
  returning * into r;
  return r;
end $$;
