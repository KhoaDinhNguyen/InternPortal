import type { InternshipPeriod } from "../internConfig/types";
import type { HourEntry, ReserveSummary, ReserveUse } from "./types";

/** `YYYY-MM-DD` key used to match entries to days */
export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** True for a real calendar day written as `YYYY-MM-DD` */
export function isDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(value + "T12:00:00Z");
  // Rejects impossible days such as 2026-02-30 (invalid, or rolled over into March)
  return !Number.isNaN(date.getTime()) && dateKey(date) === value;
}

/**
 * Returns the Monday–Friday date keys of the week containing `anchor`.
 * Dates are pinned to noon so the UTC conversion in `dateKey` never shifts a day.
 */
export function getWeekDates(anchor: Date) {
  const monday = new Date(anchor);
  const day = monday.getDay();
  monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1));
  monday.setHours(12, 0, 0, 0);

  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return dateKey(date);
  });
}

/** `anchor` moved by whole weeks (negative = back) */
export function shiftWeeks(anchor: Date, weeks: number) {
  const next = new Date(anchor);
  next.setDate(next.getDate() + weeks * 7);
  return next;
}

/** Formats a date key as e.g. "Jul 18" */
export function shortDate(key: string) {
  return new Date(key + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Formats a date key as e.g. "Jul 18, 2026" */
export function longDate(key: string) {
  return new Date(key + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** True when `date` falls inside the internship; an unset start or end leaves that side open */
export function isInPeriod(date: string, { startDate, endDate }: InternshipPeriod) {
  return (!startDate || date >= startDate) && (!endDate || date <= endDate);
}

/** "Sep 1, 2026 – Dec 19, 2026", "From Sep 1, 2026", "Until …", or null when neither date is set */
export function formatPeriod({ startDate, endDate }: InternshipPeriod) {
  if (startDate && endDate) return `${longDate(startDate)} – ${longDate(endDate)}`;
  if (startDate) return `From ${longDate(startDate)}`;
  if (endDate) return `Until ${longDate(endDate)}`;
  return null;
}

/** Day the log opens on: today, or the internship's last day once it has ended */
export function initialViewDate(period: InternshipPeriod, today: string) {
  return period.endDate && today > period.endDate ? period.endDate : today;
}

export function sumHours(entries: HourEntry[]) {
  return entries.reduce((s, e) => s + e.hours, 0);
}

/** Approved hours inside the internship — the only ones that count toward the requirements */
export function countedEntries(entries: HourEntry[], period: InternshipPeriod) {
  return entries.filter((e) => e.status === "approved" && isInPeriod(e.date, period));
}

/** Hours inside the internship still waiting for an admin */
export function pendingEntries(entries: HourEntry[], period: InternshipPeriod) {
  return entries.filter((e) => e.status === "pending" && isInPeriod(e.date, period));
}

/** Hours shown on the day bars: everything except rejected logs */
export function loggedEntries(entries: HourEntry[]) {
  return entries.filter((e) => e.status !== "rejected");
}

/** Rounds away float noise, e.g. 0.1 + 0.2 → 0.3 */
export function formatHours(hours: number) {
  return `${Math.round(hours * 100) / 100}h`;
}

/** Rounds to 2 decimals so sums of quarter hours don't drift (0.1 + 0.2 → 0.3) */
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Monday (`YYYY-MM-DD`) of the week a date key falls in */
export function weekStartOf(date: string) {
  return getWeekDates(new Date(date + "T12:00:00"))[0];
}

/** Adds up hours per week, keyed by each week's Monday */
function hoursByWeek(items: { date: string; hours: number }[]) {
  const totals: Record<string, number> = {};
  for (const { date, hours } of items) {
    const week = weekStartOf(date);
    totals[week] = round2((totals[week] ?? 0) + hours);
  }
  return totals;
}

/**
 * The reserve, from approved hours inside the internship (`counted`) and what has been used:
 * - Each week earns whatever its approved + reserved hours exceed the weekly requirement by.
 *   Counting the reserved hours too means that if a filled week later gets more hours
 *   approved, the reserved hours it no longer needs flow back into the reserve.
 * - The balance is everything earned minus everything used (never below 0, e.g. after an
 *   admin raises the weekly requirement).
 * No weekly requirement (0) means there is nothing to go over, so nothing is reserved.
 */
export function reserveSummary(counted: HourEntry[], uses: ReserveUse[], weeklyHours: number): ReserveSummary {
  const approvedByWeek = hoursByWeek(counted);
  const usedByWeek = hoursByWeek(uses.map((u) => ({ date: u.weekStart, hours: u.hours })));
  const weeks = new Set([...Object.keys(approvedByWeek), ...Object.keys(usedByWeek)]);

  let earned = 0;
  if (weeklyHours > 0) {
    for (const week of weeks) earned += Math.max(0, (approvedByWeek[week] ?? 0) + (usedByWeek[week] ?? 0) - weeklyHours);
  }
  const used = uses.reduce((s, u) => s + u.hours, 0);

  return { balance: Math.max(0, round2(earned - used)), earned: round2(earned), used: round2(used), usedByWeek };
}

/** How many reserved hours a week can take: what it is short of the requirement, up to the balance */
export function reserveFillable(weekApproved: number, weekReserved: number, weeklyHours: number, balance: number) {
  return round2(Math.max(0, Math.min(balance, weeklyHours - weekApproved - weekReserved)));
}
