/**
 * Someone running an event (a director or organiser). They may not have an account,
 * so their details are typed in rather than picked from the user list.
 */
export interface EventContact {
  id: string;
  name: string;
  /** e.g. "Event director" */
  role: string;
  email: string;
  phone: string;
}

/** In progress = shown to everyone on the Events page; ended = only admins still see it in the list */
export type PortalEventStatus = "in_progress" | "ended";

/** A company-wide event an admin broadcasts to every user (not a Schedule meeting) */
export interface PortalEvent {
  id: string;
  title: string;
  description: string;
  contacts: EventContact[];
  status: PortalEventStatus;
  createdAt: string;
  createdByName: string;
  updatedAt?: string;
  endedAt?: string;
}

/** What the admin fills in to create or edit an event */
export interface EventDraft {
  title: string;
  description: string;
  contacts: EventContact[];
}
