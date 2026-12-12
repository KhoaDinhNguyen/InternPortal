import type { PersonAvailability } from "../availability/types";
import { coversRange, dayAvailability, formatTime, isDateKey, isTime, toMinutes, weekdayOf } from "../availability/utils";
import type { CalendarEvent } from "../calendar/types";
import { MAX_EVENT_DESCRIPTION, MAX_EVENT_LOCATION, MAX_EVENT_TITLE, MAX_NAMES_SHOWN, MEETING_COLOR } from "./mockData";
import type { EventAudience, EventInput, ScheduledEvent, ScheduleTab, TeamOption } from "./types";

export const scheduleTabId = (tab: ScheduleTab) => `schedule-tab-${tab}`;
export const schedulePanelId = (tab: ScheduleTab) => `schedule-panel-${tab}`;

/** `?tab=availability` opens the second tab; anything else the first */
export const tabFromParam = (value: string | null): ScheduleTab => (value === "availability" ? "availability" : "schedule");

/** Why the event can't be saved, or null when it's fine */
export function eventError(input: EventInput, today: string): string | null {
  const title = input.title.trim();
  if (!title) return "Give it a title";
  if (title.length > MAX_EVENT_TITLE) return `Keep the title under ${MAX_EVENT_TITLE} characters`;
  if (!isDateKey(input.date)) return "Pick a date";
  if (input.date < today) return "Pick today or a later date";
  if (!isTime(input.start) || !isTime(input.end)) return "Pick a start and end time";
  if (toMinutes(input.end) <= toMinutes(input.start)) return "End time must be after the start time";
  if ((input.location ?? "").trim().length > MAX_EVENT_LOCATION) return `Keep the location under ${MAX_EVENT_LOCATION} characters`;
  if ((input.description ?? "").trim().length > MAX_EVENT_DESCRIPTION) return `Keep the details under ${MAX_EVENT_DESCRIPTION} characters`;
  if (input.audience.kind === "title" && !input.audience.titleId) return "Choose a team";
  if (input.audience.kind === "people" && input.audience.userIds.length === 0) return "Choose who's invited";
  return null;
}

/** Whether `userId` (with `titleId`) is invited to the event */
export function isInvited(event: Pick<ScheduledEvent, "audience">, userId: string, titleId: string | null) {
  const { audience } = event;
  if (audience.kind === "everyone") return true;
  if (audience.kind === "title") return audience.titleId === titleId;
  return audience.people.some((p) => p.id === userId);
}

/** "Everyone", "Intern-2027 team", "Alex Kim, Maya R." or "Alex Kim and 3 others" */
export function audienceLabel(audience: EventAudience) {
  if (audience.kind === "everyone") return "Everyone";
  if (audience.kind === "title") return `${audience.titleName} team`;
  const names = audience.people.map((p) => p.name);
  return names.length <= 2 ? names.join(", ") : `${names[0]} and ${names.length - 1} others`;
}

/** "9:00 AM – 10:30 AM" */
export const eventTime = (e: Pick<ScheduledEvent, "start" | "end">) => `${formatTime(e.start)} – ${formatTime(e.end)}`;

/** Events from `today` on, soonest first */
export function upcomingEvents(events: ScheduledEvent[], today: string) {
  return events
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || toMinutes(a.start) - toMinutes(b.start));
}

/** Scheduled meetings as dashboard-calendar entries (they open the Schedule page instead of being removed there) */
export function toCalendarEvents(events: ScheduledEvent[]): CalendarEvent[] {
  return events.map((e) => {
    const [year, month, day] = e.date.split("-").map(Number);
    return {
      id: `event-${e.id}`,
      day,
      month: month - 1,
      year,
      title: `Meeting: ${e.title} — ${formatTime(e.start)}`,
      color: MEETING_COLOR,
      scheduledId: e.id,
    };
  });
}

/** The people an audience covers, from the team list */
export function audiencePeople(audience: EventInput["audience"], people: PersonAvailability[]) {
  if (audience.kind === "everyone") return people;
  if (audience.kind === "title") return people.filter((p) => p.titleId === audience.titleId);
  return people.filter((p) => audience.userIds.includes(p.userId));
}

/** Who among `people` isn't available for the whole slot on that date */
export function unavailablePeople(people: PersonAvailability[], date: string, start: string, end: string) {
  if (!isDateKey(date) || toMinutes(end) <= toMinutes(start)) return [];
  return people.filter((p) => !coversRange(dayAvailability(p, date).ranges, { start, end }));
}

/** "Maya R., Sam Lee and 2 more" */
export function nameList(names: string[]) {
  if (names.length <= MAX_NAMES_SHOWN) return names.join(", ");
  return `${names.slice(0, MAX_NAMES_SHOWN).join(", ")} and ${names.length - MAX_NAMES_SHOWN} more`;
}

/** Teams (titles) that have members, sorted by name; admins aren't a team */
export function teamOptions(people: PersonAvailability[]): TeamOption[] {
  const teams = new Map<string, string>();
  people.forEach((p) => p.titleId && teams.set(p.titleId, p.titleName));
  return [...teams].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** "Mon", "Dec" and 7 for the date block in the event list */
export function dateBlock(key: string) {
  const [, month, day] = key.split("-").map(Number);
  const monthName = new Date(2000, month - 1, 1).toLocaleDateString("en-US", { month: "short" });
  return { weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][weekdayOf(key)], month: monthName, day };
}
