import { useState } from "react";
import EmptyState from "@components/EmptyState";
import type { ScheduledEvent } from "../types";
import { longDayLabel } from "../../availability/utils";
import { audienceLabel, dateBlock, eventTime } from "../utils";

interface EventListProps {
  /** Upcoming events, soonest first */
  events: ScheduledEvent[];
  myId: string;
  isAdmin: boolean;
  /** Resolves to an error message, or null once cancelled */
  onCancel: (id: string) => Promise<string | null>;
}

/**
 * Upcoming meetings: date, time, place, who's invited and who added it.
 * The person who added one, or an admin, can cancel it (asked to confirm first).
 */
export default function EventList({ events, myId, isAdmin, onCancel }: EventListProps) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function cancel(id: string) {
    const failed = await onCancel(id);
    setError(failed ?? "");
    setConfirming(null);
  }

  if (events.length === 0) return <EmptyState icon="schedule" message="No upcoming meetings" />;

  return (
    <>
      {error && <p className="px-5 pt-3 text-xs text-danger">{error}</p>}
      <ul className="divide-y divide-divider">
        {events.map((e) => {
          const { weekday, month, day } = dateBlock(e.date);
          const canCancel = isAdmin || e.createdById === myId;
          return (
            <li key={e.id} className="flex items-start gap-4 px-5 py-3.5">
              <div aria-hidden="true" className="flex w-12 shrink-0 flex-col items-center rounded-card border py-1.5 text-center leading-tight">
                <span className="text-2xs font-bold text-muted">{weekday}</span>
                <span className="text-lg font-extrabold">{day}</span>
                <span className="text-2xs font-semibold text-primary">{month}</span>
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold">{e.title}</h3>
                <p className="mt-0.5 text-xs text-muted">
                  <span className="sr-only">{longDayLabel(e.date)}, </span>
                  {eventTime(e)}
                  {e.location && ` · ${e.location}`}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  For <span className="font-semibold text-ink">{audienceLabel(e.audience)}</span> · added by {e.createdById === myId ? "you" : e.createdByName}
                </p>
                {e.description && <p className="mt-1 text-xs whitespace-pre-wrap">{e.description}</p>}
              </div>

              {canCancel &&
                (confirming === e.id ? (
                  <div className="flex shrink-0 items-center gap-1.5 text-xs">
                    <span className="text-muted">Cancel it?</span>
                    <button type="button" onClick={() => cancel(e.id)} className="rounded-md bg-danger px-2.5 py-1 font-semibold text-white">
                      Yes, cancel
                    </button>
                    <button type="button" onClick={() => setConfirming(null)} className="rounded-md border px-2.5 py-1 font-semibold">
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirming(e.id)}
                    aria-label={`Cancel ${e.title}`}
                    className="shrink-0 rounded-md border px-2.5 py-1 text-xs font-semibold text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-danger">
                    Cancel
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
    </>
  );
}
