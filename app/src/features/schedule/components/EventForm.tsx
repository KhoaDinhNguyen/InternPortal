import { useState } from "react";
import { cn } from "@lib/cn";
import { formPanelClass, inputClass, labelClass, primaryButtonClass, toggleChipClass } from "@styles/ui";
import TimeSelect from "../../availability/components/TimeSelect";
import type { PersonAvailability } from "../../availability/types";
import { hasAvailability } from "../../availability/utils";
import { useEventForm } from "../hooks";
import { MAX_EVENT_DESCRIPTION, MAX_EVENT_LOCATION, MAX_EVENT_TITLE } from "../mockData";
import type { AudienceKind, EventInput } from "../types";
import { audiencePeople, eventError, nameList, teamOptions, unavailablePeople } from "../utils";

interface EventFormProps {
  /** Everyone, for the team / people pickers and the availability check */
  people: PersonAvailability[];
  /** People picked in the availability grid: the form starts as a meeting with them */
  invite: string[];
  /** `YYYY-MM-DD`; earlier dates can't be picked */
  today: string;
  /** Resolves to an error message, or null once saved */
  onSave: (input: EventInput) => Promise<string | null>;
  onCancel: () => void;
}

const AUDIENCES: { id: AudienceKind; label: string }[] = [
  { id: "everyone", label: "Everyone" },
  { id: "title", label: "A team" },
  { id: "people", label: "Specific people" },
];

/**
 * New meeting: title, date and time, location, who's invited
 * (everyone, a team, or specific people) and details. While filling it in, it
 * warns who isn't available at that time, from their availability.
 */
export default function EventForm({ people, invite, today, onSave, onCancel }: EventFormProps) {
  const form = useEventForm(invite);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [personQuery, setPersonQuery] = useState("");

  const teams = teamOptions(people);
  const invited = audiencePeople(form.audience, people);
  const withHours = invited.filter((p) => hasAvailability(p, today));
  const busyPeople = unavailablePeople(withHours, form.date, form.time.start, form.time.end);
  const busyIds = new Set(busyPeople.map((p) => p.userId));
  const notSet = invited.length - withHours.length;
  const q = personQuery.trim().toLowerCase();
  const pickable = people.filter((p) => !q || p.name.toLowerCase().includes(q) || p.titleName.toLowerCase().includes(q));

  async function save() {
    const input = form.input();
    const problem = eventError(input, today);
    if (problem) return setError(problem);

    setBusy(true);
    const failed = await onSave(input);
    setBusy(false);
    if (failed) setError(failed);
  }

  /** Clears the error as soon as anything changes */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setError("");
    };

  return (
    <div role="group" aria-label="New meeting" className={cn(formPanelClass, "gap-3.5")}>
      <div>
        <label htmlFor="event-title" className={labelClass}>
          Title
        </label>
        <input
          id="event-title"
          value={form.title}
          maxLength={MAX_EVENT_TITLE}
          onChange={(e) => edit(form.setTitle)(e.target.value)}
          placeholder="e.g. Sprint planning"
          className={cn(inputClass, "w-full")}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="event-date" className={labelClass}>
            Date
          </label>
          <input id="event-date" type="date" min={today} value={form.date} onChange={(e) => edit(form.setDate)(e.target.value)} className={inputClass} />
        </div>
        <div>
          <span className={labelClass}>Time</span>
          <div className="flex items-center gap-1.5">
            <TimeSelect label="Start time" value={form.time.start} onChange={edit(form.setStart)} />
            <span aria-hidden="true" className="text-muted">
              –
            </span>
            <TimeSelect label="End time" value={form.time.end} after={form.time.start} onChange={edit(form.setEnd)} />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="event-location" className={labelClass}>
          Location or link <span className="font-normal text-subtle">(optional)</span>
        </label>
        <input
          id="event-location"
          value={form.location}
          maxLength={MAX_EVENT_LOCATION}
          onChange={(e) => form.setLocation(e.target.value)}
          placeholder="Room 2B, or a video call link"
          className={cn(inputClass, "w-full")}
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Who's invited</legend>
        <div className="flex flex-wrap gap-1.5">
          {AUDIENCES.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={form.audienceKind === a.id}
              onClick={() => edit(form.setAudienceKind)(a.id)}
              className={cn(toggleChipClass(form.audienceKind === a.id), "bg-surface px-3 py-1.5 text-sm")}>
              {a.label}
            </button>
          ))}
        </div>

        {form.audienceKind === "title" && (
          <select
            aria-label="Team"
            value={form.titleId}
            onChange={(e) => edit(form.setTitleId)(e.target.value)}
            className={cn(inputClass, "mt-2 w-full sm:w-72")}>
            <option value="">Choose a team…</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}

        {form.audienceKind === "people" && (
          <div className="mt-2 rounded-card border bg-surface">
            <input
              type="search"
              aria-label="Find people to invite"
              value={personQuery}
              onChange={(e) => setPersonQuery(e.target.value)}
              placeholder="Find by name or team…"
              className="w-full border-b px-3 py-2 text-sm outline-none"
            />
            <ul className="max-h-48 overflow-y-auto py-1">
              {pickable.map((p) => (
                <li key={p.userId}>
                  <label className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-hover">
                    <input
                      type="checkbox"
                      checked={form.userIds.includes(p.userId)}
                      onChange={() => {
                        form.togglePerson(p.userId);
                        setError("");
                      }}
                      className="size-3.5 cursor-pointer accent-primary"
                    />
                    <span className="flex-1">
                      {p.name}
                      {p.isMe && <span className="text-muted"> (you)</span>}
                      <span className="ml-1.5 text-xs text-muted">{p.titleName}</span>
                    </span>
                    {busyIds.has(p.userId) && form.userIds.includes(p.userId) && <span className="text-xs font-semibold text-amber-700">Busy then</span>}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Checked against everyone's availability as the form changes */}
        {invited.length > 0 && (
          <p role="status" className={cn("mt-2 text-xs", busyPeople.length ? "text-amber-700" : "text-secondary")}>
            {busyPeople.length
              ? `⚠ Not available then: ${nameList(busyPeople.map((p) => p.name))}`
              : withHours.length
                ? `${withHours.length === 1 ? "They're" : "Everyone invited is"} available then`
                : ""}
            {notSet > 0 && (
              <span className="text-muted">
                {" "}
                · {notSet === 1 ? "1 person hasn't" : `${notSet} people haven't`} set their availability
              </span>
            )}
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor="event-description" className={labelClass}>
          Details <span className="font-normal text-subtle">(optional)</span>
        </label>
        <textarea
          id="event-description"
          rows={2}
          value={form.description}
          maxLength={MAX_EVENT_DESCRIPTION}
          onChange={(e) => form.setDescription(e.target.value)}
          placeholder="Agenda, what to bring…"
          className={cn(inputClass, "w-full resize-y")}
        />
      </div>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">Everyone invited gets it in Announcements and on their calendar.</p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg border bg-surface px-3.5 py-1.5 text-sm font-semibold transition-colors hover:bg-hover">
            Cancel
          </button>
          <button type="button" onClick={save} disabled={busy} className={cn(primaryButtonClass, "py-1.5")}>
            {busy ? "Adding…" : "Add meeting"}
          </button>
        </div>
      </div>
    </div>
  );
}
