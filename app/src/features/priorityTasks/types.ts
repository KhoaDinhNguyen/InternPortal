/** In progress = shown in red on the user's dashboard; closed / dismissed = history */
export type PriorityStatus = "in_progress" | "closed" | "dismissed";

/** Where a priority task's button leads: a portal page (e.g. a form) or an outside URL (e.g. a Google Form) */
export interface PriorityLink {
  kind: "internal" | "external";
  /** A portal path such as "/forms/assign-soc-2026-taylor" (a sent award form), or a full http(s) URL */
  target: string;
}

/** An urgent to-do an admin gives one user */
export interface PriorityTask {
  id: string;
  title: string;
  description?: string;
  link?: PriorityLink;
  userId: string;
  userName: string;
  userEmail: string;
  status: PriorityStatus;
  /** The user can close it from their dashboard (e.g. "Click the Quick tour button"); otherwise only an admin can */
  userCanClose?: boolean;
  createdAt: string;
  createdByName: string;
  updatedAt?: string;
  /** Set when closed or dismissed */
  closedAt?: string;
  closedByName?: string;
}

/** What the admin fills in to create or edit a priority task */
export interface PriorityTaskInput {
  title: string;
  userId: string;
  description?: string;
  link?: PriorityLink;
  /** Let the user close the task themselves */
  userCanClose?: boolean;
}

/** A portal page a priority task can link to */
export interface InternalPage {
  path: string;
  label: string;
}
