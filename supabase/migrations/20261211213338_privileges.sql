-- 16_privileges.sql

-- The portal has no public pages: signed-out visitors get nothing
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;

-- Internal functions: only other functions and triggers call them
revoke execute on function public.notify_users(uuid[], text, text, text, text, text) from authenticated;
revoke execute on function public.admin_ids()                                         from authenticated;
revoke execute on function public.apply_profile(uuid, jsonb)                          from authenticated;
revoke execute on function public.profile_json(uuid)                                  from authenticated;
revoke execute on function public.reserve_summary(uuid)                               from authenticated;
revoke execute on function public.handle_new_user()                                   from authenticated;
revoke execute on function public.handle_password_change()                            from authenticated;
revoke execute on function public.handle_email_change()                               from authenticated;
revoke execute on function public.handle_new_title()                                  from authenticated;
revoke execute on function public.clean_account_number(text)                          from authenticated;
revoke execute on function public.masked_payment(jsonb, text)                         from authenticated;
revoke execute on function public.drop_replaced_secret()                              from authenticated;
revoke execute on function public.announce_payment_change()                           from authenticated;

-- Helpers used by policies, and the RPCs the app calls
grant execute on function
  public.my_role(), public.my_title_id(), public.is_active(), public.is_admin(),
  public.is_intern(public.user_role), public.logs_hours(public.user_role),
  public.can_assign_tickets(), public.can_post_announcements(), public.can_schedule_meetings(),
  public.can_access_conversation(uuid), public.can_access_conversation_folder(text),
  public.is_announcement_author(bigint), public.is_meeting_author(uuid),
  public.is_message_sender(uuid), public.message_conversation(uuid),
  public.complete_onboarding(text, text, text), public.save_my_profile(jsonb), public.reveal_account_number(uuid),
  public.admin_update_account(uuid, public.user_role, uuid, text, boolean, boolean),
  public.log_hours(date, text, text, numeric), public.review_request(uuid, public.request_status, text),
  public.my_reserve(uuid), public.apply_reserve(date),
  public.claim_ticket(uuid), public.assign_ticket(uuid, uuid), public.unclaim_ticket(uuid),
  public.resolve_ticket(uuid, text), public.close_my_priority_task(uuid),
  public.open_direct_conversation(uuid), public.save_weekly_availability(jsonb),
  public.replace_quick_links(jsonb), public.replace_quick_docs(jsonb)
to authenticated;

-- Column-level limits on top of RLS
revoke insert, update, delete on public.profiles from authenticated;
grant  update (avatar_path, tour_completed_at) on public.profiles to authenticated;

revoke insert, update, delete on public.profile_details, public.payment_details, public.requests,
                               public.reserve_uses, public.conversations, public.conversation_members
  from authenticated;

-- The reveal log can't be written, edited or wiped from the browser, admins included
revoke insert, update, delete, truncate on public.payment_access_log from authenticated;

-- Vault stays server-side: only security definer functions (owned by postgres) read or write it
revoke all on schema vault from anon, authenticated;

revoke update on public.notifications from authenticated;
grant  update (dismissed_at) on public.notifications to authenticated;

revoke update on public.messages from authenticated;
grant  update (body, edited_at, deleted_at) on public.messages to authenticated;

revoke update on public.friend_invitations from authenticated;
grant  update (status, responded_at) on public.friend_invitations to authenticated;

revoke update, delete on public.tickets from authenticated;   -- status changes via ticket RPCs

revoke update on public.todos from authenticated;
grant  update (text, done, priority, done_at) on public.todos to authenticated;
