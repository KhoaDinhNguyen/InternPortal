-- 03_tables_messaging.sql

-- A direct chat (two members) or a title's group chat (members = everyone holding the title)
create table public.conversations (
  id          uuid primary key default gen_random_uuid(),
  kind        public.conversation_kind not null,
  title_id    uuid unique references public.titles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint conversation_title_matches_kind check ((kind = 'title_group') = (title_id is not null))
);

-- Members of DIRECT chats only (group membership comes from profiles.title_id)
create table public.conversation_members (
  conversation_id  uuid references public.conversations (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete cascade,
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

-- Per person, per chat: pinned, muted, and how far they've read (drives unread counts and "seen")
create table public.conversation_settings (
  conversation_id  uuid references public.conversations (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete cascade,
  is_pinned        boolean not null default false,
  is_muted         boolean not null default false,
  last_read_at     timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid not null references public.profiles (id) on delete cascade,
  body             text not null default '' check (char_length(body) <= 4000),
  reply_to_id      uuid references public.messages (id) on delete set null,
  created_at       timestamptz not null default now(),
  edited_at        timestamptz,
  deleted_at       timestamptz                    -- "Message deleted" placeholder
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- Photos (up to 4), files (up to 4, 5 MB each) and one voice message per message
create table public.message_attachments (
  id            uuid primary key default gen_random_uuid(),
  message_id    uuid not null references public.messages (id) on delete cascade,
  kind          public.attachment_kind not null,
  storage_path  text not null,                    -- object in the `dm-attachments` bucket
  name          text not null check (char_length(name) <= 255),
  size_bytes    integer check (size_bytes >= 0),
  duration_sec  integer check (duration_sec between 0 and 120),   -- MAX_VOICE_SECONDS
  created_at    timestamptz not null default now()
);
create index message_attachments_message_idx on public.message_attachments (message_id);

create table public.message_reactions (
  message_id  uuid references public.messages (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete cascade,
  emoji       text not null check (char_length(emoji) <= 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table public.friend_invitations (
  id            uuid primary key default gen_random_uuid(),
  from_id       uuid not null references public.profiles (id) on delete cascade,
  to_id         uuid not null references public.profiles (id) on delete cascade,
  message       text check (char_length(message) <= 300),        -- MAX_INVITE_MESSAGE
  status        public.invitation_status not null default 'pending',
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  constraint friend_not_self check (from_id <> to_id)
);
-- At most one pending invitation between two people, whichever way it was sent
create unique index friend_invitations_one_pending
  on public.friend_invitations (least(from_id, to_id), greatest(from_id, to_id))
  where status = 'pending';
