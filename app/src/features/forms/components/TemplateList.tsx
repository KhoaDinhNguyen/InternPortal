import EmptyState from "@components/EmptyState";
import SkeletonRows from "@components/Skeleton";
import { useState } from "react";
import { Link } from "react-router";
import { cn } from "@lib/cn";
import { primaryButtonClass, sectionCardClass } from "@styles/ui";
import type { FormTemplate } from "../types";

interface TemplateListProps {
  forms: FormTemplate[];
  loading: boolean;
  onNew: () => void;
  onEdit: (id: string) => void;
  /** Resolves to an error message, or null once deleted */
  onDelete: (id: string) => Promise<string | null>;
}

const ACTION = "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50";

/**
 * "Award form templates" card on Forms Config: each template with Preview / Edit / Delete. Delete asks first; forms already sent from the template are kept.
 */
export default function TemplateList({ forms, loading, onNew, onEdit, onDelete }: TemplateListProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove(id: string) {
    setBusy(true);
    const failure = await onDelete(id);
    setBusy(false);
    setError(failure ?? "");
    if (!failure) setConfirmingId(null);
  }

  return (
    <div className={sectionCardClass}>
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h2 className="font-bold">Award form templates</h2>
        <button type="button" onClick={onNew} className={primaryButtonClass}>
          + New form
        </button>
      </div>
      {error && (
        <p role="alert" className="px-6 py-2.5 text-caption text-danger">
          {error}
        </p>
      )}
      {loading ? (
        <SkeletonRows rows={3} label="Loading forms" />
      ) : forms.length === 0 ? (
        <EmptyState icon="forms" message="No templates yet" hint="Create one with + New form." />
      ) : (
        <ul className="divide-y divide-divider">
          {forms.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 px-6 py-3">
              <div className="min-w-0 flex-1 text-sm font-semibold">{f.name}</div>
              {confirmingId === f.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-danger">Delete this template? Forms already sent are kept.</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(f.id)}
                    className={cn(ACTION, "border-red-200 bg-red-50 text-danger hover:bg-red-100")}>
                    {busy ? "Deleting…" : "Delete template"}
                  </button>
                  <button type="button" disabled={busy} onClick={() => setConfirmingId(null)} className={cn(ACTION, "hover:bg-hover")}>
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <Link to={`/forms/preview/${f.id}`} className={cn(ACTION, "text-primary hover:bg-primary-light")}>
                    Preview
                  </Link>
                  <button type="button" onClick={() => onEdit(f.id)} aria-label={`Edit ${f.name}`} className={cn(ACTION, "hover:bg-hover")}>
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setConfirmingId(f.id);
                    }}
                    aria-label={`Delete ${f.name}`}
                    className={cn(ACTION, "hover:border-red-200 hover:bg-red-50 hover:text-danger")}>
                    Delete
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
