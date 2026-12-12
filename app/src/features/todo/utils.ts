import type { Ticket } from "../tickets/types";
import type { Todo } from "./types";

/**
 * Open tickets someone claimed or was assigned, as Team To-Do tasks:
 * - Claimed: the intern's own task
 * - Assigned: delegated from the admin / Intern Leader who assigned it
 *
 * The signed-in user's id (`myId`) maps to their own name (`myName`), so their tickets count
 * under "Mine".
 */
export function ticketTodos(tickets: Ticket[], myId: string, myName: string): Todo[] {
  const nameOf = (id: string | undefined, name: string | undefined) => (id && id === myId ? myName : name || "Someone");

  return tickets
    .filter((t) => t.status === "open" && t.assigneeId)
    .map((t) => {
      const assignee = nameOf(t.assigneeId, t.assigneeName);
      const author = t.assignedById ? nameOf(t.assignedById, t.assignedByName) : assignee;
      return {
        id: `ticket-${t.id}`,
        ticketId: t.id,
        text: `Fix ticket: ${t.title}`,
        done: false,
        author,
        assignee,
        assigneeId: t.assigneeId,
        authorId: t.assignedById ?? t.assigneeId,
        priority: t.urgency,
        delegated: author !== assignee,
      };
    });
}
