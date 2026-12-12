import type { NewTicket, Ticket, TicketAssignee, TicketCategory } from "../features/tickets/types";
import { isIntern } from "../features/login/utils";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

type TicketRow = Database["public"]["Tables"]["tickets"]["Row"];

/** A `tickets` row with the names the Tickets page shows */
function toTicket(t: TicketRow, people: Map<string, Person>): Ticket {
  return {
    id: t.id,
    authorId: t.author_id,
    authorName: nameOf(people, t.author_id),
    authorEmail: people.get(t.author_id)?.email ?? "",
    title: t.title,
    description: t.description,
    category: t.category as TicketCategory,
    urgency: t.urgency,
    status: t.status,
    createdAt: t.created_at,
    ...(t.assignee_id && { assigneeId: t.assignee_id, assigneeName: nameOf(people, t.assignee_id) }),
    ...(t.assigned_by && { assignedById: t.assigned_by, assignedByName: nameOf(people, t.assigned_by) }),
    ...(t.assigned_at && { assignedAt: t.assigned_at }),
    ...(t.resolved_at && { resolvedAt: t.resolved_at }),
    ...(t.resolved_by && { resolvedByName: nameOf(people, t.resolved_by) }),
    ...(t.resolution_note && { resolutionNote: t.resolution_note }),
  };
}

/** Runs a ticket RPC and returns the changed ticket */
async function viaRpc(call: PromiseLike<{ data: TicketRow | null; error: { message: string; code?: string } | null }>): Promise<Result<Ticket | null>> {
  const { data, error } = await call;
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Ticket not found", 404) };
  changed("tickets", "notifications");
  return { data: toTicket(data, await loadPeople()), error: null };
}

/** Any activated user can report an issue; a trigger notifies the rest of the team */
async function submitTicket(input: NewTicket): Promise<Result<Ticket | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };

  const title = input.title.trim();
  const description = input.description.trim();
  if (!title) return { data: null, error: fail("Give the issue a short title") };
  if (!description) return { data: null, error: fail("Describe what is going wrong") };

  const { data, error } = await supabaseClient
    .from("tickets")
    .insert({ author_id: meId, title, description, category: input.category, urgency: input.urgency })
    .select()
    .single();
  if (error) return { data: null, error: dbError(error) };
  changed("tickets");
  return { data: toTicket(data, await loadPeople()), error: null };
}

/** Tickets are shared with the whole team. Newest first. */
async function listTickets(): Promise<Result<Ticket[]>> {
  const [{ data, error }, people] = await Promise.all([
    supabaseClient.from("tickets").select("*").order("created_at", { ascending: false }),
    loadPeople(),
  ]);
  if (error) return { data: [], error: dbError(error) };
  return { data: (data ?? []).map((t) => toTicket(t, people)), error: null };
}

/** Interns and Intern Leaders tickets can be assigned to, sorted by name */
async function listAssignees(): Promise<Result<TicketAssignee[]>> {
  if (!(await myId())) return { data: [], error: NOT_SIGNED_IN };
  const people = await loadPeople();
  return {
    data: [...people.values()]
      .filter((p) => isIntern(p.role))
      .map((p) => ({ id: p.id, name: p.name, email: p.email }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    error: null,
  };
}

/** Interns only: take an unassigned open ticket */
const claimTicket = (id: string) => viaRpc(supabaseClient.rpc("claim_ticket", { p_id: id }));

/** Admins and Intern Leaders: give an open ticket to an intern (or move it) */
const assignTicket = (id: string, assigneeId: string) => viaRpc(supabaseClient.rpc("assign_ticket", { p_id: id, p_assignee: assigneeId }));

/** The assignee, an admin or an Intern Leader hands the ticket back */
const unclaimTicket = (id: string) => viaRpc(supabaseClient.rpc("unclaim_ticket", { p_id: id }));

/** The assignee closes it with a note on what's new after the fix */
const resolveTicket = (id: string, note: string) => viaRpc(supabaseClient.rpc("resolve_ticket", { p_id: id, p_note: note }));

export const ticketsApi = {
  submitTicket,
  listTickets,
  listAssignees,
  claimTicket,
  unclaimTicket,
  assignTicket,
  resolveTicket,
};
