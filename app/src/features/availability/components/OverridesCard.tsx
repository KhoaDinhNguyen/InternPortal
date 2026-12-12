import EmptyState from "@components/EmptyState";
import { useState } from "react";
import CloseIcon from "@icons/CloseIcon";
import { cn } from "@lib/cn";
import { formPanelClass, inputClass, labelClass, primaryButtonClass, sectionCardClass, toggleChipClass } from "@styles/ui";
import { DEFAULT_RANGE, MAX_OVERRIDE_NOTE } from "../mockData";
import type { AvailabilityOverride, OverrideInput, OverrideKind, TimeRange } from "../types";
import { formatRange, longDayLabel, overrideError } from "../utils";
import TimeRangeFields from "./TimeRangeFields";

interface OverridesCardProps {
  /** Exceptions from today on, soonest first */
  overrides: AvailabilityOverride[];
  /** `YYYY-MM-DD`; earlier dates can't be picked */
  today: string;
  /** Each resolves to an error message, or null when it went through */
  onSave: (input: OverrideInput) => Promise<string | null>;
  onRemove: (id: string) => Promise<string | null>;
}

const KINDS: { id: OverrideKind; label: string }[] = [
  { id: "off", label: "Unavailable all day" },
  { id: "custom", label: "Different hours" },
];

/**
 * One-off changes that win over the weekly schedule on a single date:
 * - Upcoming exceptions, each with a remove button
 * - "+ Add exception": a date, unavailable or different hours, and an optional note.
 *   Saving on a date that already has one replaces it.
 */
export default function OverridesCard({ overrides, today, onSave, onRemove }: OverridesCardProps) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [kind, setKind] = useState<OverrideKind>("off");
  const [ranges, setRanges] = useState<TimeRange[]>([{ ...DEFAULT_RANGE }]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const replaces = overrides.some((o) => o.date === date);

  function reset() {
    setOpen(false);
    setDate("");
    setKind("off");
    setRanges([{ ...DEFAULT_RANGE }]);
    setNote("");
    setError("");
  }

  async function save() {
    const input: OverrideInput = { date, kind, ranges: kind === "off" ? [] : ranges, note };
    const problem = overrideError(input, today);
    if (problem) return setError(problem);

    setBusy(true);
    const failed = await onSave(input);
    setBusy(false);
    if (failed) setError(failed);
    else reset();
  }

  async function remove(id: string) {
    const failed = await onRemove(id);
    setError(failed ?? "");
  }

  return (
    <section aria-labelledby="exceptions-heading" className={sectionCardClass}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
        <div>
          <h2 id="exceptions-heading" className="font-bold">
            Exceptions
          </h2>
          <p className="mt-0.5 text-caption text-muted">Time off or different hours on one date. Your weekly schedule stays the same.</p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className={toggleChipClass(false)}>
            + Add exception
          </button>
        )}
      </div>

      {open && (
        <div className="px-5 pt-4">
          <div role="group" aria-label="New exception" className={cn(formPanelClass, "gap-3")}>
            <div className="flex flex-wrap gap-4">
              <div>
                <label htmlFor="exception-date" className={labelClass}>
                  Date
                </label>
                <input
                  id="exception-date"
                  type="date"
                  min={today}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setError("");
                  }}
                  className={inputClass}
                />
              </div>

              <fieldset>
                <legend className={labelClass}>That day I'm</legend>
                <div className="flex gap-1.5">
                  {KINDS.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      aria-pressed={kind === k.id}
                      onClick={() => {
                        setKind(k.id);
                        setError("");
                      }}
                      className={cn(toggleChipClass(kind === k.id), "bg-surface px-3 py-2 text-sm")}>
                      {k.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            {kind === "custom" && (
              <div>
                <span className={labelClass}>Hours</span>
                <TimeRangeFields ranges={ranges} onChange={setRanges} label="Exception" />
              </div>
            )}

            <div>
              <label htmlFor="exception-note" className={labelClass}>
                Note <span className="font-normal text-subtle">(optional)</span>
              </label>
              <input
                id="exception-note"
                value={note}
                maxLength={MAX_OVERRIDE_NOTE}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Final exam, doctor's appointment"
                className={cn(inputClass, "w-full")}
              />
            </div>

            {replaces && <p className="text-xs text-muted">This replaces the exception already on {longDayLabel(date)}.</p>}
            {error && (
              <p role="alert" className="text-xs text-danger">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={reset} className="rounded-lg border bg-surface px-3.5 py-1.5 text-sm font-semibold transition-colors hover:bg-hover">
                Cancel
              </button>
              <button type="button" onClick={save} disabled={busy} className={cn(primaryButtonClass, "py-1.5")}>
                {busy ? "Saving…" : replaces ? "Replace exception" : "Add exception"}
              </button>
            </div>
          </div>
        </div>
      )}

      {overrides.length === 0 ? (
        <EmptyState compact icon="schedule" message="No upcoming exceptions" />
      ) : (
        <ul className="divide-y divide-divider">
          {overrides.map((o) => (
            <li key={o.id} className="flex items-start gap-3 px-5 py-3">
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-semibold">{longDayLabel(o.date)}</div>
                <div className={o.kind === "off" ? "text-danger" : "text-muted"}>
                  {o.kind === "off" ? "Unavailable all day" : o.ranges.map(formatRange).join(", ")}
                </div>
                {o.note && <div className="mt-0.5 text-xs text-subtle">{o.note}</div>}
              </div>
              <button
                type="button"
                onClick={() => remove(o.id)}
                aria-label={`Remove the exception on ${longDayLabel(o.date)}`}
                title="Remove"
                className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-danger">
                <CloseIcon size={10} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {!open && error && (
        <p role="alert" className="px-5 pb-3 text-xs text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
