import type { IconName } from "@icons/Icon";

/** A page in the sidebar (and in search results) */
export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  /** Which count from the layout to show as a badge */
  badge?: "unreadMessages" | "openTickets" | "pendingRequests";
}

/**
 * Portal pages in sidebar order. Admins don't log hours or get award forms, and reach
 * Request History from the admin links instead; Tickets stays last.
 */
export function portalPages(isAdmin: boolean): NavItem[] {
  return [
    { to: "/", label: "Dashboard", icon: "dashboard" },
    { to: "/messages", label: "Direct Messages", icon: "messages", badge: "unreadMessages" },
    ...(isAdmin ? [] : [{ to: "/hours", label: "Hours Log", icon: "hours" } as NavItem]),
    { to: "/schedule", label: "Schedule", icon: "schedule" },
    { to: "/events", label: "Events", icon: "events" },
    { to: "/organization", label: "Organization/Team", icon: "team" },
    ...(isAdmin ? [] : [{ to: "/history", label: "Request History", icon: "history", badge: "pendingRequests" } as NavItem]),
    ...(isAdmin ? [] : [{ to: "/forms", label: "Forms", icon: "forms" } as NavItem]),
    { to: "/tickets", label: "Tickets", icon: "tickets", badge: "openTickets" },
  ];
}

/** Admin-only pages, under the "Admin" heading */
export const ADMIN_PAGES: NavItem[] = [
  { to: "/admin", label: "Users", icon: "admin" },
  { to: "/history", label: "Request History", icon: "history", badge: "pendingRequests" },
  { to: "/priority-tasks", label: "Priority Tasks", icon: "priority" },
  { to: "/org-config", label: "Org Setup", icon: "orgSetup" },
  { to: "/forms-config", label: "Forms Config", icon: "forms" },
  { to: "/forms-assign", label: "Assign Forms", icon: "send" },
  { to: "/hours-config", label: "Hours Setup", icon: "hoursSetup" },
];

/**
 * Pages people open now and then rather than every day. The sidebar keeps them in a "More"
 * dropdown right after Events that can be folded away (see `useMoreGroup`).
 */
export const MORE_PAGES = ["/organization", "/history", "/forms", "/tickets"];

/** A "More" page, or a page under one (e.g. a form at /forms/:id) */
export const isMorePage = (path: string) => MORE_PAGES.some((p) => path === p || path.startsWith(`${p}/`));

/** The sidebar's pages in the order it shows them: everyday pages, the "More" group, then the admin pages */
export function sidebarSections(isAdmin: boolean) {
  const pages = portalPages(isAdmin);
  return {
    main: pages.filter((p) => !isMorePage(p.to)),
    admin: isAdmin ? ADMIN_PAGES : [],
    more: pages.filter((p) => isMorePage(p.to)),
  };
}
