import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabaseClient } from "./supabaseClient";

/**
 * What a hook can listen to. A topic changes when this tab writes it (the APIs call `changed`)
 * or when Supabase Realtime reports a change to one of its tables (other tabs, other people).
 */
export type Topic =
  | "profiles"
  | "titles"
  | "messages"
  | "conversations"
  | "notifications"
  | "announcements"
  | "tickets"
  | "requests"
  | "reserve"
  | "requirements"
  | "priorityTasks"
  | "forms"
  | "formAssignments"
  | "meetings"
  | "portalEvents"
  | "availability"
  | "invitations"
  | "todos"
  | "calendar"
  | "quickLinks"
  | "quickDocs"
  | "settings";

/** Tables in the `supabase_realtime` publication, and the topic each one changes */
const REALTIME_TABLES: Record<string, Topic> = {
  profiles: "profiles",
  titles: "titles",
  messages: "messages",
  message_reactions: "messages",
  notifications: "notifications",
  announcements: "announcements",
  tickets: "tickets",
  requests: "requests",
  priority_tasks: "priorityTasks",
  form_assignments: "formAssignments",
  meetings: "meetings",
  portal_events: "portalEvents",
  friend_invitations: "invitations",
  todos: "todos",
};

type Listener = () => void;
const listeners = new Map<Topic, Set<Listener>>();
let channel: RealtimeChannel | null = null;
let listenerCount = 0;

// Several changes in a row (a write here plus its Realtime echo) reload each listener once
const pending = new Set<Listener>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function schedule(listener: Listener) {
  pending.add(listener);
  flushTimer ??= setTimeout(() => {
    flushTimer = null;
    const due = [...pending];
    pending.clear();
    due.forEach((l) => l());
  }, 60);
}

/** Tells every listener of these topics to reload; the APIs call it after a write */
export function changed(...topics: Topic[]) {
  for (const topic of topics) listeners.get(topic)?.forEach(schedule);
}

function openChannel() {
  let next = supabaseClient.channel("portal-live");
  for (const [table, topic] of Object.entries(REALTIME_TABLES)) {
    next = next.on("postgres_changes", { event: "*", schema: "public", table }, () => changed(topic));
  }
  channel = next.subscribe();
}

/**
 * Calls `listener` whenever one of `topics` changes, here or (for tables in the Realtime
 * publication) anywhere else. Returns the unsubscribe function, like the mock store did.
 */
export function subscribe(topics: Topic | Topic[], listener: Listener): () => void {
  const list = Array.isArray(topics) ? topics : [topics];
  for (const topic of list) {
    const set = listeners.get(topic) ?? new Set<Listener>();
    set.add(listener);
    listeners.set(topic, set);
  }
  listenerCount += 1;
  if (!channel) openChannel();

  return () => {
    for (const topic of list) listeners.get(topic)?.delete(listener);
    pending.delete(listener);
    listenerCount -= 1;
    if (listenerCount === 0) closeLive();
  };
}

/** Stops Realtime (on sign-out; `removeAllChannels` also drops it) */
export function closeLive() {
  if (channel) void supabaseClient.removeChannel(channel);
  channel = null;
}
