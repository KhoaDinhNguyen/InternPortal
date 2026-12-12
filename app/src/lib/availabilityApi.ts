import type { Availability, AvailabilityOverride, OverrideInput, PersonAvailability, TimeRange, WeekSchedule } from "../features/availability/types";
import { emptyWeek, isWeekSchedule, localDateKey, overrideError, sortRanges, weekErrors } from "../features/availability/utils";
import { NOT_SIGNED_IN, dbError, fail, fromJson, hhmm, myId, type Result, toJson } from "./db";
import type { Database } from "./database.types";
import { loadPeople } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";
import { loadTitles, titleNameIn } from "./titlesApi";

type RangeRow = Database["public"]["Tables"]["availability_ranges"]["Row"];
type OverrideRow = Database["public"]["Tables"]["availability_overrides"]["Row"];

/** One person's weekly rows as the app's 7-day schedule (index 0 = Sunday, like the table) */
function toWeek(rows: RangeRow[]): WeekSchedule {
  const week = emptyWeek();
  for (const r of rows) week[r.weekday]?.push({ start: hhmm(r.start_time), end: hhmm(r.end_time) });
  return week.map((day) => sortRanges(day));
}

const toOverride = (o: OverrideRow, note?: string): AvailabilityOverride => ({
  id: o.id,
  date: o.override_date,
  kind: o.kind,
  ranges: fromJson<TimeRange[]>(o.ranges),
  ...(note && { note }),
});

/** Every signed-in user (any role) manages their own availability */
async function getMyAvailability(): Promise<Result<Availability | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };

  const [ranges, overrides, notes] = await Promise.all([
    supabaseClient.from("availability_ranges").select("*").eq("user_id", meId),
    supabaseClient.from("availability_overrides").select("*").eq("user_id", meId).order("override_date"),
    supabaseClient.from("availability_override_notes").select("*"),
  ]);
  const failed = ranges.error ?? overrides.error;
  if (failed) return { data: null, error: dbError(failed) };

  const noteOf = new Map((notes.data ?? []).map((n) => [n.override_id, n.note]));
  const rows = ranges.data ?? [];
  return {
    data: {
      userId: meId,
      weekly: toWeek(rows),
      overrides: (overrides.data ?? []).map((o) => toOverride(o, noteOf.get(o.id))),
      updatedAt: rows.length ? rows.map((r) => r.created_at).sort().at(-1) ?? null : null,
    },
    error: null,
  };
}

/** Replaces the repeating weekly schedule (one server call, so it's all or nothing) */
async function saveWeekly(weekly: WeekSchedule): Promise<Result<Availability | null>> {
  if (!isWeekSchedule(weekly)) return { data: null, error: fail("Send hours for all 7 days") };
  const problems = Object.values(weekErrors(weekly));
  if (problems.length) return { data: null, error: fail(problems[0]) };

  const ranges = weekly.flatMap((day, weekday) => sortRanges(day).map((r) => ({ weekday, start: r.start, end: r.end })));
  const { error } = await supabaseClient.rpc("save_weekly_availability", { p_ranges: toJson(ranges) });
  if (error) return { data: null, error: dbError(error) };
  changed("availability");
  return getMyAvailability();
}

/** Adds an exception for a date; one already on that date is replaced */
async function saveOverride(input: OverrideInput): Promise<Result<AvailabilityOverride | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const problem = overrideError(input, localDateKey(new Date()));
  if (problem) return { data: null, error: fail(problem) };

  // Replacing: drop the old one (its note goes with it), then add the new one
  await supabaseClient.from("availability_overrides").delete().eq("user_id", meId).eq("override_date", input.date);
  const { data, error } = await supabaseClient
    .from("availability_overrides")
    .insert({
      user_id: meId,
      override_date: input.date,
      kind: input.kind,
      ranges: toJson(input.kind === "off" ? [] : sortRanges(input.ranges)),
    })
    .select()
    .single();
  if (error) return { data: null, error: dbError(error) };

  const note = input.note?.trim();
  if (note) {
    const { error: noteError } = await supabaseClient.from("availability_override_notes").insert({ override_id: data.id, user_id: meId, note });
    if (noteError) return { data: null, error: dbError(noteError) };
  }
  changed("availability");
  return { data: toOverride(data, note), error: null };
}

async function removeOverride(id: string): Promise<Result<null>> {
  const { data, error } = await supabaseClient.from("availability_overrides").delete().eq("id", id).select("id");
  if (error) return { data: null, error: dbError(error) };
  if (!data?.length) return { data: null, error: fail("Exception not found", 404) };
  changed("availability");
  return { data: null, error: null };
}

/**
 * Everyone's availability (activated accounts), sorted by name, so people can find a time
 * that works. Exception notes are a separate table only their owner can read.
 */
async function listTeamAvailability(): Promise<Result<PersonAvailability[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };

  const [people, titles, ranges, overrides, notes] = await Promise.all([
    loadPeople(),
    loadTitles(),
    supabaseClient.from("availability_ranges").select("*"),
    supabaseClient.from("availability_overrides").select("*").order("override_date"),
    supabaseClient.from("availability_override_notes").select("*"),
  ]);
  const failed = ranges.error ?? overrides.error;
  if (failed) return { data: [], error: dbError(failed) };

  const noteOf = new Map((notes.data ?? []).map((n) => [n.override_id, n.note]));
  return {
    data: [...people.values()]
      .filter((p) => p.role !== null)
      .map((p): PersonAvailability => {
        const isAdmin = p.role === "admin";
        return {
          userId: p.id,
          name: p.name,
          email: p.email,
          isAdmin,
          titleId: isAdmin ? null : p.titleId,
          titleName: isAdmin ? "Admins" : titleNameIn(titles, p.titleId) || "No title",
          isMe: p.id === meId,
          weekly: toWeek((ranges.data ?? []).filter((r) => r.user_id === p.id)),
          overrides: (overrides.data ?? []).filter((o) => o.user_id === p.id).map((o) => toOverride(o, noteOf.get(o.id))),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
    error: null,
  };
}

export const availabilityApi = { getMyAvailability, saveWeekly, saveOverride, removeOverride, listTeamAvailability };
