import { useState } from "react";
import EmptyState from "@components/EmptyState";
import SkeletonRows from "@components/Skeleton";
import { Link } from "react-router";
import { cn } from "@lib/cn";
import { sectionCardClass } from "@styles/ui";
import { taskDate } from "../../priorityTasks/utils";
import type { PortalEvent } from "../types";
import { excerpt } from "../utils";

interface EventListProps {
  heading: string;
  events: PortalEvent[];
  loading: boolean;
  emptyText: string;
  /** Admins only: ends an in-progress event; resolves to an error message, or null */
  onEnd?: (id: string) => Promise<string | null>;
}

const ACTION = "shrink-0 rounded-md border px-3 py-1.5 text-caption font-semibold transition-colors disabled:opacity-60";

/** A card of events: title, the start of the description, who's running it, "View details" and (admins) "End event" */
export default function EventList({ heading, events, loading, emptyText, onEnd }: EventListProps) {
  return (
    <section aria-label={heading} className={sectionCardClass}>
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h2 className="font-bold">{heading}</h2>
        {!loading && <span className="text-caption text-muted">{events.length}</span>}
      </div>

      {loading ? (
        <SkeletonRows rows={2} label={`Loading ${heading.toLowerCase()}`} />
      ) : events.length === 0 ? (
        <EmptyState icon="events" message={emptyText} compact />
      ) : (
        <ul className="divide-y divide-divider">
          {events.map((e) => (
            <EventRow key={e.id} event={e} onEnd={e.status === "in_progress" ? onEnd : undefined} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** One event; "End event" asks to confirm before it ends the event for everyone */
function EventRow({ event: e, onEnd }: { event: PortalEvent; onEnd?: (id: string) => Promise<string | null> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function end() {
    if (!onEnd) return;
    setBusy(true);
    const failure = await onEnd(e.id);
    setBusy(false);
    setError(failure ?? "");
    if (!failure) setConfirming(false);
  }

  return (
    <li className="flex flex-wrap items-start gap-3 px-6 py-4">
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-bold">{e.title}</h3>
        <p className="mt-0.5 text-caption text-muted">{excerpt(e.description)}</p>
        <p className="mt-1 text-xs text-subtle">
          {e.contacts.length > 0 && `Run by ${e.contacts.map((c) => c.name).join(", ")} · `}
          {e.status === "ended" && e.endedAt ? `ended ${taskDate(e.endedAt)}` : `posted ${taskDate(e.createdAt)}`}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-caption text-danger">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="text-xs font-semibold text-danger">End this event for everyone?</span>
            <button
              type="button"
              disabled={busy}
              onClick={end}
              aria-label={`Confirm ending ${e.title}`}
              className={cn(ACTION, "border-red-200 bg-red-50 text-danger hover:bg-red-100")}>
              {busy ? "Ending…" : "End event"}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={cn(ACTION, "hover:bg-hover")}>
              Keep
            </button>
          </>
        ) : (
          <>
            <Link
              to={`/events/${e.id}`}
              aria-label={`View details of ${e.title}`}
              className={cn(ACTION, "text-primary hover:bg-primary-light")}>
              View details
            </Link>
            {onEnd && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                aria-label={`End ${e.title}`}
                className={cn(ACTION, "hover:border-red-200 hover:bg-red-50 hover:text-danger")}>
                End event
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}
