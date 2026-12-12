import { useAnnouncements } from "../features/announcements/hooks";
import type { Announcement } from "../features/announcements/types";
import { useCalendarEvents } from "../features/calendar/hooks";
import { useDmConversations } from "../features/dms/hooks/useConversation";
import { useAuth } from "../features/login/useAuth";
import { useHoursEntries } from "../features/hoursLog/hooks";
import { useDocs } from "../features/quickDocs/hooks";
import { useQuickLinks } from "../features/quickLinks/hooks";
import { useNotifications, usePendingRequestCount } from "../features/requests/hooks";
import { useScheduledEvents } from "../features/schedule/hooks";
import { toCalendarEvents } from "../features/schedule/utils";
import { useTickets } from "../features/tickets/hooks";
import { useTodos } from "../features/todo/hooks";
import { ticketTodos } from "../features/todo/utils";
import type { NotificationKind } from "../features/requests/types";

/** Announcement tag shown for each kind of pinned notice */
const NOTICE_TAGS: Record<NotificationKind, string> = {
  approved: "Approved",
  rejected: "Rejected",
  ticket: "Ticket",
  ticketClaimed: "Claimed",
  ticketAssigned: "Assigned",
  ticketUnclaimed: "Unclaimed",
  ticketResolved: "Resolved",
  hoursPending: "Hours Approval",
  formSubmitted: "Award Form",
  formAssigned: "Award Form",
  event: "Event",
  meeting: "Meeting",
  eventCancelled: "Cancelled",
  paymentChanged: "Security",
};

/** Where a notice's button leads, for kinds the user can act on */
const NOTICE_ACTIONS: Partial<Record<NotificationKind, { label: string; to: string }>> = {
  hoursPending: { label: "Review in Request History", to: "/history" },
  formSubmitted: { label: "Review in Request History", to: "/history" },
  event: { label: "View events", to: "/events" },
  meeting: { label: "View in Schedule", to: "/schedule" },
  paymentChanged: { label: "Review payment", to: "/profile?section=payment" },
};

/**
 * Creates every feature store the portal pages share.
 *
 * It lives in the layout (not in each page) so switching between Dashboard,
 * Messages, Hours and Organization keeps what the user typed, and so the
 * sidebar can show the unread message and open ticket counts.
 */
export function usePortalStores() {
  // Profile-request decisions and ticket alerts are pinned to the top of the announcements;
  // the admins' "hour logs waiting for approval" roll-up goes first of all
  const { notifications, dismiss } = useNotifications();
  const notices: Announcement[] = [
    ...notifications.filter((n) => n.kind === "hoursPending"),
    ...notifications.filter((n) => n.kind !== "hoursPending"),
  ].map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    date: new Date(n.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    tag: NOTICE_TAGS[n.kind],
    pinned: true,
    action: n.link ?? NOTICE_ACTIONS[n.kind],
  }));

  const { user } = useAuth();
  const signedIn = !!user;
  const myName = user ? user.profile?.name || user.email : null;
  const announcements = useAnnouncements(notices, dismiss);
  const tickets = useTickets();
  // Claimed and assigned tickets show up on the Team To-Do list until they're resolved
  const todos = useTodos(myName, ticketTodos(tickets.tickets, user?.id ?? "", myName ?? ""));
  // Events and meetings from the Schedule page appear on the calendar of everyone invited
  const schedule = useScheduledEvents();
  const calendar = useCalendarEvents(signedIn, toCalendarEvents(schedule.events));
  const docs = useDocs(signedIn);
  const quickLinks = useQuickLinks(signedIn);
  const hours = useHoursEntries();
  // Direct chats and the title's group chat; the Messages page opens on the most recent one
  const dms = useDmConversations(user?.id ?? null);

  // Request History badge
  const pendingRequests = usePendingRequestCount();

  return { announcements, todos, calendar, docs, quickLinks, hours, dms, tickets, pendingRequests };
}

export type PortalStores = ReturnType<typeof usePortalStores>;
