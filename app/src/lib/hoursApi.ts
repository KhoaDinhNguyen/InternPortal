import type { HourEntry, HourLog, ReserveUse } from "../features/hoursLog/types";
import { logsHours } from "../features/login/utils";
import { MAX_HOURS_PER_LOG } from "../features/hoursLog/mockData";
import { isDateKey } from "../features/hoursLog/utils";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import { loadPeople } from "./directory";
import { toHourEntry, toReserveUse } from "./hoursReserve";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

/** The signed-in user's id when their role logs hours, or the reason it doesn't */
async function hoursUser(): Promise<{ id: string } | { error: NonNullable<Result<null>["error"]> }> {
  const meId = await myId();
  if (!meId) return { error: NOT_SIGNED_IN };
  const people = await loadPeople();
  if (!logsHours(people.get(meId)?.role)) return { error: fail("Only interns and NorthStar log hours", 403) };
  return { id: meId };
}

/** The signed-in intern's / NorthStar's logged hours, every status, oldest first */
async function listMyHours(): Promise<Result<HourEntry[]>> {
  const me = await hoursUser();
  if ("error" in me) return { data: [], error: me.error };
  const { data, error } = await supabaseClient
    .from("requests")
    .select("*")
    .eq("user_id", me.id)
    .eq("type", "hours")
    .order("submitted_at");
  if (error) return { data: [], error: dbError(error) };
  return { data: (data ?? []).map(toHourEntry), error: null };
}

/**
 * Logs hours as an hour-log request. It stays pending (and doesn't count) until an admin
 * approves it in Request History. The server checks the internship dates and tells the admins.
 */
async function logHours(input: HourLog): Promise<Result<HourEntry | null>> {
  const description = input.description.trim();
  const project = input.project.trim();
  if (!description) return { data: null, error: fail("Describe what you worked on") };
  if (!project) return { data: null, error: fail("Pick a project") };
  if (!Number.isFinite(input.hours) || input.hours <= 0 || input.hours > MAX_HOURS_PER_LOG) {
    return { data: null, error: fail(`Hours must be more than 0 and at most ${MAX_HOURS_PER_LOG}`) };
  }
  if (!isDateKey(input.date)) return { data: null, error: fail("Pick a valid day") };

  const { data, error } = await supabaseClient.rpc("log_hours", {
    p_date: input.date,
    p_project: project,
    p_description: description,
    p_hours: input.hours,
  });
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Could not log hours") };
  changed("requests");
  return { data: toHourEntry(data), error: null };
}

/** The signed-in user's reserved-hours uses, oldest first */
async function listMyReserveUses(): Promise<Result<ReserveUse[]>> {
  const me = await hoursUser();
  if ("error" in me) return { data: [], error: me.error };
  const { data, error } = await supabaseClient.from("reserve_uses").select("*").eq("user_id", me.id).order("used_at");
  if (error) return { data: [], error: dbError(error) };
  return { data: (data ?? []).map(toReserveUse), error: null };
}

/**
 * Tops up one week from the signed-in user's reserve: as many hours as the week is short,
 * up to the balance. No approval: the reserved hours were approved when they were logged.
 */
async function applyReserve(weekStart: string): Promise<Result<ReserveUse | null>> {
  if (!isDateKey(weekStart)) return { data: null, error: fail("Pick a valid week") };
  const { data, error } = await supabaseClient.rpc("apply_reserve", { p_week_start: weekStart });
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Could not use reserved hours") };
  changed("reserve");
  return { data: toReserveUse(data), error: null };
}

export const hoursApi = { listMyHours, logHours, listMyReserveUses, applyReserve };
