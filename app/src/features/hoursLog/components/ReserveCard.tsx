import { useState } from "react";
import { useToast } from "@components/toast/toastContext";
import { cn } from "@lib/cn";
import { primaryButtonClass } from "@styles/ui";
import { formatHours, shortDate } from "../utils";

interface ReserveCardProps {
  /** Reserved hours available to use */
  balance: number;
  /** Reserved hours already added to the week in view */
  weekReserved: number;
  /** How many reserved hours the week in view can still take (0 = none) */
  fillable: number;
  /** Monday of the week in view */
  weekStart: string;
  /** Tops up the week; resolves to an error message, or null */
  onApply: (weekStart: string) => Promise<string | null>;
}

/**
 * Reserved hours, under the requirement cards:
 * - Approved hours over the weekly requirement are reserved automatically
 * - When the week in view falls short, "Use reserved hours" tops it up after a confirm step;
 *   it applies straight away (no admin approval) and admins can see the balance
 */
export default function ReserveCard({ balance, weekReserved, fillable, weekStart, onApply }: ReserveCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const weekLabel = `the week of ${shortDate(weekStart)}`;

  async function apply() {
    setApplying(true);
    const failure = await onApply(weekStart);
    setApplying(false);
    setConfirming(false);

    if (failure) return setError(failure);
    setError("");
    toast(`${formatHours(fillable)} from your reserve added to ${weekLabel}`);
  }

  const note =
    balance <= 0
      ? "Nothing reserved yet."
      : fillable <= 0
        ? weekReserved > 0
          ? `${formatHours(weekReserved)} already used for this week.`
          : "This week doesn't need any reserved hours."
        : null;

  return (
    <section aria-labelledby="reserve-heading" className="rounded-card border border-primary/20 bg-primary-light/60 px-3 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <div id="reserve-heading" className="text-sm font-semibold text-primary">
            Reserved hours
          </div>
          <div className="mt-1 text-sm">
            <strong>{formatHours(balance)}</strong> available
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Approved hours over your weekly requirement are saved here automatically. Use them to fill a week that falls short.
          </p>
        </div>

        {confirming ? (
          <div role="group" aria-label="Confirm using reserved hours" className="flex flex-wrap items-center gap-2">
            <span className="text-caption">
              Add <strong>{formatHours(fillable)}</strong> to {weekLabel}?
            </span>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={applying}
              className="rounded-lg border bg-surface px-3 py-1.5 text-caption font-semibold hover:bg-hover">
              Cancel
            </button>
            <button type="button" onClick={apply} disabled={applying} className={cn(primaryButtonClass, "py-1.5 text-caption")}>
              {applying ? "Adding…" : "Confirm"}
            </button>
          </div>
        ) : fillable > 0 ? (
          <button
            type="button"
            onClick={() => {
              setError("");
              setConfirming(true);
            }}
            className={primaryButtonClass}>
            Use {formatHours(fillable)} for this week
          </button>
        ) : (
          note && <span className="text-xs text-muted">{note}</span>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
