import type { DmAttachment, DmConversation, DmMessage, DmUser, MessageReaction, SendOptions } from "../features/dms/types";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";
import { loadTitles } from "./titlesApi";

type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
type AttachmentRow = Database["public"]["Tables"]["message_attachments"]["Row"];
type ReactionRow = Database["public"]["Tables"]["message_reactions"]["Row"];

const BUCKET = "dm-attachments";

/** Messages loaded per chat (the newest ones) */
const MESSAGES_PER_CHAT = 200;

/** Signed links to attachments, reused for most of their hour */
const signed = new Map<string, { url: string; until: number }>();

async function attachmentUrls(paths: string[]) {
  const now = Date.now();
  const missing = [...new Set(paths)].filter((p) => (signed.get(p)?.until ?? 0) < now);
  if (missing.length) {
    const { data } = await supabaseClient.storage.from(BUCKET).createSignedUrls(missing, 3600);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) signed.set(item.path, { url: item.signedUrl, until: now + 50 * 60_000 });
    }
  }
  return (path: string) => signed.get(path)?.url ?? "";
}

/** Reactions on one message, grouped by emoji */
function groupReactions(rows: ReactionRow[]): MessageReaction[] | undefined {
  const byEmoji = new Map<string, string[]>();
  for (const r of rows) byEmoji.set(r.emoji, [...(byEmoji.get(r.emoji) ?? []), r.user_id]);
  const list = [...byEmoji].map(([emoji, userIds]) => ({ emoji, userIds, count: userIds.length }));
  return list.length ? list : undefined;
}

function toMessage(
  m: MessageRow,
  meId: string,
  senderName: string,
  attachments: AttachmentRow[],
  reactions: ReactionRow[],
  urlOf: (path: string) => string,
): DmMessage {
  const deleted = !!m.deleted_at;
  return {
    id: m.id,
    senderId: m.sender_id,
    senderName,
    contentType: "text",
    text: deleted ? "" : m.body,
    ...(!deleted &&
      attachments.length > 0 && {
        attachments: attachments.map(
          (a): DmAttachment => ({
            id: a.id,
            kind: a.kind,
            url: urlOf(a.storage_path),
            name: a.name,
            ...(a.duration_sec !== null && { durationSec: a.duration_sec }),
            ...(a.size_bytes !== null && { size: a.size_bytes }),
          }),
        ),
      }),
    ...(m.reply_to_id && { replyToMessageId: m.reply_to_id }),
    reactions: groupReactions(reactions),
    status: m.sender_id === meId ? "delivered" : "read",
    createdAt: m.created_at,
    ...(m.edited_at && { isEdited: true }),
    ...(deleted && { isDeleted: true }),
  };
}

/**
 * Every chat the signed-in user is in (their direct chats and their title's group chat),
 * with the newest messages, reactions, attachments, pin / mute and unread counts
 */
async function listConversations(): Promise<Result<DmConversation[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };

  const [convos, members, settings, people, titles] = await Promise.all([
    supabaseClient.from("conversations").select("*"),
    supabaseClient.from("conversation_members").select("*"),
    supabaseClient.from("conversation_settings").select("*").eq("user_id", meId),
    loadPeople(),
    loadTitles(),
  ]);
  if (convos.error) return { data: [], error: dbError(convos.error) };
  const ids = (convos.data ?? []).map((c) => c.id);
  if (ids.length === 0) return { data: [], error: null };

  const messages = await supabaseClient
    .from("messages")
    .select("*")
    .in("conversation_id", ids)
    .order("created_at", { ascending: false })
    .limit(MESSAGES_PER_CHAT * ids.length);
  if (messages.error) return { data: [], error: dbError(messages.error) };

  const messageIds = (messages.data ?? []).map((m) => m.id);
  const [attachments, reactions] = messageIds.length
    ? await Promise.all([
        supabaseClient.from("message_attachments").select("*").in("message_id", messageIds),
        supabaseClient.from("message_reactions").select("*").in("message_id", messageIds),
      ])
    : [{ data: [] as AttachmentRow[] }, { data: [] as ReactionRow[] }];
  const urlOf = await attachmentUrls((attachments.data ?? []).map((a) => a.storage_path));

  const me: DmUser = { id: meId, displayName: nameOf(people, meId, "You") };
  const settingsOf = new Map((settings.data ?? []).map((s) => [s.conversation_id, s]));

  const list = (convos.data ?? []).map((c): DmConversation => {
    const isGroup = c.kind === "title_group";
    const participantIds = isGroup
      ? [...people.values()].filter((p) => p.titleId === c.title_id && p.role !== null && p.role !== "admin").map((p) => p.id)
      : (members.data ?? []).filter((m) => m.conversation_id === c.id).map((m) => m.user_id);
    const participants: DmUser[] = [me, ...participantIds.filter((id) => id !== meId).map((id) => ({ id, displayName: nameOf(people, id) }))];

    const rows = (messages.data ?? [])
      .filter((m) => m.conversation_id === c.id)
      .slice(0, MESSAGES_PER_CHAT)
      .reverse();
    const own = settingsOf.get(c.id);
    const lastRead = own?.last_read_at ?? null;
    const unreadCount = rows.filter((m) => m.sender_id !== meId && !m.deleted_at && (!lastRead || m.created_at > lastRead)).length;

    return {
      id: c.id,
      type: isGroup ? "group" : "direct",
      ...(isGroup && { title: (c.title_id && titles.get(c.title_id)?.name) || "Group" }),
      participants,
      messages: rows.map((m) =>
        toMessage(
          m,
          meId,
          nameOf(people, m.sender_id),
          (attachments.data ?? []).filter((a) => a.message_id === m.id),
          (reactions.data ?? []).filter((r) => r.message_id === m.id),
          urlOf,
        ),
      ),
      unreadCount,
      ...(own?.is_pinned && { isPinned: true }),
      ...(own?.is_muted && { isMuted: true }),
      updatedAt: rows.at(-1)?.created_at ?? c.created_at,
    };
  });

  // A direct chat nobody has written in yet stays hidden until it's opened
  return { data: list.filter((c) => c.type === "group" || c.messages.length > 0), error: null };
}

/** The one-to-one chat with `otherId`, started if there isn't one yet. Resolves to its id. */
async function openDirect(otherId: string): Promise<Result<string | null>> {
  const { data, error } = await supabaseClient.rpc("open_direct_conversation", { p_other: otherId });
  if (error) return { data: null, error: dbError(error) };
  return { data, error: null };
}

/** Same chat with every member's display name, for a chat that has no messages yet */
async function getConversation(id: string): Promise<Result<DmConversation | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const [{ data: members }, people] = await Promise.all([supabaseClient.from("conversation_members").select("*").eq("conversation_id", id), loadPeople()]);
  const others = (members ?? []).filter((m) => m.user_id !== meId).map((m) => ({ id: m.user_id, displayName: nameOf(people, m.user_id) }));
  return {
    data: {
      id,
      type: "direct",
      participants: [{ id: meId, displayName: nameOf(people, meId, "You") }, ...others],
      messages: [],
      unreadCount: 0,
      updatedAt: new Date().toISOString(),
    },
    error: null,
  };
}

/** A file name safe for a storage path */
const safeName = (name: string) => name.replace(/[^\w.-]+/g, "_").slice(-120) || "file";

/**
 * Sends a message: the text row first (so attachments can point at it), then each file into
 * `dm-attachments/<chat id>/<message id>/`, then the attachment rows
 */
async function sendMessage(conversationId: string, messageId: string, text: string, opts?: SendOptions): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };

  const { error } = await supabaseClient.from("messages").insert({
    id: messageId,
    conversation_id: conversationId,
    sender_id: meId,
    body: text.trim(),
    reply_to_id: opts?.replyToMessageId ?? null,
  });
  if (error) return { data: null, error: dbError(error) };

  for (const a of opts?.attachments ?? []) {
    const blob = await (await fetch(a.url)).blob();
    const path = `${conversationId}/${messageId}/${crypto.randomUUID().slice(0, 8)}-${safeName(a.name)}`;
    const upload = await supabaseClient.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || undefined });
    if (upload.error) return { data: null, error: fail(`Couldn't upload ${a.name}: ${upload.error.message}`) };
    const row = await supabaseClient.from("message_attachments").insert({
      message_id: messageId,
      kind: a.kind,
      storage_path: path,
      name: a.name,
      size_bytes: a.size ?? blob.size,
      duration_sec: a.durationSec !== undefined ? Math.round(a.durationSec) : null,
    });
    if (row.error) return { data: null, error: dbError(row.error) };
  }

  await markRead(conversationId);
  changed("messages");
  return { data: null, error: null };
}

/** Adds or removes the signed-in user's reaction */
async function setReaction(messageId: string, emoji: string, on: boolean): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const { error } = on
    ? await supabaseClient.from("message_reactions").upsert({ message_id: messageId, user_id: meId, emoji })
    : await supabaseClient.from("message_reactions").delete().eq("message_id", messageId).eq("user_id", meId).eq("emoji", emoji);
  return { data: null, error: dbError(error) };
}

/** Pin / mute for the signed-in user only */
async function saveSettings(conversationId: string, patch: { isPinned?: boolean; isMuted?: boolean }): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const { error } = await supabaseClient.from("conversation_settings").upsert({
    conversation_id: conversationId,
    user_id: meId,
    ...(patch.isPinned !== undefined && { is_pinned: patch.isPinned }),
    ...(patch.isMuted !== undefined && { is_muted: patch.isMuted }),
  });
  return { data: null, error: dbError(error) };
}

/** Everything in the chat up to now counts as read */
async function markRead(conversationId: string): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const { error } = await supabaseClient
    .from("conversation_settings")
    .upsert({ conversation_id: conversationId, user_id: meId, last_read_at: new Date().toISOString() });
  return { data: null, error: dbError(error) };
}

export const dmsApi = { listConversations, openDirect, getConversation, sendMessage, setReaction, saveSettings, markRead };
