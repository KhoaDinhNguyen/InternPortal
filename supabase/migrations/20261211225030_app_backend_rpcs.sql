-- 20_app_backend_rpcs.sql
-- The writes the app makes that need rules, several tables at once or notices for other people
-- (guide 7.4), plus Realtime for more tables. Everything here is new or replaces a function
-- with the same signature; earlier migrations are not edited.

-- ---------------------------------------------------------------------------------------------
-- Internal helpers (revoked from the browser at the end)
-- ---------------------------------------------------------------------------------------------

-- A person's name as the app shows it: full name, or the email until the profile is filled in
create or replace function public.display_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(full_name), ''), email) from public.profiles where id = p_user
$$;

-- Fills {{name}} and {{key}} placeholders, like fillPlaceholders() in features/forms/utils.ts:
-- keys match case-insensitively; an unknown placeholder is left as it is
create or replace function public.fill_placeholders(p_text text, p_values jsonb, p_name text)
returns text language plpgsql stable set search_path = '' as $$
declare
  v_match text[];
  v_out   text := coalesce(p_text, '');
  v_key   text;
  v_value text;
begin
  for v_match in select regexp_matches(coalesce(p_text, ''), '(\{\{\s*([A-Za-z0-9_-]+)\s*\}\})', 'g') loop
    v_key := lower(v_match[2]);
    if v_key = 'name' then
      v_value := p_name;
    else
      select e.value into v_value from jsonb_each_text(coalesce(p_values, '{}'::jsonb)) e where lower(e.key) = v_key limit 1;
    end if;
    if v_value is not null then v_out := replace(v_out, v_match[1], v_value); end if;
  end loop;
  return v_out;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Award forms
-- ---------------------------------------------------------------------------------------------

-- Assign Forms "Send": each user gets their own copy of the template, a priority task linking
-- to it and a notice. Variable values are checked like variableValueErrors().
create or replace function public.assign_form(p_template uuid, p_user_ids uuid[], p_values jsonb)
returns setof public.form_assignments language plpgsql security definer set search_path = '' as $$
declare
  v_form     public.form_templates;
  v_var      jsonb;
  v_label    text;
  v_value    text;
  v_kept     jsonb := '{}'::jsonb;
  v_template jsonb;
  v_ids      uuid[] := array(select distinct u from unnest(coalesce(p_user_ids, '{}'::uuid[])) u where u is not null);
  v_user     uuid;
  v_sent     public.form_assignments;
begin
  if not public.is_admin() then raise exception 'Only admins can manage forms' using errcode = '42501'; end if;
  select * into v_form from public.form_templates where id = p_template;
  if not found then raise exception 'Choose a form to send'; end if;
  if cardinality(v_ids) = 0 then raise exception 'Choose at least one user'; end if;
  if (select count(*) from public.profiles where id = any (v_ids) and role is not null and role <> 'admin') <> cardinality(v_ids) then
    raise exception 'Forms can only be sent to users who aren''t admins';
  end if;

  for v_var in select value from jsonb_array_elements(v_form.variables) loop
    v_label := coalesce(nullif(v_var ->> 'label', ''), v_var ->> 'key');
    v_value := trim(coalesce(p_values ->> (v_var ->> 'key'), ''));
    if v_value = '' then
      if coalesce((v_var ->> 'required')::boolean, false) then raise exception '% is required', v_label; end if;
    elsif v_var ->> 'type' = 'date' and v_value !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception '% must be a date', v_label;
    elsif v_var ->> 'type' = 'dropdown' and not (coalesce(v_var -> 'options', '[]'::jsonb) ? v_value) then
      raise exception 'Choose one of the options for %', v_label;
    end if;
    v_kept := v_kept || jsonb_build_object(v_var ->> 'key', v_value);
  end loop;

  -- The copy the user keeps (FormTemplate as the app reads it)
  v_template := jsonb_build_object(
    'id', v_form.id, 'name', v_form.name, 'heading', v_form.heading, 'subheading', v_form.subheading,
    'message', v_form.message, 'variables', v_form.variables, 'fields', v_form.fields,
    'statements', v_form.statements, 'signatureNote', v_form.signature_note, 'updatedAt', v_form.updated_at);

  foreach v_user in array v_ids loop
    insert into public.form_assignments (template_id, template, variable_values, user_id, assigned_by)
    values (v_form.id, v_template, v_kept, v_user, auth.uid())
    returning * into v_sent;

    insert into public.priority_tasks (user_id, title, description, link_kind, link_target, form_assignment_id, created_by)
    values (v_user, left('Complete your ' || v_form.name || ' form', 120), 'Fill in and sign your award form.',
            'internal', '/forms/' || v_sent.id, v_sent.id, auth.uid());

    perform public.notify_users(array[v_user], 'formAssigned', 'You have a new award form',
                                'Please fill in and sign ' || v_form.name || '.', 'Complete the form', '/forms/' || v_sent.id);
    return next v_sent;
  end loop;
end $$;

-- Sending a filled-in form. The signed wording (the snapshot) is built here from the copy the
-- user was sent, never from text the browser sends. Checks match answersErrors().
create or replace function public.submit_form(p_assignment uuid, p_values jsonb, p_accepted jsonb, p_signature text)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare
  v_me        public.profiles;
  v_sent      public.form_assignments;
  v_form      jsonb;
  v_field     jsonb;
  v_status    public.request_status;
  v_missing   integer;
  v_signature text := regexp_replace(trim(coalesce(p_signature, '')), '\s+', ' ', 'g');
  v_name      text;
  v_snapshot  jsonb;
  v_request   public.requests;
begin
  select * into v_me from public.profiles where id = auth.uid();
  if v_me.role is null then raise exception 'Your account is not activated yet' using errcode = '42501'; end if;
  if v_me.role = 'admin' then raise exception 'Admins can preview forms but not submit them' using errcode = '42501'; end if;

  select * into v_sent from public.form_assignments where id = p_assignment;
  if not found then raise exception 'This form doesn''t exist' using errcode = 'P0002'; end if;
  if v_sent.user_id <> v_me.id then raise exception 'This form wasn''t sent to you' using errcode = '42501'; end if;

  -- Two quick clicks can't send it twice
  perform pg_advisory_xact_lock(hashtext('form:' || v_sent.id::text));
  select status into v_status from public.requests
   where type = 'form' and assignment_id = v_sent.id and status <> 'rejected'
   order by submitted_at desc limit 1;
  if v_status = 'pending' then raise exception 'You already sent this form; it''s waiting for review'; end if;
  if v_status = 'approved' then raise exception 'This form was already approved'; end if;

  v_form := v_sent.template;
  for v_field in select value from jsonb_array_elements(coalesce(v_form -> 'fields', '[]'::jsonb)) loop
    if coalesce((v_field ->> 'required')::boolean, false) and trim(coalesce(p_values ->> (v_field ->> 'id'), '')) = '' then
      raise exception '% is required', v_field ->> 'label';
    end if;
  end loop;

  select count(*) into v_missing
    from jsonb_array_elements(coalesce(v_form -> 'statements', '[]'::jsonb)) st
   where coalesce((st.value ->> 'required')::boolean, false)
     and not coalesce((p_accepted ->> (st.value ->> 'id'))::boolean, false);
  if v_missing > 0 then
    raise exception 'Tick the % required statement%', v_missing, case when v_missing = 1 then '' else 's' end;
  end if;
  if v_signature = '' or array_length(string_to_array(v_signature, ' '), 1) < 2 then
    raise exception 'Sign with your full name (Firstname Lastname)';
  end if;

  v_name := coalesce(nullif(trim(v_me.full_name), ''), v_me.email);
  v_snapshot := jsonb_build_object(
    'formId', v_form ->> 'id',
    'assignmentId', v_sent.id,
    'formName', v_form ->> 'name',
    'heading', coalesce(nullif(public.fill_placeholders(v_form ->> 'heading', v_sent.variable_values, v_name), ''), v_form ->> 'name'),
    'subheading', public.fill_placeholders(v_form ->> 'subheading', v_sent.variable_values, v_name),
    'header', public.fill_placeholders(v_form ->> 'message', v_sent.variable_values, v_name),
    'variables', coalesce((
      select jsonb_agg(jsonb_build_object('label', x.v ->> 'label', 'value', coalesce(v_sent.variable_values ->> (x.v ->> 'key'), '')) order by x.ord)
        from jsonb_array_elements(coalesce(v_form -> 'variables', '[]'::jsonb)) with ordinality as x(v, ord)), '[]'::jsonb),
    'fields', coalesce((
      select jsonb_agg(jsonb_build_object('label', x.f ->> 'label', 'required', coalesce((x.f ->> 'required')::boolean, false),
                                          'value', trim(coalesce(p_values ->> (x.f ->> 'id'), ''))) order by x.ord)
        from jsonb_array_elements(coalesce(v_form -> 'fields', '[]'::jsonb)) with ordinality as x(f, ord)), '[]'::jsonb),
    'statements', coalesce((
      select jsonb_agg(jsonb_build_object('text', public.fill_placeholders(x.s ->> 'text', v_sent.variable_values, v_name),
                                          'required', coalesce((x.s ->> 'required')::boolean, false),
                                          'accepted', coalesce((p_accepted ->> (x.s ->> 'id'))::boolean, false)) order by x.ord)
        from jsonb_array_elements(coalesce(v_form -> 'statements', '[]'::jsonb)) with ordinality as x(s, ord)), '[]'::jsonb),
    'signatureNote', coalesce(v_form ->> 'signatureNote', ''),
    'signature', v_signature,
    'signedOn', to_char(now() at time zone 'utc', 'YYYY-MM-DD'));

  insert into public.requests (type, user_id, assignment_id, form_snapshot)
  values ('form', v_me.id, v_sent.id, v_snapshot)
  returning * into v_request;

  perform public.notify_users(public.admin_ids(), 'formSubmitted', v_name || ' submitted an award form',
                              (v_form ->> 'name') || ' is waiting for your review.', 'Review in Request History', '/history');
  return v_request;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Company-wide events (Events page)
-- ---------------------------------------------------------------------------------------------

-- Internal: replaces an event's contacts with the list given, in that order
create or replace function public.save_event_contacts(p_event uuid, p_contacts jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.event_contacts where event_id = p_event;
  insert into public.event_contacts (event_id, name, role, email, phone, position)
  select p_event, trim(x.c ->> 'name'), coalesce(trim(x.c ->> 'role'), ''), coalesce(trim(x.c ->> 'email'), ''),
         coalesce(trim(x.c ->> 'phone'), ''), (x.ord - 1)::smallint
    from jsonb_array_elements(coalesce(p_contacts, '[]'::jsonb)) with ordinality as x(c, ord);
end $$;

-- Admins: a new event; every other activated user gets a notice
create or replace function public.create_portal_event(p_title text, p_description text, p_contacts jsonb)
returns public.portal_events language plpgsql security definer set search_path = '' as $$
declare v_event public.portal_events;
begin
  if not public.is_admin() then raise exception 'Only admins can manage events' using errcode = '42501'; end if;
  insert into public.portal_events (title, description, created_by)
  values (trim(p_title), coalesce(p_description, ''), auth.uid())
  returning * into v_event;
  perform public.save_event_contacts(v_event.id, p_contacts);

  perform public.notify_users(
    array(select id from public.profiles where role is not null and id <> auth.uid()),
    'event', 'New event: ' || v_event.title,
    case when char_length(v_event.description) > 160 then left(v_event.description, 159) || '…' else v_event.description end,
    'View event', '/events/' || v_event.id);
  return v_event;
end $$;

-- Admins: edit an in-progress event (its contacts are replaced)
create or replace function public.update_portal_event(p_id uuid, p_title text, p_description text, p_contacts jsonb)
returns public.portal_events language plpgsql security definer set search_path = '' as $$
declare v_event public.portal_events;
begin
  if not public.is_admin() then raise exception 'Only admins can manage events' using errcode = '42501'; end if;
  update public.portal_events set title = trim(p_title), description = coalesce(p_description, '')
   where id = p_id and status = 'in_progress'
  returning * into v_event;
  if not found then raise exception 'Only in-progress events can be edited' using errcode = 'P0002'; end if;
  perform public.save_event_contacts(v_event.id, p_contacts);
  return v_event;
end $$;

-- Admins: end an event; it leaves everyone else's Events list (its page still opens)
create or replace function public.end_portal_event(p_id uuid)
returns public.portal_events language plpgsql security definer set search_path = '' as $$
declare v_event public.portal_events;
begin
  if not public.is_admin() then raise exception 'Only admins can manage events' using errcode = '42501'; end if;
  update public.portal_events set status = 'ended', ended_at = now()
   where id = p_id and status = 'in_progress'
  returning * into v_event;
  if not found then raise exception 'Event not found or already ended' using errcode = 'P0002'; end if;
  return v_event;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Meetings (Schedule page)
-- ---------------------------------------------------------------------------------------------

-- Internal: activated accounts a meeting is for
create or replace function public.meeting_audience_ids(p_meeting public.meetings)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select case p_meeting.audience
    when 'everyone' then array(select id from public.profiles where role is not null)
    when 'title' then array(select id from public.profiles
                            where role is not null and role <> 'admin' and title_id = p_meeting.audience_title_id)
    else array(select i.user_id from public.meeting_invitees i join public.profiles p on p.id = i.user_id
               where i.meeting_id = p_meeting.id and p.role is not null)
  end
$$;

-- Internal: "Mon, Dec 7 · 9:00 AM – 10:00 AM · Room 2"
create or replace function public.meeting_when(p_meeting public.meetings)
returns text language sql stable set search_path = '' as $$
  select to_char(p_meeting.meeting_date, 'Dy, Mon FMDD') || ' · '
      || to_char(date '2000-01-01' + p_meeting.start_time, 'FMHH12:MI AM') || ' – '
      || to_char(date '2000-01-01' + p_meeting.end_time, 'FMHH12:MI AM')
      || coalesce(' · ' || p_meeting.location, '')
$$;

-- Can the signed-in user see this meeting (same rule as the meetings policy)?
create or replace function public.can_see_meeting(mid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.meetings m
     where m.id = mid
       and (public.is_admin()
            or m.created_by = auth.uid()
            or (public.is_active() and m.audience = 'everyone')
            or (m.audience = 'title' and m.audience_title_id = public.my_title_id())
            or (m.audience = 'people' and exists (select 1 from public.meeting_invitees i
                                                  where i.meeting_id = m.id and i.user_id = auth.uid())))
  )
$$;

-- Everyone invited to a meeting sees who else is (the Schedule lists the people)
create policy "meeting_invitees: people who see the meeting read" on public.meeting_invitees for select to authenticated
  using (public.can_see_meeting(meeting_id));

-- Admins and allowed users: a meeting and who's invited, in one go; everyone invited gets a notice
create or replace function public.create_meeting(
  p_title text, p_date date, p_start time, p_end time, p_location text, p_description text,
  p_audience public.meeting_audience, p_title_id uuid default null, p_user_ids uuid[] default '{}'
) returns public.meetings language plpgsql security definer set search_path = '' as $$
declare
  v_ids     uuid[] := array(select distinct u from unnest(coalesce(p_user_ids, '{}'::uuid[])) u where u is not null);
  v_meeting public.meetings;
begin
  if not public.can_schedule_meetings() then
    raise exception 'Only admins and people they allow can add meetings' using errcode = '42501';
  end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'Give the meeting a title'; end if;
  if p_start is null or p_end is null or p_end <= p_start then raise exception 'The meeting must end after it starts'; end if;
  if p_audience = 'title' and not exists (select 1 from public.titles where id = p_title_id) then
    raise exception 'Choose a team';
  end if;
  if p_audience = 'people' and (cardinality(v_ids) = 0
      or (select count(*) from public.profiles where id = any (v_ids) and role is not null) <> cardinality(v_ids)) then
    raise exception 'Choose who''s invited';
  end if;

  insert into public.meetings (title, meeting_date, start_time, end_time, location, description, audience, audience_title_id, created_by)
  values (trim(p_title), p_date, p_start, p_end, nullif(trim(p_location), ''), nullif(trim(p_description), ''),
          p_audience, case when p_audience = 'title' then p_title_id end, auth.uid())
  returning * into v_meeting;
  if p_audience = 'people' then
    insert into public.meeting_invitees (meeting_id, user_id) select v_meeting.id, u from unnest(v_ids) u;
  end if;

  perform public.notify_users(
    array(select u from unnest(public.meeting_audience_ids(v_meeting)) u where u <> auth.uid()),
    'meeting', 'New meeting: ' || v_meeting.title,
    public.meeting_when(v_meeting) || '. Added by ' || coalesce(public.display_name(auth.uid()), 'someone') || '.'
      || coalesce(' ' || v_meeting.description, ''),
    'View in Schedule', '/schedule');
  return v_meeting;
end $$;

-- The person who added it, or an admin: removes it and tells everyone invited
create or replace function public.cancel_meeting(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_meeting    public.meetings;
  v_recipients uuid[];
begin
  select * into v_meeting from public.meetings where id = p_id;
  if not found then raise exception 'Meeting not found' using errcode = 'P0002'; end if;
  if not public.is_admin() and v_meeting.created_by <> auth.uid() then
    raise exception 'Only the person who added it or an admin can cancel it' using errcode = '42501';
  end if;

  v_recipients := array(select u from unnest(public.meeting_audience_ids(v_meeting)) u where u <> auth.uid());
  delete from public.meetings where id = p_id;
  perform public.notify_users(v_recipients, 'eventCancelled', 'Cancelled: ' || v_meeting.title,
    'The meeting on ' || public.meeting_when(v_meeting) || ' was cancelled by '
      || coalesce(public.display_name(auth.uid()), 'someone') || '.');
end $$;

-- ---------------------------------------------------------------------------------------------
-- Announcements
-- ---------------------------------------------------------------------------------------------

-- Admins and allowed users: post to the people chosen. Choosing every activated account
-- stores it for everyone, so people who join later see it too.
create or replace function public.post_announcement(
  p_title text, p_body text, p_tag text, p_recipient_ids uuid[], p_audience_label text default null
) returns public.announcements language plpgsql security definer set search_path = '' as $$
declare
  v_ids      uuid[] := array(select distinct u from unnest(coalesce(p_recipient_ids, '{}'::uuid[])) u
                             where u is not null and u <> auth.uid());
  v_valid    integer;
  v_others   integer;
  v_everyone boolean;
  v_post     public.announcements;
begin
  if not public.can_post_announcements() then
    raise exception 'Only admins and people they allow can post announcements' using errcode = '42501';
  end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'Add a title'; end if;
  if cardinality(v_ids) = 0 then raise exception 'Choose who should see it'; end if;

  select count(*) into v_valid from public.profiles where id = any (v_ids) and role is not null;
  if v_valid <> cardinality(v_ids) then raise exception 'Someone you chose no longer has an account. Choose again.'; end if;
  select count(*) into v_others from public.profiles where role is not null and id <> auth.uid();
  v_everyone := v_valid = v_others;

  insert into public.announcements (title, body, tag, created_by, for_everyone, audience_label)
  values (trim(p_title), coalesce(trim(p_body), ''), coalesce(nullif(trim(p_tag), ''), 'General'), auth.uid(), v_everyone,
          case when v_everyone then 'Everyone'
               else coalesce(nullif(trim(p_audience_label), ''), cardinality(v_ids) || ' people') end)
  returning * into v_post;
  if not v_everyone then
    insert into public.announcement_recipients (announcement_id, user_id) select v_post.id, u from unnest(v_ids) u;
  end if;
  return v_post;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Tickets: a new ticket alerts the rest of the team (tickets are inserted straight from the app)
-- ---------------------------------------------------------------------------------------------

create or replace function public.announce_new_ticket()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify_users(
    array(select id from public.profiles where role is not null and id <> new.author_id),
    'ticket',
    case when new.urgency = 'high' then 'Urgent: ' else '' end || coalesce(public.display_name(new.author_id), 'Someone') || ' needs tech help',
    '[' || new.category || '] ' || new.title || ' — ' || left(new.description, 300) || ' Open the Tickets page to help out.',
    'Open', '/tickets');
  return new;
end $$;

create trigger on_ticket_created
  after insert on public.tickets
  for each row execute function public.announce_new_ticket();

-- ---------------------------------------------------------------------------------------------
-- Hours: one rolling notice for admins instead of one per log (like hoursDigest() in the app)
-- ---------------------------------------------------------------------------------------------

-- Same as before, without its own notice: the trigger below keeps the admins' digest current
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
  return r;
end $$;

-- A new log: every admin gets the refreshed notice (even one who dismissed it).
-- A reviewed log: only admins who still have it see it updated. Gone once nothing is pending.
create or replace function public.refresh_hours_digest()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_admins uuid[];
  v_people integer;
  v_logs   integer;
  v_who    text;
begin
  if new.type <> 'hours' or (tg_op = 'UPDATE' and new.status is not distinct from old.status) then return null; end if;

  if tg_op = 'INSERT' then
    v_admins := public.admin_ids();
  else
    select coalesce(array_agg(distinct user_id), '{}') into v_admins
      from public.notifications where kind = 'hoursPending' and dismissed_at is null;
  end if;
  delete from public.notifications where kind = 'hoursPending';

  select count(distinct user_id), count(*) into v_people, v_logs
    from public.requests where type = 'hours' and status = 'pending';
  if v_logs = 0 then return null; end if;

  select string_agg(w.line, ', ' order by w.line) into v_who from (
    select coalesce(public.display_name(user_id), 'Someone') || ' (' || count(*) || ' log' || case when count(*) = 1 then '' else 's' end
           || ', ' || rtrim(rtrim(sum(hours)::text, '0'), '.') || 'h)' as line
      from public.requests where type = 'hours' and status = 'pending' group by user_id
  ) w;

  perform public.notify_users(
    v_admins, 'hoursPending',
    v_people || ' intern' || case when v_people = 1 then ' is' else 's are' end || ' waiting for hour log approval',
    v_who || case when v_people = 1 then ' is' else ' are' end || ' waiting for you to review '
      || v_logs || ' hour log' || case when v_logs = 1 then '' else 's' end || '.',
    'Review in Request History', '/history');
  return null;
end $$;

create trigger on_hours_request_changed
  after insert or update of status on public.requests
  for each row execute function public.refresh_hours_digest();

-- ---------------------------------------------------------------------------------------------
-- Quick Docs: a document that didn't change keeps its "Updated" date when the list is saved
-- ---------------------------------------------------------------------------------------------

create or replace function public.replace_quick_docs(p_docs jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  with prev as (
    select id, title, url, updated_at from public.quick_docs where user_id = auth.uid()
  ), added as (
    insert into public.quick_docs (user_id, title, url, doc_type, position, updated_at)
    select auth.uid(), trim(x.e ->> 'title'), x.e ->> 'url', coalesce(x.e ->> 'type', 'Doc'), (x.ord - 1)::int,
           coalesce((select o.updated_at from prev o where o.title = trim(x.e ->> 'title') and o.url = x.e ->> 'url' limit 1), now())
      from jsonb_array_elements(p_docs) with ordinality as x(e, ord)
    returning id
  )
  delete from public.quick_docs where id in (select id from prev);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Realtime: more tables the app keeps live (RLS still decides who receives what)
-- ---------------------------------------------------------------------------------------------

alter publication supabase_realtime add table
  public.titles, public.form_assignments, public.meetings, public.portal_events,
  public.friend_invitations, public.todos;

-- ---------------------------------------------------------------------------------------------
-- Privileges: new functions get EXECUTE for everyone by default, so set them explicitly
-- ---------------------------------------------------------------------------------------------

revoke execute on function
  public.display_name(uuid),
  public.fill_placeholders(text, jsonb, text),
  public.save_event_contacts(uuid, jsonb),
  public.meeting_audience_ids(public.meetings),
  public.meeting_when(public.meetings),
  public.announce_new_ticket(),
  public.refresh_hours_digest()
from public, anon, authenticated;

revoke execute on function
  public.assign_form(uuid, uuid[], jsonb),
  public.submit_form(uuid, jsonb, jsonb, text),
  public.create_portal_event(text, text, jsonb),
  public.update_portal_event(uuid, text, text, jsonb),
  public.end_portal_event(uuid),
  public.can_see_meeting(uuid),
  public.create_meeting(text, date, time, time, text, text, public.meeting_audience, uuid, uuid[]),
  public.cancel_meeting(uuid),
  public.post_announcement(text, text, text, uuid[], text),
  public.log_hours(date, text, text, numeric),
  public.replace_quick_docs(jsonb)
from public, anon;

grant execute on function
  public.assign_form(uuid, uuid[], jsonb),
  public.submit_form(uuid, jsonb, jsonb, text),
  public.create_portal_event(text, text, jsonb),
  public.update_portal_event(uuid, text, text, jsonb),
  public.end_portal_event(uuid),
  public.can_see_meeting(uuid),
  public.create_meeting(text, date, time, time, text, text, public.meeting_audience, uuid, uuid[]),
  public.cancel_meeting(uuid),
  public.post_announcement(text, text, text, uuid[], text),
  public.log_hours(date, text, text, numeric),
  public.replace_quick_docs(jsonb)
to authenticated;
