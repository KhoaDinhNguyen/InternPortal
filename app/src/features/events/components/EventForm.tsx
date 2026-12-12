import { useState } from "react";
import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass } from "@styles/ui";
import { MAX_EVENT_DESCRIPTION, MAX_EVENT_TITLE } from "../mockData";
import type { EventContact, EventDraft, PortalEvent } from "../types";
import { blankContact, eventError } from "../utils";

interface EventFormProps {
  /** Event to edit; omitted for a new one */
  event?: PortalEvent;
  /** Resolves to an error message, or null once saved */
  onSave: (draft: EventDraft) => Promise<string | null>;
  onCancel: () => void;
}

const FIELD = cn(inputClass, "w-full text-caption");
const SMALL = "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors";

/**
 * Admin form for an event: title, description, and the people running it (director,
 * organisers). Contacts may not have an account, so their name, role, email and phone are typed in.
 */
export default function EventForm({ event, onSave, onCancel }: EventFormProps) {
  const [draft, setDraft] = useState<EventDraft>(() =>
    event ? { title: event.title, description: event.description, contacts: event.contacts } : { title: "", description: "", contacts: [blankContact()] },
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const idPrefix = event ? `edit-${event.id}` : "new-event";

  const set = (patch: Partial<EventDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError("");
  };
  const setContact = (i: number, patch: Partial<EventContact>) => set({ contacts: draft.contacts.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const problem = eventError(draft);
    if (problem) return setError(problem);

    setSaving(true);
    const failure = await onSave(draft);
    setSaving(false);
    if (failure) setError(failure);
  }

  return (
    <form onSubmit={save} aria-label={event ? `Edit ${event.title}` : "New event"} className="flex flex-col gap-4">
      <div>
        <label htmlFor={`${idPrefix}-title`} className={labelClass}>
          Event title <span className="text-danger">*</span>
        </label>
        <input
          id={`${idPrefix}-title`}
          value={draft.title}
          maxLength={MAX_EVENT_TITLE}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="e.g. 2026 Scholarship Gala"
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-description`} className={labelClass}>
          Event description <span className="text-danger">*</span>
        </label>
        <textarea
          id={`${idPrefix}-description`}
          rows={5}
          maxLength={MAX_EVENT_DESCRIPTION}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="What the event is, when and where it happens, and how people can take part"
          className={cn(FIELD, "resize-y")}
        />
      </div>

      <div>
        <div className={cn(labelClass, "mb-0.5")}>Contacts</div>
        <p className="mb-2 text-2xs text-subtle">People directing or running the event. They don't need an account. Give each one an email, a phone number, or both.</p>
        <ul className="flex flex-col gap-2">
          {draft.contacts.map((c, i) => (
            <li key={c.id} role="group" aria-label={`Contact ${i + 1}`} className="grid grid-cols-1 gap-2 rounded-card border p-2.5 sm:grid-cols-2">
              <input aria-label={`Contact ${i + 1} name`} value={c.name} onChange={(e) => setContact(i, { name: e.target.value })} placeholder="Name" className={FIELD} />
              <input aria-label={`Contact ${i + 1} role`} value={c.role} onChange={(e) => setContact(i, { role: e.target.value })} placeholder="Role, e.g. Event director" className={FIELD} />
              <input aria-label={`Contact ${i + 1} email`} type="email" value={c.email} onChange={(e) => setContact(i, { email: e.target.value })} placeholder="Email" className={FIELD} />
              <div className="flex gap-2">
                <input aria-label={`Contact ${i + 1} phone`} type="tel" value={c.phone} onChange={(e) => setContact(i, { phone: e.target.value })} placeholder="Phone" className={cn(FIELD, "min-w-0 flex-1")} />
                <button
                  type="button"
                  onClick={() => set({ contacts: draft.contacts.filter((_, j) => j !== i) })}
                  aria-label={`Remove contact ${i + 1}`}
                  className={cn(SMALL, "shrink-0 text-danger hover:bg-red-50")}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => set({ contacts: [...draft.contacts, blankContact()] })} className={cn(SMALL, "mt-2 text-primary hover:bg-hover")}>
          Add contact
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={saving} className={cn(primaryButtonClass, "text-caption")}>
          {saving ? "Saving…" : event ? "Save changes" : "Create event"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg border px-4 py-2 text-caption font-semibold hover:bg-hover">
          Cancel
        </button>
        {error && (
          <span role="alert" className="text-caption text-danger">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}
