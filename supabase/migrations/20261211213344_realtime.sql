-- 18_realtime.sql
alter publication supabase_realtime add table
  public.profiles,            -- your own account updates live (section 15.2)
  public.messages, public.message_reactions, public.notifications,
  public.announcements, public.tickets, public.requests, public.priority_tasks;
