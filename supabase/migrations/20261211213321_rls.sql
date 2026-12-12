-- 10_rls.sql

do $$
declare t text;
begin
  foreach t in array array[
    'titles', 'profiles', 'profile_details', 'payment_details', 'payment_access_log',
    'conversations', 'conversation_members', 'conversation_settings', 'messages',
    'message_attachments', 'message_reactions', 'friend_invitations',
    'announcements', 'announcement_recipients', 'announcement_dismissals', 'notifications',
    'form_templates', 'form_assignments', 'requests', 'intern_requirements', 'reserve_uses',
    'tickets', 'priority_tasks', 'todos',
    'portal_events', 'event_contacts', 'meetings', 'meeting_invitees',
    'availability_ranges', 'availability_overrides', 'availability_override_notes', 'calendar_entries',
    'quick_links', 'quick_docs', 'notification_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
