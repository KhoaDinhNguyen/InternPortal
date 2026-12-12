-- 01_types.sql
create type public.user_role         as enum ('admin', 'intern', 'intern_leader', 'northstar');
create type public.request_type      as enum ('profile', 'hours', 'form');
create type public.request_status    as enum ('pending', 'approved', 'rejected');
create type public.ticket_status     as enum ('open', 'resolved');
create type public.ticket_urgency    as enum ('low', 'medium', 'high');
create type public.priority_status   as enum ('in_progress', 'closed', 'dismissed');
create type public.portal_event_status as enum ('in_progress', 'ended');
create type public.meeting_audience  as enum ('everyone', 'title', 'people');
create type public.override_kind     as enum ('off', 'custom');
create type public.invitation_status as enum ('pending', 'accepted', 'declined');
create type public.conversation_kind as enum ('direct', 'title_group');
create type public.attachment_kind   as enum ('image', 'audio', 'file');
create type public.payment_method    as enum ('zelle', 'bank');
create type public.bank_account_type as enum ('checking', 'savings');
create type public.todo_priority     as enum ('low', 'medium', 'high');
