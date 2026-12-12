import type { HourEntry, ReserveSummary, ReserveUse } from "../features/hoursLog/types";
import { countedEntries, reserveSummary } from "../features/hoursLog/utils";
import type { InternRequirements } from "../features/internConfig/types";
import type { Database } from "./database.types";

/**
 * Reserved hours: shared by the hours API (the user's own reserve) and the intern
 * configuration API (admins see each person's balance, read only). The server works the
 * balance out the same way (`reserve_summary`) before letting anyone spend it.
 */

type ReserveRow = Database["public"]["Tables"]["reserve_uses"]["Row"];
type RequestRow = Database["public"]["Tables"]["requests"]["Row"];

export const toReserveUse = (u: ReserveRow): ReserveUse => ({
  id: u.id,
  userId: u.user_id,
  weekStart: u.week_start,
  hours: Number(u.hours),
  usedAt: u.used_at,
});

/** An hour-log request row as an Hours Log entry */
export const toHourEntry = (r: RequestRow): HourEntry => ({
  id: r.id,
  status: r.status,
  ...(r.admin_note && { adminNote: r.admin_note }),
  date: r.work_date ?? "",
  project: r.project ?? "",
  description: r.description ?? "",
  hours: Number(r.hours ?? 0),
});

/** A user's reserve from their hour-log requests and reserve uses */
export function reserveFor(requests: RequestRow[], uses: ReserveRow[], requirements: InternRequirements): ReserveSummary {
  const entries = requests.filter((r) => r.type === "hours").map(toHourEntry);
  return reserveSummary(countedEntries(entries, requirements), uses.map(toReserveUse), requirements.weeklyHours);
}
