import type { FriendInvitation, Worker } from "../features/friends/types";
import { MAX_INVITE_MESSAGE } from "../features/friends/mockData";
import { connectionWith } from "../features/friends/utils";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";
import { loadTitles, titleNameIn } from "./titlesApi";
import type { Title } from "../features/titles/types";

type InvitationRow = Database["public"]["Tables"]["friend_invitations"]["Row"];

const toWorker = (id: string, people: Map<string, Person>, titles: Map<string, Title>): Worker => {
  const p = people.get(id);
  const title = p && p.role !== "admin" ? titleNameIn(titles, p.titleId) : "";
  return { id, name: p?.name ?? "Former member", email: p?.email ?? "", ...(title && { title }) };
};

const toInvitation = (i: InvitationRow, people: Map<string, Person>, titles: Map<string, Title>): FriendInvitation => ({
  id: i.id,
  from: toWorker(i.from_id, people, titles),
  to: toWorker(i.to_id, people, titles),
  ...(i.message && { message: i.message }),
  status: i.status,
  createdAt: i.created_at,
  ...(i.responded_at && { respondedAt: i.responded_at }),
});

async function invitationsOf(meId: string) {
  const [{ data, error }, people, titles] = await Promise.all([
    supabaseClient.from("friend_invitations").select("*").order("created_at", { ascending: false }),
    loadPeople(),
    loadTitles(),
  ]);
  return { rows: data ?? [], error, people, titles, meId };
}

/** Everyone the signed-in user could add (activated accounts with a name), sorted by name then email */
async function listWorkers(): Promise<Result<Worker[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  return {
    data: [...people.values()]
      .filter((p) => p.id !== meId && p.role !== null && p.hasProfile)
      .map((p) => toWorker(p.id, people, titles))
      .sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email)),
    error: null,
  };
}

/** Invitations the signed-in user sent or received (RLS), newest first */
async function listInvitations(): Promise<Result<FriendInvitation[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const { rows, error, people, titles } = await invitationsOf(meId);
  if (error) return { data: [], error: dbError(error) };
  return { data: rows.map((i) => toInvitation(i, people, titles)), error: null };
}

/** Sends a friend invitation to `toId`. The worker is required; the note is optional. */
async function sendInvitation(toId: string, message?: string): Promise<Result<FriendInvitation | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  if (!toId) return { data: null, error: fail("Choose who you want to add") };
  if (toId === meId) return { data: null, error: fail("You can't add yourself") };

  const { rows, people, titles } = await invitationsOf(meId);
  const to = people.get(toId);
  if (!to || to.role === null) return { data: null, error: fail("That worker wasn't found", 404) };

  const note = message?.trim() ?? "";
  if (note.length > MAX_INVITE_MESSAGE) return { data: null, error: fail(`Keep the message under ${MAX_INVITE_MESSAGE} characters`) };

  const connection = connectionWith(
    toId,
    meId,
    rows.map((i) => toInvitation(i, people, titles)),
  );
  if (connection === "friend") return { data: null, error: fail(`You and ${to.name} are already friends`, 409) };
  if (connection === "sent") return { data: null, error: fail(`You already invited ${to.name}`, 409) };
  if (connection === "received") return { data: null, error: fail(`${to.name} already invited you — accept it from your invitations`, 409) };

  const { data, error } = await supabaseClient
    .from("friend_invitations")
    .insert({ from_id: meId, to_id: toId, message: note || null })
    .select()
    .single();
  if (error) return { data: null, error: dbError(error) };
  changed("invitations");
  return { data: toInvitation(data, people, titles), error: null };
}

/** Recipient only (RLS): accept or decline a pending invitation */
async function respondToInvitation(id: string, accept: boolean): Promise<Result<FriendInvitation | null>> {
  const { data, error } = await supabaseClient
    .from("friend_invitations")
    .update({ status: accept ? "accepted" : "declined", responded_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select()
    .maybeSingle();
  if (error) return { data: null, error: dbError(error) };
  if (!data) return { data: null, error: fail("Invitation not found or already answered", 404) };
  changed("invitations");
  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  return { data: toInvitation(data, people, titles), error: null };
}

export const friendsApi = { listWorkers, listInvitations, sendInvitation, respondToInvitation };
