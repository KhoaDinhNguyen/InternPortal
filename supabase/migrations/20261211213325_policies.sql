-- 11_policies.sql

-- titles
create policy "titles: signed-in users read"  on public.titles for select to authenticated using (true);
create policy "titles: admins manage"         on public.titles for all    to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- profiles (writes: see column grants in Step 7 and the RPCs in Step 5)
create policy "profiles: read self or as an activated user" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_active()));
create policy "profiles: update own photo and tour" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- profile_details: you, admins, and people who share your title (never admins' teammates, they have none)
create policy "profile_details: self, admins, team" on public.profile_details for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.profiles p
      where p.id = profile_details.id
        and p.role is not null and p.role <> 'admin'
        and p.title_id is not null and p.title_id = (select public.my_title_id())
    )
  );

-- payment_details: you and admins only
create policy "payment_details: self and admins" on public.payment_details for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- payment_access_log: admins read who revealed which account number; rows come only from the RPC
create policy "payment_access_log: admins read" on public.payment_access_log for select to authenticated
  using ((select public.is_admin()));

-- conversations
create policy "conversations: members read" on public.conversations for select to authenticated
  using (public.can_access_conversation(id));
create policy "conversation_members: chat members read" on public.conversation_members for select to authenticated
  using (public.can_access_conversation(conversation_id));
create policy "conversation_settings: own" on public.conversation_settings for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_access_conversation(conversation_id));

-- messages
create policy "messages: chat members read" on public.messages for select to authenticated
  using (public.can_access_conversation(conversation_id));
create policy "messages: send as yourself" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_access_conversation(conversation_id));
create policy "messages: edit or delete own" on public.messages for update to authenticated
  using (sender_id = (select auth.uid())) with check (sender_id = (select auth.uid()));

create policy "message_attachments: chat members read" on public.message_attachments for select to authenticated
  using (public.can_access_conversation(public.message_conversation(message_id)));
create policy "message_attachments: add to own message" on public.message_attachments for insert to authenticated
  with check (public.is_message_sender(message_id));

create policy "message_reactions: chat members read" on public.message_reactions for select to authenticated
  using (public.can_access_conversation(public.message_conversation(message_id)));
create policy "message_reactions: react as yourself" on public.message_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_access_conversation(public.message_conversation(message_id)));
create policy "message_reactions: remove own" on public.message_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- friend_invitations
create policy "friend_invitations: sender and recipient read" on public.friend_invitations for select to authenticated
  using (from_id = (select auth.uid()) or to_id = (select auth.uid()));
create policy "friend_invitations: send as yourself" on public.friend_invitations for insert to authenticated
  with check (from_id = (select auth.uid()) and status = 'pending' and (select public.is_active()));
create policy "friend_invitations: recipient answers" on public.friend_invitations for update to authenticated
  using (to_id = (select auth.uid()) and status = 'pending')
  with check (to_id = (select auth.uid()) and status in ('accepted', 'declined'));

-- announcements
create policy "announcements: who may see" on public.announcements for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_active()) and for_everyone)
    or created_by = (select auth.uid())
    or exists (select 1 from public.announcement_recipients r
               where r.announcement_id = announcements.id and r.user_id = (select auth.uid()))
  );
create policy "announcements: allowed people post" on public.announcements for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.can_post_announcements()));
create policy "announcements: admins and authors delete" on public.announcements for delete to authenticated
  using ((select public.is_admin()) or created_by = (select auth.uid()));

create policy "announcement_recipients: self, admins, author read" on public.announcement_recipients for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or public.is_announcement_author(announcement_id));
create policy "announcement_recipients: author adds" on public.announcement_recipients for insert to authenticated
  with check (public.is_announcement_author(announcement_id));

create policy "announcement_dismissals: own" on public.announcement_dismissals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- notifications (inserted only by security-definer functions)
create policy "notifications: read own"    on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: dismiss own" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- forms
create policy "form_templates: admins" on public.form_templates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "form_assignments: admins manage" on public.form_assignments for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "form_assignments: read own" on public.form_assignments for select to authenticated
  using (user_id = (select auth.uid()));

-- requests (all writes through RPCs)
create policy "requests: own or admin" on public.requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- hours
create policy "intern_requirements: own or admin" on public.intern_requirements for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "intern_requirements: admins write" on public.intern_requirements for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "reserve_uses: own or admin" on public.reserve_uses for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- tickets (status changes through RPCs)
create policy "tickets: activated users read" on public.tickets for select to authenticated
  using ((select public.is_active()));
create policy "tickets: report as yourself" on public.tickets for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_active())
              and status = 'open' and assignee_id is null and resolved_at is null);

-- priority tasks
create policy "priority_tasks: admins manage" on public.priority_tasks for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "priority_tasks: read own" on public.priority_tasks for select to authenticated
  using (user_id = (select auth.uid()));

-- todos
create policy "todos: author and assignee read" on public.todos for select to authenticated
  using (author_id = (select auth.uid()) or assignee_id = (select auth.uid()));
create policy "todos: create as yourself" on public.todos for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_active()));
create policy "todos: author or assignee update" on public.todos for update to authenticated
  using (author_id = (select auth.uid()) or assignee_id = (select auth.uid()))
  with check (author_id = (select auth.uid()) or assignee_id = (select auth.uid()));
create policy "todos: author deletes" on public.todos for delete to authenticated
  using (author_id = (select auth.uid()));

-- events
create policy "portal_events: activated users read" on public.portal_events for select to authenticated
  using ((select public.is_active()));
create policy "portal_events: admins manage" on public.portal_events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "event_contacts: activated users read" on public.event_contacts for select to authenticated
  using ((select public.is_active()));
create policy "event_contacts: admins manage" on public.event_contacts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- meetings
create policy "meetings: admins, creator, invited" on public.meetings for select to authenticated
  using (
    (select public.is_admin())
    or created_by = (select auth.uid())
    or ((select public.is_active()) and audience = 'everyone')
    or (audience = 'title' and audience_title_id = (select public.my_title_id()))
    or (audience = 'people' and exists (select 1 from public.meeting_invitees i
                                        where i.meeting_id = meetings.id and i.user_id = (select auth.uid())))
  );
create policy "meetings: allowed people add" on public.meetings for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.can_schedule_meetings()));
create policy "meetings: creator or admin cancels" on public.meetings for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()));

create policy "meeting_invitees: self, admin, creator read" on public.meeting_invitees for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or public.is_meeting_author(meeting_id));
create policy "meeting_invitees: creator adds" on public.meeting_invitees for insert to authenticated
  with check (public.is_meeting_author(meeting_id));

-- availability
create policy "availability_ranges: activated users read" on public.availability_ranges for select to authenticated
  using ((select public.is_active()));
create policy "availability_ranges: own" on public.availability_ranges for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "availability_overrides: activated users read" on public.availability_overrides for select to authenticated
  using ((select public.is_active()));
create policy "availability_overrides: own" on public.availability_overrides for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "availability_override_notes: own only" on public.availability_override_notes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- personal tables
create policy "calendar_entries: own" on public.calendar_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "quick_links: own" on public.quick_links for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "quick_docs: own" on public.quick_docs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notification_settings: own" on public.notification_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
