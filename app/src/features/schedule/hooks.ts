import { useEffect, useState } from "react";
import { subscribe } from "../../lib/live";
import { scheduleApi } from "../../lib/scheduleApi";
import type { AuthError } from "../../lib/supabase.types";
import { localDateKey, withStart } from "../availability/utils";
import type { AudienceKind, EventInput, ScheduledEvent } from "./types";

/**
 * Events and meetings the signed-in user can see, and whether they may add more.
 * Lives in the portal layout so the dashboard calendar shows them on every page.
 * Actions resolve to an error message, or null when they went through.
 */
export function useScheduledEvents() {
  const [events, setEvents] = useState<ScheduledEvent[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [loading, setLoading] = useState(true);

  function load() {
    return scheduleApi.listMyEvents().then(({ data }) => {
      setEvents(data.events);
      setCanCreate(data.canCreate);
      setLoading(false);
    });
  }

  useEffect(() => {
    load();
    // A new event from someone else (possibly in another tab) shows up right away
    return subscribe("meetings", load);
  }, []);

  const run = async (call: Promise<{ error: AuthError | null }>, fallback: string) => {
    const { error } = await call;
    return error ? error.message || fallback : null;
  };

  return {
    events,
    canCreate,
    loading,
    create: (input: EventInput) => run(scheduleApi.createEvent(input), "Could not add the meeting"),
    cancel: (id: string) => run(scheduleApi.cancelEvent(id), "Could not cancel the meeting"),
  };
}

export type ScheduleStore = ReturnType<typeof useScheduledEvents>;

/**
 * Fields of the new meeting form. `invite` (from people picked in the
 * availability grid) starts it with those people invited.
 */
export function useEventForm(invite: string[]) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(localDateKey(new Date()));
  const [time, setTime] = useState({ start: "10:00", end: "11:00" });
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [audienceKind, setAudienceKind] = useState<AudienceKind>(invite.length ? "people" : "everyone");
  const [titleId, setTitleId] = useState("");
  const [userIds, setUserIds] = useState<string[]>(invite);

  const audience: EventInput["audience"] =
    audienceKind === "everyone" ? { kind: "everyone" } : audienceKind === "title" ? { kind: "title", titleId } : { kind: "people", userIds };

  return {
    title, setTitle,
    date, setDate,
    time,
    setStart: (start: string) => setTime((t) => withStart(t, start)),
    setEnd: (end: string) => setTime((t) => ({ ...t, end })),
    location, setLocation,
    description, setDescription,
    audienceKind, setAudienceKind,
    titleId, setTitleId,
    userIds,
    togglePerson: (id: string) => setUserIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])),
    audience,
    input: (): EventInput => ({ title, date, ...time, location, description, audience }),
  };
}

export type EventForm = ReturnType<typeof useEventForm>;
