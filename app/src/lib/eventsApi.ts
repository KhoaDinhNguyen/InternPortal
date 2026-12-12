import type { EventContact, EventDraft, PortalEvent } from "../features/events/types";
import { cleanDraft, eventError } from "../features/events/utils";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result, toJson } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

type EventRow = Database["public"]["Tables"]["portal_events"]["Row"];
type ContactRow = Database["public"]["Tables"]["event_contacts"]["Row"];

const toEvent = (e: EventRow, contacts: ContactRow[], people: Map<string, Person>): PortalEvent => ({
  id: e.id,
  title: e.title,
  description: e.description,
  contacts: contacts
    .filter((c) => c.event_id === e.id)
    .sort((a, b) => a.position - b.position)
    .map((c): EventContact => ({ id: c.id, name: c.name, role: c.role, email: c.email, phone: c.phone })),
  status: e.status,
  createdAt: e.created_at,
  createdByName: nameOf(people, e.created_by, "Admin"),
  ...(e.updated_at !== e.created_at && { updatedAt: e.updated_at }),
  ...(e.ended_at && { endedAt: e.ended_at }),
});

async function loadEvents(ids?: string[]): Promise<Result<PortalEvent[]>> {
  let events = supabaseClient.from("portal_events").select("*").order("created_at", { ascending: false });
  let contacts = supabaseClient.from("event_contacts").select("*");
  if (ids) {
    events = events.in("id", ids);
    contacts = contacts.in("event_id", ids);
  }
  const [e, c, people] = await Promise.all([events, contacts, loadPeople()]);
  if (e.error) return { data: [], error: dbError(e.error) };
  return { data: (e.data ?? []).map((row) => toEvent(row, c.data ?? [], people)), error: null };
}

/** Events in the list: admins get every event, everyone else the in-progress ones. Newest first. */
async function listEvents(): Promise<Result<PortalEvent[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const isAdmin = (await loadPeople()).get(meId)?.role === "admin";
  const { data, error } = await loadEvents();
  return { data: isAdmin ? data : data.filter((e) => e.status === "in_progress"), error };
}

/** One event's details, for any signed-in user */
async function getEvent(id: string): Promise<Result<PortalEvent | null>> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { data: null, error: fail("This event doesn't exist", 404) };
  const { data, error } = await loadEvents([id]);
  if (error) return { data: null, error };
  return data[0] ? { data: data[0], error: null } : { data: null, error: fail("This event doesn't exist", 404) };
}

/** The draft as the RPCs take it */
function rpcArgs(draft: EventDraft) {
  const clean = cleanDraft(draft);
  return {
    p_title: clean.title,
    p_description: clean.description,
    p_contacts: toJson(clean.contacts.map(({ name, role, email, phone }) => ({ name, role, email, phone }))),
  };
}

/** Runs an event RPC and returns the event with its contacts */
async function afterRpc(result: { data: EventRow | null; error: { message: string; code?: string } | null }): Promise<Result<PortalEvent | null>> {
  if (result.error || !result.data) return { data: null, error: dbError(result.error) ?? fail("Event not found", 404) };
  changed("portalEvents", "notifications");
  return getEvent(result.data.id);
}

/** Admin only: creates an event; the server tells every other user about it */
async function createEvent(draft: EventDraft): Promise<Result<PortalEvent | null>> {
  const problem = eventError(draft);
  if (problem) return { data: null, error: fail(problem) };
  return afterRpc(await supabaseClient.rpc("create_portal_event", rpcArgs(draft)));
}

/** Admin only: edits an in-progress event (its contacts are replaced) */
async function updateEvent(id: string, draft: EventDraft): Promise<Result<PortalEvent | null>> {
  const problem = eventError(draft);
  if (problem) return { data: null, error: fail(problem) };
  return afterRpc(await supabaseClient.rpc("update_portal_event", { p_id: id, ...rpcArgs(draft) }));
}

/** Admin only: ends an event, taking it off everyone else's Events list (its page still opens) */
async function endEvent(id: string): Promise<Result<PortalEvent | null>> {
  return afterRpc(await supabaseClient.rpc("end_portal_event", { p_id: id }));
}

export const eventsApi = { listEvents, getEvent, createEvent, updateEvent, endEvent };
