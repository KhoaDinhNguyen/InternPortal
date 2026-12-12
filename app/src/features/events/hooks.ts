import { useEffect, useState } from "react";
import { eventsApi } from "../../lib/eventsApi";
import { subscribe } from "../../lib/live";
import type { AuthError } from "../../lib/supabase.types";
import type { EventDraft, PortalEvent } from "./types";

const run = async (call: Promise<{ error: AuthError | null }>, fallback: string) => {
  const { error } = await call;
  return error ? error.message || fallback : null;
};

/**
 * Events on the Events page (every event for admins, in-progress ones for everyone else)
 * and the admin actions; each action resolves to an error message, or null. Refreshes on changes.
 */
export function usePortalEvents() {
  const [events, setEvents] = useState<PortalEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () =>
      eventsApi.listEvents().then(({ data }) => {
        setEvents(data);
        setLoading(false);
      });
    load();
    return subscribe("portalEvents", load);
  }, []);

  return {
    events,
    loading,
    inProgress: events.filter((e) => e.status === "in_progress"),
    ended: events.filter((e) => e.status === "ended"),
    create: (draft: EventDraft) => run(eventsApi.createEvent(draft), "Could not create the event"),
    end: (id: string) => run(eventsApi.endEvent(id), "Could not end the event"),
  };
}

/** One event's details plus the admin actions; refreshes when events change */
export function useEventDetails(id: string) {
  const [state, setState] = useState<{ event: PortalEvent | null; error: string; loading: boolean }>({ event: null, error: "", loading: true });

  useEffect(() => {
    const load = () => eventsApi.getEvent(id).then(({ data, error }) => setState({ event: data, error: error?.message ?? "", loading: false }));
    load();
    return subscribe("portalEvents", load);
  }, [id]);

  return {
    ...state,
    update: (draft: EventDraft) => run(eventsApi.updateEvent(id, draft), "Could not save the event"),
    end: () => run(eventsApi.endEvent(id), "Could not end the event"),
  };
}
