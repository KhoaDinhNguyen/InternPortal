import { useState } from "react";
import CloseIcon from "@icons/CloseIcon";
import PencilIcon from "@icons/PencilIcon";
import { cn } from "@lib/cn";
import { primaryButtonClass } from "@styles/ui";
import { trimEntry } from "../utils";

interface EntryListProps<T extends { id: string }> {
  /** Section heading, e.g. "EDUCATION" */
  title: string;
  /** Singular noun for buttons and labels, e.g. "education" */
  noun: string;
  /** Saved entries */
  items: T[];
  onChange: (next: T[]) => void;
  /** A blank entry for the Add button */
  makeEmpty: () => T;
  /** Checked by Add / Update; returns the message to show, or null when the entry is fine */
  validate: (item: T) => string | null;
  /** Tells the form an entry is open, so saving the profile can ask to finish it first */
  onEditingChange: (open: boolean) => void;
  /** Section error from saving the whole profile (an entry was left open) */
  error?: string;
  /** Fields of the entry being edited; `set` merges a change into it, `idPrefix` keeps input ids unique */
  renderFields: (item: T, set: (patch: Partial<T>) => void, idPrefix: string) => React.ReactNode;
  /** Read-only view of a saved entry */
  renderSummary: (item: T) => React.ReactNode;
}

type Editing<T> = { item: T; isNew: boolean };

/**
 * Optional repeatable section (Education, Licenses & Certificates, Job History).
 * Saved entries show as summaries with an edit (pencil) and remove button. One entry is
 * edited at a time: "Add" keeps a new one, "Update" keeps changes, "Cancel" discards them.
 */
export default function EntryList<T extends { id: string }>({
  title,
  noun,
  items,
  onChange,
  makeEmpty,
  validate,
  onEditingChange,
  error,
  renderFields,
  renderSummary,
}: EntryListProps<T>) {
  const [editing, setEditing] = useState<Editing<T> | null>(null);
  const [entryError, setEntryError] = useState("");
  const sectionId = noun.replace(/\W+/g, "-");

  function open(next: Editing<T>) {
    setEditing(next);
    setEntryError("");
    onEditingChange(true);
  }

  function close() {
    setEditing(null);
    setEntryError("");
    onEditingChange(false);
  }

  function confirm() {
    if (!editing) return;

    const problem = validate(editing.item);
    if (problem) return setEntryError(problem);

    const item = trimEntry(editing.item);
    onChange(editing.isNew ? [...items, item] : items.map((it) => (it.id === item.id ? item : it)));
    close();
  }

  function editor({ item, isNew }: Editing<T>) {
    const set = (patch: Partial<T>) => {
      setEditing((e) => e && { ...e, item: { ...e.item, ...patch } });
      setEntryError("");
    };

    return (
      <div
        role="group"
        aria-label={`${isNew ? "New" : "Edit"} ${noun}`}
        // Enter in a text box keeps the entry instead of submitting the whole profile
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
            e.preventDefault();
            confirm();
          }
        }}
        className="flex flex-col gap-3 rounded-card border border-primary/30 bg-primary-light/40 p-3.5">
        <span className="text-xs font-semibold text-primary">{isNew ? `New ${noun}` : `Edit ${noun}`}</span>
        {renderFields(item, set, `${sectionId}-${item.id}`)}
        {entryError && (
          <p role="alert" className="text-xs text-danger">
            {entryError}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} className="rounded-lg border bg-surface px-3.5 py-1.5 text-sm font-semibold transition-colors hover:bg-hover">
            Cancel
          </button>
          <button type="button" onClick={confirm} className={cn(primaryButtonClass, "py-1.5")}>
            {isNew ? "Add" : "Update"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <div className="flex items-baseline gap-1.5">
        <h3 className="text-caption font-semibold">{title}</h3>
        <span className="text-xs text-subtle">(optional)</span>
      </div>

      {items.length === 0 && !editing && <p className="text-sm text-subtle italic">Nothing added yet.</p>}

      {items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {items.map((item, i) =>
            editing && !editing.isNew && editing.item.id === item.id ? (
              <li key={item.id}>{editor(editing)}</li>
            ) : (
              <li key={item.id} className="flex items-start gap-3 rounded-card border bg-surface px-3.5 py-3">
                <div className="min-w-0 flex-1 text-sm">{renderSummary(item)}</div>
                <button
                  type="button"
                  onClick={() => open({ item, isNew: false })}
                  disabled={!!editing}
                  aria-label={`Edit ${noun} ${i + 1}`}
                  title="Edit"
                  className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted transition-colors hover:border-primary hover:bg-primary-light hover:text-primary disabled:pointer-events-none disabled:opacity-40">
                  <PencilIcon size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(items.filter((it) => it.id !== item.id))}
                  disabled={!!editing}
                  aria-label={`Remove ${noun} ${i + 1}`}
                  title="Remove"
                  className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-danger disabled:pointer-events-none disabled:opacity-40">
                  <CloseIcon size={10} />
                </button>
              </li>
            ),
          )}
        </ul>
      )}

      {editing?.isNew && editor(editing)}

      {error && <p className="text-xs text-danger">{error}</p>}

      {!editing && (
        <button
          type="button"
          onClick={() => open({ item: makeEmpty(), isNew: true })}
          className="self-start rounded-lg border border-dashed border-primary/50 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-light">
          + Add {noun}
        </button>
      )}
    </section>
  );
}
