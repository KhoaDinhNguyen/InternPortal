import { useState } from "react";
import { cn } from "@lib/cn";
import { pillClass, sectionCardClass } from "@styles/ui";
import { taskDate } from "../../priorityTasks/utils";
import type { EventDraft, PortalEvent } from "../types";
import EventForm from "./EventForm";

interface EventDetailsProps {
  event: PortalEvent;
  isAdmin: boolean;
  /** Admin actions; each resolves to an error message, or null */
  onUpdate: (draft: EventDraft) => Promise<string | null>;
  onEnd: () => Promise<string | null>;
}

const ACTION = "rounded-md border px-3 py-1.5 text-caption font-semibold transition-colors disabled:opacity-60";

/**
 * One event: title, status, full description and the people running it, with mail and
 * phone links. Admins can edit an in-progress event or end it (asked to confirm first).
 */
export default function EventDetails({ event, isAdmin, onUpdate, onEnd }: EventDetailsProps) {
  const [editing, setEditing] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inProgress = event.status === "in_progress";

  async function end() {
    setBusy(true);
    const failure = await onEnd();
    setBusy(false);
    setError(failure ?? "");
    if (!failure) setConfirmEnd(false);
  }

  return (
    <article aria-labelledby="event-title" className={sectionCardClass}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-6 py-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="event-title" className="text-lg font-extrabold">
              {event.title}
            </h1>
            <span className={cn(pillClass, inProgress ? "bg-secondary/10 text-secondary" : "bg-neutral-100 text-muted")}>
              {inProgress ? "IN PROGRESS" : "ENDED"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Posted {taskDate(event.createdAt)} by {event.createdByName}
            {event.updatedAt && ` · edited ${taskDate(event.updatedAt)}`}
            {event.endedAt && ` · ended ${taskDate(event.endedAt)}`}
          </p>
        </div>

        {isAdmin && inProgress && !editing && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmEnd ? (
              <>
                <span className="text-xs font-semibold text-danger">End this event for everyone?</span>
                <button type="button" disabled={busy} onClick={end} className={cn(ACTION, "border-red-200 bg-red-50 text-danger hover:bg-red-100")}>
                  {busy ? "Ending…" : "End event"}
                </button>
                <button type="button" disabled={busy} onClick={() => setConfirmEnd(false)} className={cn(ACTION, "hover:bg-hover")}>
                  Keep
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setEditing(true)} className={cn(ACTION, "hover:bg-hover")}>
                  Edit
                </button>
                <button type="button" onClick={() => setConfirmEnd(true)} className={cn(ACTION, "hover:border-red-200 hover:bg-red-50 hover:text-danger")}>
                  End event
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="px-6 pt-3 text-caption text-danger">
          {error}
        </p>
      )}

      {editing ? (
        <div className="px-6 py-5">
          <EventForm
            event={event}
            onSave={async (draft) => {
              const failure = await onUpdate(draft);
              if (!failure) setEditing(false);
              return failure;
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5 px-6 py-5">
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{event.description}</p>

          <div>
            <h2 className="mb-2 text-sm font-bold">Contacts</h2>
            {event.contacts.length === 0 ? (
              <p className="text-caption text-muted">No contacts listed.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {event.contacts.map((c) => (
                  <li key={c.id} className="rounded-card border px-4 py-3">
                    <div className="text-sm font-semibold">{c.name}</div>
                    {c.role && <div className="text-xs text-muted">{c.role}</div>}
                    <dl className="mt-2 flex flex-col gap-1 text-caption">
                      {c.email && (
                        <div className="flex gap-2">
                          <dt className="w-12 shrink-0 text-muted">Email</dt>
                          <dd className="min-w-0 break-all">
                            <a href={`mailto:${c.email}`} className="font-semibold text-primary hover:underline">
                              {c.email}
                            </a>
                          </dd>
                        </div>
                      )}
                      {c.phone && (
                        <div className="flex gap-2">
                          <dt className="w-12 shrink-0 text-muted">Phone</dt>
                          <dd>
                            <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-primary hover:underline">
                              {c.phone}
                            </a>
                          </dd>
                        </div>
                      )}
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
