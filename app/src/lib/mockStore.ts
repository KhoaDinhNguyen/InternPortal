/**
 * localStorage-backed lists shared by the mock APIs (requests, tickets).
 * Stand-in for real tables until Supabase is connected.
 */

/** In-app notices for every user; read by `requestsApi.listNotifications` */
export const NOTIFICATIONS_KEY = "mock-notifications";

/**
 * Every request an admin reviews (profile updates and hour logs).
 * The key predates hour logs; it is kept so existing profile requests survive.
 */
export const REQUESTS_KEY = "mock-profile-requests";

/** Admin-managed titles (the key that groups users); read by the auth mock and `titlesApi` */
export const TITLES_KEY = "mock-titles";

/** One group chat per title */
export const GROUP_CHATS_KEY = "mock-group-chats";

/**
 * Admin-editable award form templates. "-v2" since templates gained variables and lost
 * their titles; anything saved in the old shape is left behind and the seed is used instead.
 */
export const FORMS_KEY = "mock-forms-v2";

/** Award forms sent to individual users (each keeps a copy of its template); never deleted */
export const FORM_ASSIGNMENTS_KEY = "mock-form-assignments";

/** Priority tasks, in progress and history */
export const PRIORITY_TASKS_KEY = "mock-priority-tasks";

/** Each user's weekly availability and date exceptions */
export const AVAILABILITY_KEY = "mock-availability";

/** Reserved hours users have moved into short weeks (Hours Log) */
export const RESERVE_USES_KEY = "mock-reserve-uses";

/** Meetings added on the Schedule page (the key predates meetings-only) */
export const EVENTS_KEY = "mock-events";

/** Company-wide events (Events page), broadcast to every user; not Schedule meetings */
export const PORTAL_EVENTS_KEY = "mock-portal-events";

/** Dashboard announcements, each with who can see it */
export const ANNOUNCEMENTS_KEY = "mock-announcements";

/** Each user's notification settings, keyed by user id */
export const NOTIFICATION_SETTINGS_KEY = "mock-notification-settings";

/**
 * Full bank account numbers, kept apart from profiles and requests (stand-in for Supabase
 * Vault, which encrypts them). Only `paymentVault.ts` and `paymentsApi.ts` read it.
 */
export const BANK_VAULT_KEY = "mock-bank-vault";

/** Who revealed whose full account number, and when (admins' "Reveal" button) */
export const PAYMENT_ACCESS_LOG_KEY = "mock-payment-access-log";

/** Ids of the users who have finished or closed the dashboard walkthrough */
export const TOUR_SEEN_KEY = "mock-tour-seen";

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

/** Returns `fallback` (default: empty) until something has been written under `key` */
export function readList<T>(key: string, fallback: T[] = []): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // storage unavailable — changes are lost on reload
  }
  listeners.get(key)?.forEach((listener) => listener());
}

/**
 * Calls `listener` whenever `key` is written, in this tab or another one
 * (stand-in for Supabase realtime). Returns the unsubscribe function.
 */
export function subscribe(key: string, listener: Listener): () => void {
  const forKey = listeners.get(key) ?? new Set<Listener>();
  forKey.add(listener);
  listeners.set(key, forKey);

  const onStorage = (e: StorageEvent) => {
    if (e.key === key) listener();
  };
  window.addEventListener("storage", onStorage);

  return () => {
    forKey.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
