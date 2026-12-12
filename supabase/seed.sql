-- Fake data for the LOCAL Supabase stack only (npm run dev:mock, see docs/mock-data.md).
--
-- Runs after the migrations on the first `supabase start` and on every `supabase db reset`.
-- `supabase db push` never runs it. Never add --include-seed when pushing to the real project:
-- these accounts have public passwords.
--
-- Dates are relative to today, so the dashboard always looks current. Everyone is fictional.

-- ---------------------------------------------------------------------------------------------
-- 1. Demo accounts (password in the comment). The on_auth_user_created trigger makes each
--    profile, details row, quick links and hours targets from app_metadata, as the real
--    admin-create-user function does.
-- ---------------------------------------------------------------------------------------------
with demo (id, email, password, role, title, department) as (
  values
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin@portal.com',    'admin123', 'admin',         null,             ''),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'maya@portal.com',     'maya123',  'intern',        'Intern-2027',    'Engineering'),
    ('a0000000-0000-4000-8000-000000000003'::uuid, 'lead@portal.com',     'lead123',  'intern_leader', 'Intern-2027',    'Engineering'),
    ('a0000000-0000-4000-8000-000000000004'::uuid, 'sam.lee@portal.com',  'sam123',   'intern',        'Intern-2027',    'Design'),
    ('a0000000-0000-4000-8000-000000000005'::uuid, 'alex.kim@portal.com', 'alex123',  'intern',        'Intern-2027',    'Research'),
    ('a0000000-0000-4000-8000-000000000006'::uuid, 'priya@portal.com',    'priya123', 'northstar',     'NorthStar-2026', '2026 North Star Scholar'),
    ('a0000000-0000-4000-8000-000000000007'::uuid, 'nora@portal.com',     'nora123',  'northstar',     'NorthStar-2026', '2026 North Star Scholar'),
    ('a0000000-0000-4000-8000-000000000008'::uuid, 'new@portal.com',      'new12345', 'intern',        'Intern-2027',    'Engineering')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', d.id, 'authenticated', 'authenticated', d.email,
  extensions.crypt(d.password, extensions.gen_salt('bf')), now(),
  jsonb_build_object(
    'provider', 'email', 'providers', jsonb_build_array('email'),
    'role', d.role, 'title_id', (select t.id from public.titles t where t.name = d.title), 'department', d.department
  ),
  '{}'::jsonb, now() - interval '30 days', now(),
  '', '', '', '', '', '', ''
from demo d;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@portal.com';

-- Everyone but new@portal.com has finished first login (new@ shows the onboarding flow)
update public.profiles p
set full_name = v.full_name,
    preferred_name = v.preferred,
    must_change_password = false,
    profile_completed_at = now() - interval '25 days',
    can_schedule_events = v.can_schedule,
    can_post_announcements = v.can_post
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'Taylor Brooks', 'Taylor', false, false),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'Maya Patel',    'Maya',   false, false),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'Jordan Rivera', 'Jordan', true,  true),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'Sam Lee',       'Sam',    false, false),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'Alex Kim',      'Alex',   false, false),
  ('a0000000-0000-4000-8000-000000000006'::uuid, 'Priya Shah',    'Priya',  false, false),
  ('a0000000-0000-4000-8000-000000000007'::uuid, 'Nora Diaz',     'Nora',   false, false)
) as v (id, full_name, preferred, can_schedule, can_post)
where p.id = v.id;

update public.profile_details d
set phone = v.phone, skills = v.skills, languages = v.languages
from (values
  ('a0000000-0000-4000-8000-000000000002'::uuid, '(555) 010-2002', array['React', 'TypeScript', 'Figma'], array['English', 'Hindi']),
  ('a0000000-0000-4000-8000-000000000003'::uuid, '(555) 010-2003', array['Project management', 'SQL'],     array['English', 'Spanish']),
  ('a0000000-0000-4000-8000-000000000004'::uuid, '(555) 010-2004', array['UI design', 'Illustration'],     array['English', 'Korean']),
  ('a0000000-0000-4000-8000-000000000006'::uuid, '(555) 010-2006', array['Public speaking', 'Python'],     array['English', 'Gujarati'])
) as v (id, phone, skills, languages)
where d.id = v.id;

-- Internship dates around today, so hours can be logged
update public.intern_requirements
set start_date = current_date - 45, end_date = current_date + 75
where user_id in (select id from public.profiles where email like '%@portal.com');

-- ---------------------------------------------------------------------------------------------
-- 2. Hours: the last two weeks of weekdays. Older days approved, the last few pending.
--    (The hours digest trigger turns the pending ones into a notice for the admin.)
-- ---------------------------------------------------------------------------------------------
insert into public.requests (type, user_id, work_date, project, description, hours, status, submitted_at, reviewed_at, reviewed_by)
select 'hours', u.id, day::date,
       (array['Engineering', 'Design', 'Team Meetings', 'Learning'])[1 + (extract(day from day)::int % 4)],
       (array['Built the login page', 'Reviewed pull requests', 'Weekly team sync', 'Worked through the React course'])[1 + (extract(day from day)::int % 4)],
       u.hours,
       case when day < current_date - 4 then 'approved' else 'pending' end::public.request_status,
       day + interval '18 hours',
       case when day < current_date - 4 then day + interval '2 days' end,
       case when day < current_date - 4 then 'a0000000-0000-4000-8000-000000000001'::uuid end
from (values
  ('a0000000-0000-4000-8000-000000000002'::uuid, 4.0),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 3.5),
  ('a0000000-0000-4000-8000-000000000006'::uuid, 2.0)
) as u (id, hours)
cross join generate_series(current_date - 13, current_date - 1, interval '1 day') as day
where extract(isodow from day) < 6;

-- ---------------------------------------------------------------------------------------------
-- 3. Messages: the Intern-2027 group chat (made by the title trigger) and three direct chats
-- ---------------------------------------------------------------------------------------------
insert into public.conversations (id, kind) values
  ('c0000000-0000-4000-8000-000000000001', 'direct'),   -- Taylor (admin) and Maya
  ('c0000000-0000-4000-8000-000000000002', 'direct'),   -- Maya and Jordan
  ('c0000000-0000-4000-8000-000000000003', 'direct');   -- Taylor (admin) and Priya

insert into public.conversation_members (conversation_id, user_id) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001'),
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003'),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001'),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000006');

insert into public.messages (conversation_id, sender_id, body, created_at)
select coalesce(m.conversation_id, (select c.id from public.conversations c join public.titles t on t.id = c.title_id where t.name = 'Intern-2027')),
       m.sender_id, m.body, now() - m.ago
from (values
  -- Intern-2027 group chat (conversation null = the group)
  (null::uuid, 'a0000000-0000-4000-8000-000000000003'::uuid, 'Morning team! Standup moved to 10:30 today.',      interval '3 hours'),
  (null,       'a0000000-0000-4000-8000-000000000004',       'Thanks Jordan, see you there.',                    interval '2 hours 50 minutes'),
  (null,       'a0000000-0000-4000-8000-000000000002',       'I pushed the new login page, reviews welcome.',    interval '2 hours'),
  (null,       'a0000000-0000-4000-8000-000000000003',       'Looks great Maya, I left two small comments.',     interval '40 minutes'),
  (null,       'a0000000-0000-4000-8000-000000000005',       'Can someone share the design file link again?',    interval '30 minutes'),
  -- Taylor and Maya
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Hi Maya, welcome aboard! Tell me if anything in the portal is unclear.', interval '1 day'),
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'Thank you! Everything looks good so far.',                               interval '23 hours'),
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Your hours from last week are approved.',                                interval '1 hour'),
  -- Maya and Jordan
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', 'Want to pair on the hours page after lunch?', interval '5 hours'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', 'Sure, 1:30 works for me.',                    interval '4 hours 50 minutes'),
  -- Taylor and Priya
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Congratulations again, Priya! Your award form is waiting in the portal.', interval '2 hours')
) as m (conversation_id, sender_id, body, ago);

insert into public.message_reactions (message_id, user_id, emoji)
select id, 'a0000000-0000-4000-8000-000000000002', '❤️'
from public.messages where body like 'Hi Maya, welcome aboard!%';

-- Maya has read the group chat up to 1 hour ago, so the last two messages show as unread
insert into public.conversation_settings (conversation_id, user_id, last_read_at, is_pinned)
select c.id, 'a0000000-0000-4000-8000-000000000002', now() - interval '1 hour', true
from public.conversations c join public.titles t on t.id = c.title_id
where t.name = 'Intern-2027';

-- ---------------------------------------------------------------------------------------------
-- 4. Announcements and notices
-- ---------------------------------------------------------------------------------------------
insert into public.announcements (title, body, tag, for_everyone, audience_label, created_by, created_at) values
  ('Welcome to the Lalaforever Portal',
   'This is where you log hours, message your team, see the schedule and complete your forms. Take the quick tour from the top bar to get started.',
   'General', true, 'Everyone', 'a0000000-0000-4000-8000-000000000001', now() - interval '3 days');

with a as (
  insert into public.announcements (title, body, tag, for_everyone, audience_label, created_by, created_at)
  values ('Hours are due Friday',
          'Please log this week''s hours by Friday at 5 pm so they can be approved before the weekend.',
          'Reminder', false, 'Intern-2027', 'a0000000-0000-4000-8000-000000000001', now() - interval '1 day')
  returning id
)
insert into public.announcement_recipients (announcement_id, user_id)
select a.id, p.id
from a, public.profiles p join public.titles t on t.id = p.title_id
where t.name = 'Intern-2027';

insert into public.notifications (user_id, kind, title, body, created_at) values
  ('a0000000-0000-4000-8000-000000000002', 'approved', 'Hours approved', 'Your hours from last week were approved.', now() - interval '1 hour'),
  ('a0000000-0000-4000-8000-000000000004', 'ticketResolved', 'Ticket resolved', 'Your ticket "Locked out of my email" was resolved.', now() - interval '2 days');

-- ---------------------------------------------------------------------------------------------
-- 5. Tickets (the new-ticket trigger notifies the admin for each one)
-- ---------------------------------------------------------------------------------------------
insert into public.tickets (author_id, title, description, category, urgency, status, created_at,
                            assignee_id, assigned_at, resolved_at, resolved_by, resolution_note) values
  ('a0000000-0000-4000-8000-000000000002', 'Can''t open the design files',
   'The shared design folder says I don''t have access.', 'Software', 'high', 'open', now() - interval '5 hours',
   null, null, null, null, null),
  ('a0000000-0000-4000-8000-000000000003', 'Laptop charger stopped working',
   'My charger stopped working this morning. Is there a spare?', 'Hardware', 'medium', 'open', now() - interval '1 day',
   'a0000000-0000-4000-8000-000000000001', now() - interval '20 hours', null, null, null),
  ('a0000000-0000-4000-8000-000000000004', 'Locked out of my email',
   'I typed my password wrong too many times.', 'Account & Access', 'low', 'resolved', now() - interval '3 days',
   'a0000000-0000-4000-8000-000000000001', now() - interval '3 days', now() - interval '2 days',
   'a0000000-0000-4000-8000-000000000001', 'Unlocked the account and reset the password.');

-- ---------------------------------------------------------------------------------------------
-- 6. Priority tasks, team to-dos, friend invitation
-- ---------------------------------------------------------------------------------------------
insert into public.priority_tasks (user_id, title, description, link_kind, link_target, user_can_close, created_by) values
  ('a0000000-0000-4000-8000-000000000002', 'Click the Quick tour button',
   'Click Quick tour at the top of the page for a one-minute look around the portal, then close this task.', null, null, true, 'a0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000002', 'Read the intern handbook',
   'Read it before your first team meeting.', 'external', 'https://example.com/intern-handbook', false, 'a0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000008', 'Click the Quick tour button',
   'Click Quick tour at the top of the page for a one-minute look around the portal, then close this task.', null, null, true, 'a0000000-0000-4000-8000-000000000001');

insert into public.todos (text, priority, author_id, assignee_id, done, done_at, created_at) values
  ('Review Maya''s login page pull request', 'high',   'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', false, null, now() - interval '2 hours'),
  ('Update the onboarding checklist',        'medium', 'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', false, null, now() - interval '1 day'),
  ('Share the design file link with Alex',   'low',    'a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', false, null, now() - interval '25 minutes'),
  ('Set up the local dev environment',       'medium', 'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000005', true,  now() - interval '2 days', now() - interval '4 days');

insert into public.friend_invitations (from_id, to_id, message) values
  ('a0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', 'Want to pair on the dashboard this week?');

-- ---------------------------------------------------------------------------------------------
-- 7. Schedule: meetings, an event, availability, personal calendar and docs
-- ---------------------------------------------------------------------------------------------
insert into public.meetings (id, title, meeting_date, start_time, end_time, location, description, audience, audience_title_id, created_by) values
  ('d0000000-0000-4000-8000-000000000001', 'All-hands', current_date + 2, '10:00', '11:00', 'Zoom',
   'Monthly update for everyone.', 'everyone', null, 'a0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000002', 'Intern standup', current_date + 1, '10:30', '10:45', 'Google Meet',
   'Quick round of what everyone is working on.', 'title', (select id from public.titles where name = 'Intern-2027'), 'a0000000-0000-4000-8000-000000000003'),
  ('d0000000-0000-4000-8000-000000000003', 'Check-in with Maya', current_date + 3, '14:00', '14:30', 'Office',
   'First-month check-in.', 'people', null, 'a0000000-0000-4000-8000-000000000001');

insert into public.meeting_invitees (meeting_id, user_id) values
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002');

insert into public.portal_events (id, title, description, created_by) values
  ('e0000000-0000-4000-8000-000000000001', 'Fall Volunteer Drive',
   'Help us pack school supply kits for local students. Sign up with the contact below.', 'a0000000-0000-4000-8000-000000000001');

insert into public.event_contacts (event_id, name, role, email, phone, position) values
  ('e0000000-0000-4000-8000-000000000001', 'Casey Morgan', 'Volunteer coordinator', 'casey@example.com', '(555) 010-3001', 0);

-- Weekly hours (0 = Sunday): Monday to Friday
insert into public.availability_ranges (user_id, weekday, start_time, end_time)
select u.id, wd, u.from_time, u.to_time
from (values
  ('a0000000-0000-4000-8000-000000000002'::uuid, '09:00'::time, '17:00'::time),
  ('a0000000-0000-4000-8000-000000000003'::uuid, '12:00'::time, '18:00'::time),
  ('a0000000-0000-4000-8000-000000000004'::uuid, '10:00'::time, '15:00'::time)
) as u (id, from_time, to_time)
cross join generate_series(1, 5) as wd;

with o as (
  insert into public.availability_overrides (user_id, override_date, kind)
  values ('a0000000-0000-4000-8000-000000000002', current_date + 4, 'off')
  returning id, user_id
)
insert into public.availability_override_notes (override_id, user_id, note)
select id, user_id, 'Dentist' from o;

insert into public.calendar_entries (user_id, entry_date, title, color, repeat_freq, repeat_ends) values
  ('a0000000-0000-4000-8000-000000000002', current_date + 1, 'Study group', '#4e7a28', 'weekly', 'never'),
  ('a0000000-0000-4000-8000-000000000002', current_date + 6, 'Project demo', '#c66ec2', null, null);

insert into public.quick_docs (user_id, title, url, doc_type, position) values
  ('a0000000-0000-4000-8000-000000000002', 'Intern handbook', 'https://example.com/intern-handbook', 'PDF', 0),
  ('a0000000-0000-4000-8000-000000000002', 'Team roadmap',    'https://example.com/roadmap',         'Sheet', 1);

-- ---------------------------------------------------------------------------------------------
-- 8. An award form, sent to Priya the way an admin sends it (assign_form makes her copy, her
--    priority task and her notice). assign_form checks auth.uid(), so act as the admin briefly.
-- ---------------------------------------------------------------------------------------------
insert into public.form_templates (id, name, heading, subheading, message, variables, fields, statements, signature_note, created_by) values (
  'f0000000-0000-4000-8000-000000000001',
  '2026 North Star Scholar – Award Acceptance',
  '{{award}}',
  '{{amount}}',
  'Dear {{name}}, congratulations! Please confirm your details and sign below to accept your award.',
  '[{"id":"v1","key":"award","label":"Award","type":"text","options":[],"required":true},
    {"id":"v2","key":"amount","label":"Amount","type":"text","options":[],"required":true}]',
  '[{"id":"f1","label":"Full legal name","required":true},
    {"id":"f2","label":"School","required":true},
    {"id":"f3","label":"Mailing address","required":false}]',
  '[{"id":"s1","text":"I accept the {{award}} and its terms.","required":true},
    {"id":"s2","text":"Lalaforever may share my name and photo when announcing the award.","required":false}]',
  'By signing, you confirm the information above is correct.',
  'a0000000-0000-4000-8000-000000000001'
);

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', false);
select count(*) from public.assign_form(
  'f0000000-0000-4000-8000-000000000001',
  array['a0000000-0000-4000-8000-000000000006'::uuid],
  '{"award":"2026 North Star Scholar","amount":"$1,000"}'::jsonb
);
select set_config('request.jwt.claims', '', false);
