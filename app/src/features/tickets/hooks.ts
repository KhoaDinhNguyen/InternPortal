import { useEffect, useState } from "react";
import { subscribe } from "../../lib/live";
import { ticketsApi } from "../../lib/ticketsApi";
import type { AuthError } from "../../lib/supabase.types";
import type { NewTicket, Ticket, TicketAssignee } from "./types";

/** Team-wide ticket list; lives in the portal layout so the sidebar can show the open count */
export function useTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [assignees, setAssignees] = useState<TicketAssignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      ticketsApi.listTickets().then(({ data, error }) => {
        setTickets(data);
        setError(error?.message ?? "");
        setLoading(false);
      });

    load();
    ticketsApi.listAssignees().then(({ data }) => setAssignees(data));
    // Another intern may claim or resolve a ticket, possibly in another tab
    return subscribe("tickets", load);
  }, []);

  /** Swaps in the updated ticket, or shows why the change failed. Returns true on success. */
  function applyUpdate({ data, error }: { data: Ticket | null; error: AuthError | null }, fallback: string) {
    if (error || !data) {
      setError(error?.message ?? fallback);
      return false;
    }

    setError("");
    setTickets((ts) => ts.map((t) => (t.id === data.id ? data : t)));
    return true;
  }

  /** Returns true when the ticket was created */
  async function submit(input: NewTicket) {
    const { data, error } = await ticketsApi.submitTicket(input);
    if (error || !data) {
      setError(error?.message ?? "Could not submit the ticket");
      return false;
    }

    setError("");
    setTickets((ts) => [data, ...ts]);
    return true;
  }

  /** Interns: take an unassigned ticket. Returns true when saved. */
  async function claim(id: string) {
    return applyUpdate(await ticketsApi.claimTicket(id), "Could not claim the ticket");
  }

  /** The assignee hands it back, or an admin / Intern Leader unassigns it. Returns true when saved. */
  async function unclaim(id: string) {
    return applyUpdate(await ticketsApi.unclaimTicket(id), "Could not unclaim the ticket");
  }

  /** Admins and Intern Leaders: give the ticket to an intern. Returns true when saved. */
  async function assign(id: string, assigneeId: string) {
    return applyUpdate(await ticketsApi.assignTicket(id, assigneeId), "Could not assign the ticket");
  }

  /** The assignee only; `note` says what's new after the fix. Returns true when saved. */
  async function resolve(id: string, note: string) {
    return applyUpdate(await ticketsApi.resolveTicket(id, note), "Could not resolve the ticket");
  }

  const openCount = tickets.filter((t) => t.status === "open").length;

  return { tickets, assignees, loading, error, openCount, submit, claim, unclaim, assign, resolve };
}

export type TicketStore = ReturnType<typeof useTickets>;
