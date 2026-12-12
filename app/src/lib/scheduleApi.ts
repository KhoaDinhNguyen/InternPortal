import { localDateKey } from "../features/availability/utils";
import type { EventAudience, EventInput, MyEvents, ScheduledEvent } from "../features/schedule/types";
import { eventError } from "../features/schedule/utils";
import { NOT_SIGNED_IN, dbError, fail, hhmm, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";
import { loadTitles, titleNameIn } from "./titlesApi";
import type { Title } from "../features/titles/types";

type MeetingTable = Database["public"]["Tables"]["meetings"];
/** A meeting as `select("*")` returns it: without the computed fields the type generator adds
 *  for the SQL helpers meeting_audience_ids(meetings) and meeting_when(meetings) */
type MeetingRow = Omit<MeetingTable["Row"], MeetingTable["ComputedFields"]>;

function toEvent(m: MeetingRow, invitees: string[], people: Map<string, Person>, titles: Map<string, Title>): ScheduledEvent {
  const audience: EventAudience =
    m.audience === "everyone"
      ? { kind: "everyone" }
      : m.audience === "title"
        ? { kind: "title", titleId: m.audience_title_id ?? "", titleName: titleNameIn(titles, m.audience_title_id) }
        : { kind: "people", people: invitees.map((id) => ({ id, name: nameOf(people, id) })) };
  return {
    id: m.id,
    title: m.title,
    date: m.meeting_date,
    start: hhmm(m.start_time),
    end: hhmm(m.end_time),
    ...(m.location && { location: m.location }),
    ...(m.description && { description: m.description }),
    audience,
    createdById: m.created_by,
    createdByName: nameOf(people, m.created_by),
    createdAt: m.created_at,
  };
}

/** The meetings the signed-in user can see (RLS decides), and whether they may add more */
async function listMyEvents(): Promise<Result<MyEvents>> {
  const meId = await myId();
  if (!meId) return { data: { events: [], canCreate: false }, error: NOT_SIGNED_IN };

  const [meetings, invitees, people, titles] = await Promise.all([
    supabaseClient.from("meetings").select("*").order("meeting_date").order("start_time"),
    supabaseClient.from("meeting_invitees").select("*"),
    loadPeople(),
    loadTitles(),
  ]);
  if (meetings.error) return { data: { events: [], canCreate: false }, error: dbError(meetings.error) };

  const byMeeting = new Map<string, string[]>();
  for (const i of invitees.data ?? []) byMeeting.set(i.meeting_id, [...(byMeeting.get(i.meeting_id) ?? []), i.user_id]);

  const me = people.get(meId);
  return {
    data: {
      events: (meetings.data ?? []).map((m) => toEvent(m, byMeeting.get(m.id) ?? [], people, titles)),
      canCreate: me?.role === "admin" || !!me?.canScheduleEvents,
    },
    error: null,
  };
}

/**
 * Admins and allowed users: adds a meeting. The server saves it with who's invited in one go
 * and notifies everyone invited (but the person adding it).
 */
async function createEvent(input: EventInput): Promise<Result<ScheduledEvent | null>> {
  const problem = eventError(input, localDateKey(new Date()));
  if (problem) return { data: null, error: fail(problem) };

  const { data, error } = await supabaseClient.rpc("create_meeting", {
    p_title: input.title.trim(),
    p_date: input.date,
    p_start: input.start,
    p_end: input.end,
    p_location: input.location?.trim() ?? "",
    p_description: input.description?.trim() ?? "",
    p_audience: input.audience.kind,
    p_title_id: input.audience.kind === "title" ? input.audience.titleId : undefined,
    p_user_ids: input.audience.kind === "people" ? [...new Set(input.audience.userIds)] : [],
  });
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Could not add the meeting") };
  changed("meetings", "notifications");

  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  const invitees = input.audience.kind === "people" ? input.audience.userIds : [];
  return { data: toEvent(data, invitees, people, titles), error: null };
}

/** The person who added it, or an admin: removes it and tells everyone invited */
async function cancelEvent(id: string): Promise<Result<null>> {
  const { error } = await supabaseClient.rpc("cancel_meeting", { p_id: id });
  if (error) return { data: null, error: dbError(error) };
  changed("meetings", "notifications");
  return { data: null, error: null };
}

export const scheduleApi = { listMyEvents, createEvent, cancelEvent };
