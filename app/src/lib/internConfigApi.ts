import { DEFAULT_INTERNSHIP_REQUIREMENT, DEFAULT_WEEKLY_REQUIREMENT } from "../features/hoursLog/mockData";
import { isDateKey } from "../features/hoursLog/utils";
import type { InternConfig, InternRequirements, InternRequirementsPatch } from "../features/internConfig/types";
import { logsHours } from "../features/login/utils";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople } from "./directory";
import { reserveFor } from "./hoursReserve";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";
import { loadTitles, titleNameIn } from "./titlesApi";

/** Upper bound for a weekly target, so a typo can't set e.g. 400h (same check in the table) */
export const MAX_WEEKLY_HOURS = 80;

/** Upper bound for a whole-internship target */
export const MAX_INTERNSHIP_HOURS = 2000;

export const DEFAULT_REQUIREMENTS: InternRequirements = {
  weeklyHours: DEFAULT_WEEKLY_REQUIREMENT,
  internshipHours: DEFAULT_INTERNSHIP_REQUIREMENT,
  startDate: null,
  endDate: null,
};

type RequirementsRow = Database["public"]["Tables"]["intern_requirements"]["Row"];

const toRequirements = (r: RequirementsRow | null | undefined): InternRequirements =>
  r
    ? { weeklyHours: Number(r.weekly_hours), internshipHours: Number(r.internship_hours), startDate: r.start_date, endDate: r.end_date }
    : DEFAULT_REQUIREMENTS;

const outOfRange = (value: number | undefined, max: number) => value !== undefined && (!Number.isFinite(value) || value < 0 || value > max);

const badDate = (value: string | null | undefined) => typeof value === "string" && !isDateKey(value);

async function isAdmin() {
  const meId = await myId();
  return !!meId && (await loadPeople()).get(meId)?.role === "admin";
}

/**
 * Admin only: every account that logs hours (interns, Intern Leaders, NorthStar) with their
 * targets, dates and reserved-hours balance, sorted by name
 */
async function listInterns(): Promise<Result<InternConfig[]>> {
  if (!(await isAdmin())) return { data: [], error: fail("Only admins can view intern configuration", 403) };

  const [people, titles, reqs, hours, uses] = await Promise.all([
    loadPeople(),
    loadTitles(),
    supabaseClient.from("intern_requirements").select("*"),
    supabaseClient.from("requests").select("*").eq("type", "hours").eq("status", "approved"),
    supabaseClient.from("reserve_uses").select("*"),
  ]);
  const failed = reqs.error ?? hours.error ?? uses.error;
  if (failed) return { data: [], error: dbError(failed) };

  const byUser = new Map((reqs.data ?? []).map((r) => [r.user_id, r]));
  const interns = [...people.values()]
    .filter((p) => logsHours(p.role))
    .map((p) => {
      const requirements = toRequirements(byUser.get(p.id));
      const reserve = reserveFor(
        (hours.data ?? []).filter((r) => r.user_id === p.id),
        (uses.data ?? []).filter((u) => u.user_id === p.id),
        requirements,
      );
      return {
        id: p.id,
        email: p.email,
        role: p.role ?? "intern",
        name: p.hasProfile ? p.name : "",
        title: titleNameIn(titles, p.titleId),
        department: p.department,
        ...requirements,
        // Worked out from their hours; admins can see it but not change it
        reservedHours: reserve.balance,
      };
    })
    .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));

  return { data: interns, error: null };
}

/**
 * Admin only: applies the same changes to one or many interns / NorthStar members. Fields left out of
 * `patch` keep each intern's current value. Resolves to each intern's new settings.
 */
async function updateInterns(userIds: string[], patch: InternRequirementsPatch): Promise<Result<Record<string, InternRequirements> | null>> {
  const meId = await myId();
  if (!meId || !(await isAdmin())) return { data: null, error: fail("Only admins can change intern configuration", 403) };
  if (userIds.length === 0) return { data: null, error: fail("Select at least one intern") };
  if (Object.values(patch).every((v) => v === undefined)) return { data: null, error: fail("Nothing to change") };
  if (outOfRange(patch.weeklyHours, MAX_WEEKLY_HOURS)) return { data: null, error: fail(`Weekly hours must be between 0 and ${MAX_WEEKLY_HOURS}`) };
  if (outOfRange(patch.internshipHours, MAX_INTERNSHIP_HOURS)) {
    return { data: null, error: fail(`Internship hours must be between 0 and ${MAX_INTERNSHIP_HOURS}`) };
  }
  if (badDate(patch.startDate) || badDate(patch.endDate)) return { data: null, error: fail("Enter a valid date") };

  const people = await loadPeople();
  if (userIds.some((id) => !logsHours(people.get(id)?.role))) {
    return { data: null, error: fail("Only interns and NorthStar members can be configured") };
  }

  const { data: current, error: readError } = await supabaseClient.from("intern_requirements").select("*").in("user_id", userIds);
  if (readError) return { data: null, error: dbError(readError) };
  const byUser = new Map((current ?? []).map((r) => [r.user_id, toRequirements(r)]));

  const updated: Record<string, InternRequirements> = {};
  for (const id of userIds) {
    const next = { ...(byUser.get(id) ?? DEFAULT_REQUIREMENTS) };
    // Field by field so an explicit `undefined` in the patch never wipes a value
    if (patch.weeklyHours !== undefined) next.weeklyHours = patch.weeklyHours;
    if (patch.internshipHours !== undefined) next.internshipHours = patch.internshipHours;
    if (patch.startDate !== undefined) next.startDate = patch.startDate;
    if (patch.endDate !== undefined) next.endDate = patch.endDate;

    // Per intern: setting only one date must still fit the other one they already have
    if (next.startDate && next.endDate && next.endDate < next.startDate) {
      return {
        data: null,
        error: fail(
          userIds.length === 1
            ? "The end date must be on or after the start date"
            : "The end date must be on or after the start date for every selected intern",
        ),
      };
    }
    updated[id] = next;
  }

  const { error } = await supabaseClient.from("intern_requirements").upsert(
    userIds.map((id) => ({
      user_id: id,
      weekly_hours: updated[id].weeklyHours,
      internship_hours: updated[id].internshipHours,
      start_date: updated[id].startDate,
      end_date: updated[id].endDate,
      updated_by: meId,
    })),
  );
  if (error) return { data: null, error: dbError(error) };
  changed("requirements");
  return { data: updated, error: null };
}

/** The signed-in user's own targets and internship dates (defaults when an admin hasn't set them) */
async function getMyRequirements(): Promise<Result<InternRequirements>> {
  const meId = await myId();
  if (!meId) return { data: DEFAULT_REQUIREMENTS, error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient.from("intern_requirements").select("*").eq("user_id", meId).maybeSingle();
  if (error) return { data: DEFAULT_REQUIREMENTS, error: dbError(error) };
  return { data: toRequirements(data), error: null };
}

export const internConfigApi = { listInterns, updateInterns, getMyRequirements };
