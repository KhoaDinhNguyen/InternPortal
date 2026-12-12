import { cn } from "@lib/cn";
import { primaryButtonClass, sectionCardClass, toggleChipClass } from "@styles/ui";
import { useWeeklyDraft } from "../hooks";
import { PRESETS, WEEK_ORDER, WEEKDAY_NAMES } from "../mockData";
import type { WeekSchedule } from "../types";
import { formatHours, weeklyHours } from "../utils";
import TimeRangeFields from "./TimeRangeFields";

interface WeeklyScheduleEditorProps {
  /** The stored weekly schedule */
  saved: WeekSchedule;
  /** Resolves to an error message, or null once saved */
  onSave: (week: WeekSchedule) => Promise<string | null>;
}

/**
 * The repeating weekly schedule, set once:
 * - Quick-fill presets (Weekdays 9–5, mornings, afternoons) and Clear all
 * - One row per day (Monday first): a checkbox to switch it on, then its blocks of time
 * - "Copy to weekdays" repeats a day's hours on Monday–Friday
 * - Total hours a week, and Save / Discard for the unsaved changes
 */
export default function WeeklyScheduleEditor({ saved, onSave }: WeeklyScheduleEditorProps) {
  const week = useWeeklyDraft(saved, onSave);
  const hasErrors = Object.keys(week.errors).length > 0;
  const saving = week.status === "saving";

  return (
    <section aria-labelledby="weekly-schedule-heading" className={sectionCardClass}>
      <div className="border-b px-5 py-3.5">
        <h2 id="weekly-schedule-heading" className="font-bold">
          Weekly schedule
        </h2>
        <p className="mt-0.5 text-caption text-muted">
          These hours carry over to every week, next week included, until you change them. For a single date, add an exception below.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b px-5 py-3">
        <span className="mr-1 text-xs font-semibold text-muted">Quick fill:</span>
        {PRESETS.map((preset) => (
          <button key={preset.id} type="button" onClick={() => week.applyPreset(preset)} className={toggleChipClass(false)}>
            {preset.label}
          </button>
        ))}
        <button type="button" onClick={week.clear} className={cn(toggleChipClass(false), "hover:border-red-200 hover:bg-red-50 hover:text-danger")}>
          Clear all
        </button>
      </div>

      <ul className="divide-y divide-divider">
        {WEEK_ORDER.map((day) => {
          const ranges = week.draft[day];
          const on = ranges.length > 0;
          const name = WEEKDAY_NAMES[day];
          return (
            <li key={day} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-start">
              <label className="flex w-32 shrink-0 cursor-pointer items-center gap-2 pt-1.5 text-sm font-semibold">
                <input type="checkbox" checked={on} onChange={(e) => week.toggleDay(day, e.target.checked)} className="size-4 cursor-pointer accent-primary" />
                {name}
              </label>

              <div className="min-w-0 flex-1">
                {on ? (
                  <TimeRangeFields ranges={ranges} onChange={(next) => week.setDay(day, next)} label={name} />
                ) : (
                  <p className="pt-1.5 text-sm text-subtle">Unavailable</p>
                )}
                {week.errors[day] && (
                  <p role="alert" className="mt-1 text-xs text-danger">
                    {week.errors[day]}
                  </p>
                )}
              </div>

              {on && (
                <button
                  type="button"
                  onClick={() => week.copyToWeekdays(day)}
                  aria-label={`Copy ${name}'s hours to every weekday`}
                  className="self-start pt-1.5 text-xs font-semibold text-muted transition-colors hover:text-primary">
                  Copy to weekdays
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-3 border-t bg-hover/50 px-5 py-3.5">
        <p role="status" className="flex-1 text-xs text-muted">
          <strong className="text-ink">{formatHours(weeklyHours(week.draft))}</strong> a week
          {week.saveError ? (
            <span className="text-danger"> · {week.saveError}</span>
          ) : week.dirty && week.status !== "saved" ? (
            " · Unsaved changes"
          ) : null}
        </p>
        {week.dirty && week.status !== "saved" && (
          <button type="button" onClick={week.discard} disabled={saving} className="rounded-lg border bg-surface px-3.5 py-2 text-sm font-semibold transition-colors hover:bg-hover">
            Discard
          </button>
        )}
        <button type="button" onClick={week.save} disabled={!week.dirty || hasErrors || saving} className={primaryButtonClass}>
          {saving ? "Saving…" : "Save schedule"}
        </button>
      </div>
    </section>
  );
}
