import EmptyState from "@components/EmptyState";
import SkeletonRows from "@components/Skeleton";
import { useState } from "react";
import Avatar from "@icons/Avatar";
import { cn } from "@lib/cn";
import { inputClass, sectionCardClass, toggleChipClass } from "@styles/ui";
import type { PersonAvailability } from "../types";
import { addDays, dayAvailability, formatShortRange, hasAvailability, intersectRanges, mondayOf, weekdayOf } from "../utils";

interface TeamAvailabilityProps {
  people: PersonAvailability[];
  loading: boolean;
  /** `YYYY-MM-DD` */
  today: string;
  /** The signed-in user's title: the grid opens on their team */
  myTitleId: string | null;
  /** People ticked in the grid (e.g. to schedule a meeting with) */
  selected: string[];
  onToggle: (userId: string) => void;
  onClearSelection: () => void;
  /** Shown in the toolbar while people are selected, e.g. "Schedule meeting with 3" */
  selectionAction?: React.ReactNode;
}

/** Team filter values besides a title id */
const EVERYONE = "everyone";
const ADMINS = "admins";

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayNumber = (key: string) => Number(key.slice(8));
const monthDay = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/**
 * Team availability for one week (Monday first), with exceptions applied:
 * - Filter by team (title), Admins or everyone, and by name
 * - One row per person; cells list their hours, tinted on exception days
 * - "Free for all" row: the time everyone selected (or everyone shown) shares each day
 * - Tick people to act on them together (the parent adds e.g. "Schedule meeting")
 */
export default function TeamAvailability({
  people,
  loading,
  today,
  myTitleId,
  selected,
  onToggle,
  onClearSelection,
  selectionAction,
}: TeamAvailabilityProps) {
  const [team, setTeam] = useState(myTitleId ?? EVERYONE);
  const [search, setSearch] = useState("");
  const [weekStart, setWeekStart] = useState(mondayOf(today));

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const teams = [...new Map(people.filter((p) => p.titleId).map((p) => [p.titleId as string, p.titleName])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );
  const q = search.trim().toLowerCase();
  const shown = people.filter(
    (p) =>
      (team === EVERYONE || (team === ADMINS ? p.isAdmin : p.titleId === team)) &&
      (!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)),
  );

  const selectedPeople = people.filter((p) => selected.includes(p.userId));
  const basis = selectedPeople.length >= 2 ? selectedPeople : shown;
  // Only people who set their hours count toward the shared time
  const counted = basis.filter((p) => hasAvailability(p, today));
  const sharedLabel = selectedPeople.length >= 2 ? `Free for all ${selectedPeople.length} selected` : "Free for everyone shown";

  return (
    <section aria-labelledby="team-availability-heading" className={sectionCardClass}>
      <div className="border-b px-5 py-3.5">
        <h2 id="team-availability-heading" className="font-bold">
          Team availability
        </h2>
        <p className="mt-0.5 text-caption text-muted">
          See when people can work. Everyone's weekly hours repeat each week, so later weeks look the same apart from exceptions. Tick
          people to find a time that suits all of them.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
        <select aria-label="Team" value={team} onChange={(e) => setTeam(e.target.value)} className={cn(inputClass, "py-1.5")}>
          {teams.map(([id, name]) => (
            <option key={id} value={id}>
              {id === myTitleId ? `My team (${name})` : name}
            </option>
          ))}
          <option value={ADMINS}>Admins</option>
          <option value={EVERYONE}>Everyone</option>
        </select>
        <input
          type="search"
          aria-label="Find a person"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Find a person…"
          className={cn(inputClass, "w-44 py-1.5")}
        />
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" aria-label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))} className={toggleChipClass(false)}>
            ‹
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(mondayOf(today))}
            disabled={weekStart === mondayOf(today)}
            className={cn(toggleChipClass(false), "disabled:opacity-50")}>
            This week
          </button>
          <button type="button" aria-label="Next week" onClick={() => setWeekStart(addDays(weekStart, 7))} className={toggleChipClass(false)}>
            ›
          </button>
          <span className="ml-1 text-xs font-semibold text-muted">
            {monthDay(days[0])} – {monthDay(days[6])}
          </span>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b bg-primary-light/50 px-5 py-2.5 text-xs">
          <span className="font-semibold text-primary">{selected.length} selected</span>
          <button type="button" onClick={onClearSelection} className="font-semibold text-muted hover:text-primary">
            Clear
          </button>
          <div className="ml-auto">{selectionAction}</div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-200 border-collapse text-xs">
          <caption className="sr-only">Availability for the week of {monthDay(days[0])}</caption>
          <thead>
            <tr className="border-b">
              <th scope="col" className="w-52 px-5 py-2 text-left text-xs font-semibold text-muted">
                Person
              </th>
              {days.map((d) => (
                <th
                  key={d}
                  scope="col"
                  className={cn("px-1.5 py-2 text-center text-xs font-semibold", d === today ? "bg-primary-light text-primary" : "text-muted")}>
                  {SHORT_DAYS[weekdayOf(d)]} {dayNumber(d)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-divider">
            {loading && (
              <tr>
                <td colSpan={8} className="p-0">
                  <SkeletonRows rows={3} avatar label="Loading team availability" />
                </td>
              </tr>
            )}
            {!loading && shown.length === 0 && (
              <tr>
                <td colSpan={8}>
                  <EmptyState compact icon="person" message="No one matches" />
                </td>
              </tr>
            )}
            {shown.map((p) => {
              const isSet = hasAvailability(p, today);
              return (
                <tr key={p.userId}>
                  <th scope="row" className="px-5 py-2 text-left font-normal">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected.includes(p.userId)}
                        onChange={() => onToggle(p.userId)}
                        aria-label={`Select ${p.name}`}
                        className="size-3.5 shrink-0 cursor-pointer accent-primary"
                      />
                      <Avatar name={p.name} size={24} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {p.name}
                          {p.isMe && <span className="font-normal text-muted"> (you)</span>}
                        </span>
                        <span className="block truncate text-2xs text-muted">{isSet ? p.titleName : `${p.titleName} · not set yet`}</span>
                      </span>
                    </label>
                  </th>
                  {days.map((d) => {
                    const day = dayAvailability(p, d);
                    return (
                      <td
                        key={d}
                        title={day.override ? `Exception${day.override.note ? `: ${day.override.note}` : ""}` : undefined}
                        className={cn(
                          "px-1.5 py-2 text-center align-middle",
                          day.override && "bg-tertiary/8",
                          d === today && !day.override && "bg-primary-light/40",
                          d < today && "opacity-50",
                        )}>
                        {day.ranges.length ? (
                          day.ranges.map((r) => (
                            <div key={r.start} className="font-medium whitespace-nowrap">
                              {formatShortRange(r)}
                            </div>
                          ))
                        ) : (
                          <span className="text-subtle">{day.override ? "Off" : "—"}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>

          {counted.length >= 2 && (
            <tfoot>
              <tr className="border-t-2 bg-secondary/5">
                <th scope="row" className="px-5 py-2.5 text-left text-xs font-bold text-secondary">
                  {sharedLabel}
                </th>
                {days.map((d) => {
                  const shared = intersectRanges(counted.map((p) => dayAvailability(p, d).ranges));
                  return (
                    <td key={d} className={cn("px-1.5 py-2.5 text-center", d < today && "opacity-50")}>
                      {shared.length ? (
                        shared.map((r) => (
                          <div key={r.start} className="font-semibold whitespace-nowrap text-secondary">
                            {formatShortRange(r)}
                          </div>
                        ))
                      ) : (
                        <span className="text-subtle">None</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <p className="border-t px-5 py-2 text-2xs text-subtle">
        Tinted cells are exceptions (time off or different hours). People who haven't set their hours aren't counted in the shared time.
      </p>
    </section>
  );
}
