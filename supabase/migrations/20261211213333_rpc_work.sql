-- 14_rpc_work.sql

-- Interns: take an unassigned open ticket; the rest of the intern team hears who has it
create or replace function public.claim_ticket(p_id uuid)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets;
begin
  if not public.is_intern(public.my_role()) then raise exception 'Only interns can claim tickets'; end if;
  update public.tickets set assignee_id = auth.uid(), assigned_by = null, assigned_at = now()
   where id = p_id and status = 'open' and assignee_id is null
  returning * into t;
  if not found then raise exception 'Ticket not found, already taken or resolved'; end if;
  perform public.notify_users(
    array(select id from public.profiles where role in ('intern', 'intern_leader') and id <> auth.uid()),
    'ticketClaimed', 'Ticket claimed', t.title, 'Open', '/tickets');
  return t;
end $$;

-- Admins and Intern Leaders: give an open ticket to an intern (or move it)
create or replace function public.assign_ticket(p_id uuid, p_assignee uuid)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets;
begin
  if not public.can_assign_tickets() then raise exception 'Only admins and Intern Leaders can assign tickets'; end if;
  if not exists (select 1 from public.profiles where id = p_assignee and role in ('intern', 'intern_leader')) then
    raise exception 'Tickets can only be assigned to interns';
  end if;
  update public.tickets set assignee_id = p_assignee, assigned_by = auth.uid(), assigned_at = now()
   where id = p_id and status = 'open'
  returning * into t;
  if not found then raise exception 'Ticket not found or already resolved'; end if;
  perform public.notify_users(array[p_assignee], 'ticketAssigned', 'Ticket assigned to you', t.title, 'Open', '/tickets');
  return t;
end $$;

-- The assignee, an admin or an Intern Leader hands the ticket back so anyone can claim it
create or replace function public.unclaim_ticket(p_id uuid)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets; v_prev uuid;
begin
  select assignee_id into v_prev from public.tickets where id = p_id and status = 'open';
  if v_prev is null then raise exception 'No one is working on this ticket'; end if;
  if v_prev <> auth.uid() and not public.can_assign_tickets() then
    raise exception 'Only the assignee, an admin or an Intern Leader can unclaim this ticket';
  end if;
  update public.tickets set assignee_id = null, assigned_by = null, assigned_at = null
   where id = p_id returning * into t;
  perform public.notify_users(
    array(select id from public.profiles where role in ('intern', 'intern_leader') and id <> auth.uid()),
    'ticketUnclaimed', 'Ticket open again', t.title, 'Open', '/tickets');
  return t;
end $$;

-- The assignee closes it with a note on what's new after the fix
create or replace function public.resolve_ticket(p_id uuid, p_note text)
returns public.tickets language plpgsql security definer set search_path = '' as $$
declare t public.tickets;
begin
  if not public.is_intern(public.my_role()) then raise exception 'Only interns can resolve tickets'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Describe what''s new after the fix'; end if;
  update public.tickets
     set status = 'resolved', resolved_at = now(), resolved_by = auth.uid(), resolution_note = trim(p_note)
   where id = p_id and status = 'open' and assignee_id = auth.uid()
  returning * into t;
  if not found then raise exception 'Claim this ticket before resolving it'; end if;
  perform public.notify_users(array[t.author_id, t.assigned_by], 'ticketResolved', 'Ticket resolved', t.title, 'Open', '/tickets');
  return t;
end $$;

-- A user closes their own priority task when the admin allowed it
create or replace function public.close_my_priority_task(p_id uuid)
returns public.priority_tasks language plpgsql security definer set search_path = '' as $$
declare t public.priority_tasks;
begin
  update public.priority_tasks
     set status = 'closed', closed_at = now(), closed_by = auth.uid(), updated_at = now()
   where id = p_id and user_id = auth.uid() and status = 'in_progress' and user_can_close
  returning * into t;
  if not found then raise exception 'Task not found, already closed, or only an admin can close it'; end if;
  return t;
end $$;

-- "Message" on Organization/Team, search or a friend: finds or starts the 1:1 chat
create or replace function public.open_direct_conversation(p_other uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); cid uuid;
begin
  if not public.is_active() then raise exception 'Your account is not activated yet'; end if;
  if p_other = v_me then raise exception 'You can''t message yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_other and role is not null) then
    raise exception 'That person wasn''t found';
  end if;
  perform pg_advisory_xact_lock(hashtext('dm:' || least(v_me, p_other)::text || greatest(v_me, p_other)::text));

  select m1.conversation_id into cid
  from public.conversation_members m1
  join public.conversation_members m2 on m2.conversation_id = m1.conversation_id
  join public.conversations c on c.id = m1.conversation_id
  where c.kind = 'direct' and m1.user_id = v_me and m2.user_id = p_other
  limit 1;

  if cid is null then
    insert into public.conversations (kind) values ('direct') returning id into cid;
    insert into public.conversation_members (conversation_id, user_id) values (cid, v_me), (cid, p_other);
  end if;
  return cid;
end $$;

-- My Availability "Save": replaces the whole weekly schedule in one go
-- p_ranges: [{ "weekday": 1, "start": "09:00", "end": "17:00" }, …]
create or replace function public.save_weekly_availability(p_ranges jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if jsonb_typeof(p_ranges) <> 'array' then raise exception 'Send the week as a list'; end if;
  if exists (select 1 from jsonb_array_elements(p_ranges) e group by (e ->> 'weekday') having count(*) > 3) then
    raise exception 'Up to 3 blocks of time per day';
  end if;
  delete from public.availability_ranges where user_id = auth.uid();
  insert into public.availability_ranges (user_id, weekday, start_time, end_time)
  select auth.uid(), (e ->> 'weekday')::smallint, (e ->> 'start')::time, (e ->> 'end')::time
  from jsonb_array_elements(p_ranges) e;
end $$;

-- Update quick links "Confirm": replaces the list in the order given. RLS still applies (security invoker).
-- p_links: [{ "label": "GitHub", "url": "https://github.com" }, …]
create or replace function public.replace_quick_links(p_links jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.quick_links where user_id = auth.uid();
  insert into public.quick_links (user_id, label, url, position)
  select auth.uid(), trim(e ->> 'label'), e ->> 'url', (ord - 1)::int
  from jsonb_array_elements(p_links) with ordinality as x(e, ord);
end $$;

-- Same for Quick Docs. p_docs: [{ "title": "...", "url": "...", "type": "PDF" }, …]
create or replace function public.replace_quick_docs(p_docs jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.quick_docs where user_id = auth.uid();
  insert into public.quick_docs (user_id, title, url, doc_type, position)
  select auth.uid(), trim(e ->> 'title'), e ->> 'url', coalesce(e ->> 'type', 'Doc'), (ord - 1)::int
  from jsonb_array_elements(p_docs) with ordinality as x(e, ord);
end $$;
