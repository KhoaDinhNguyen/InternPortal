import { useToast } from "@components/toast/toastContext";
import { useState } from "react";
import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass, sectionCardClass } from "@styles/ui";
import type { Title } from "../../titles/types";
import type { FormRecipient, FormTemplate, FormVariable, FormVariableValues } from "../types";
import { filterRecipients, variableValueErrors } from "../utils";

interface AssignFormCardProps {
  forms: FormTemplate[];
  recipients: FormRecipient[];
  titles: Title[];
  /** Resolves to an error message, or null once sent */
  onAssign: (formId: string, userIds: string[], values: FormVariableValues) => Promise<string | null>;
}

const FIELD = cn(inputClass, "w-full text-caption");
const STEP = "mb-2 text-sm font-bold";

/** The input for one variable: text box, dropdown or date picker */
function VariableInput({ variable, value, onChange }: { variable: FormVariable; value: string; onChange: (value: string) => void }) {
  const id = `assign-var-${variable.id}`;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {variable.label}{" "}
        {variable.required ? <span className="text-danger">*</span> : <span className="font-normal tracking-normal text-subtle">(optional)</span>}
      </label>
      {variable.type === "dropdown" ? (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={FIELD}>
          <option value="">Choose…</option>
          {variable.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : (
        <input id={id} type={variable.type === "date" ? "date" : "text"} value={value} onChange={(e) => onChange(e.target.value)} className={FIELD} />
      )}
    </div>
  );
}

/**
 * "Send a form" card on Assign Forms:
 * 1. Choose a template
 * 2. Choose one or more users (filter by name or title)
 * 3. Fill in the template's variables (not the awardee's fields; they fill those in themselves)
 * Each user gets their own copy, a notice and a priority task linking to it.
 */
export default function AssignFormCard({ forms, recipients, titles, onAssign }: AssignFormCardProps) {
  const [formId, setFormId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [values, setValues] = useState<FormVariableValues>({});
  const [nameFilter, setNameFilter] = useState("");
  const [titleFilter, setTitleFilter] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const toast = useToast();

  const form = forms.find((f) => f.id === formId);
  const shown = filterRecipients(recipients, nameFilter, titleFilter);
  const allShownSelected = shown.length > 0 && shown.every((u) => selected.includes(u.id));
  const titleName = (id: string | null) => titles.find((t) => t.id === id)?.name ?? "";

  function chooseForm(id: string) {
    setFormId(id);
    // Each template has its own variables
    setValues({});
    setError("");
  }

  function toggleUser(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setError("");
  }

  function toggleAllShown() {
    const ids = shown.map((u) => u.id);
    setSelected((s) => (allShownSelected ? s.filter((id) => !ids.includes(id)) : [...new Set([...s, ...ids])]));
    setError("");
  }

  async function send(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form) return setError("Choose a form to send");
    if (selected.length === 0) return setError("Choose at least one user");
    const problems = variableValueErrors(form, values);
    if (problems.length) return setError(problems[0]);

    setSending(true);
    const failure = await onAssign(form.id, selected, values);
    setSending(false);
    if (failure) return setError(failure);

    toast(`${form.name} sent to ${selected.length} user${selected.length === 1 ? "" : "s"}`);
    setSelected([]);
    setValues({});
    setError("");
  }

  return (
    <form onSubmit={send} aria-label="Send a form" className={sectionCardClass}>
      <div className="border-b px-6 py-4">
        <h2 className="font-bold">Send a form</h2>
        <p className="mt-0.5 text-caption text-muted">
          Choose a template and the users to send it to, then fill in its variables. Each user fills in their own fields and signs it.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-divider">
        {/* 1. Form */}
        <div role="radiogroup" aria-labelledby="assign-step-form" className="min-w-0 px-6 py-4">
          <h3 id="assign-step-form" className={STEP}>
            1. Choose a form
          </h3>
          {forms.length === 0 ? (
            <p className="text-caption text-muted">No templates yet. Create one on Forms Config.</p>
          ) : (
            <ul className="flex max-h-80 flex-col gap-1.5 overflow-y-auto">
              {forms.map((f) => (
                <li key={f.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-card border px-3 py-2 transition-colors",
                      f.id === formId ? "border-primary bg-primary-light" : "hover:bg-hover",
                    )}>
                    <input type="radio" name="assign-form" checked={f.id === formId} onChange={() => chooseForm(f.id)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{f.name}</span>
                      <span className="block text-xs text-muted">
                        {f.variables.length ? `Variables: ${f.variables.map((v) => v.label).join(", ")}` : "No variables"}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 2. Users */}
        <div role="group" aria-labelledby="assign-step-users" className="min-w-0 border-t px-6 py-4 md:border-t-0">
          <h3 id="assign-step-users" className={STEP}>
            2. Choose users
          </h3>
          <div className="mb-2 flex flex-col gap-2 sm:flex-row">
            <input
              type="search"
              aria-label="Filter users by name"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              placeholder="Filter by name…"
              className={cn(inputClass, "min-w-0 flex-1 text-caption")}
            />
            <select aria-label="Filter users by title" value={titleFilter} onChange={(e) => setTitleFilter(e.target.value)} className={cn(inputClass, "text-caption")}>
              <option value="">All titles</option>
              {titles.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-1.5 font-semibold">
              <input type="checkbox" checked={allShownSelected} disabled={shown.length === 0} onChange={toggleAllShown} className="size-3.5 accent-primary" />
              Select all shown
            </label>
            <span className="text-muted">
              {selected.length} selected
              {selected.length > 0 && (
                <button type="button" onClick={() => setSelected([])} className="ml-2 font-semibold hover:text-primary">
                  Clear
                </button>
              )}
            </span>
          </div>
          {shown.length === 0 ? (
            <p className="py-4 text-center text-caption text-muted">No users match.</p>
          ) : (
            <ul className="flex max-h-64 flex-col divide-y divide-divider overflow-y-auto rounded-card border">
              {shown.map((u) => (
                <li key={u.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-hover">
                    <input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggleUser(u.id)} className="size-4 shrink-0 accent-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{u.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {u.email}
                        {titleName(u.titleId) && ` · ${titleName(u.titleId)}`}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 3. Variables */}
      <div className="flex flex-col gap-3 border-t px-6 py-4">
        <h3 className={cn(STEP, "mb-0")}>3. Fill in the variables</h3>
        {!form ? (
          <p className="text-caption text-muted">Choose a form to see its variables.</p>
        ) : form.variables.length === 0 ? (
          <p className="text-caption text-muted">This template has no variables.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {form.variables.map((v) => (
              <VariableInput
                key={v.id}
                variable={v}
                value={values[v.key] ?? ""}
                onChange={(value) => {
                  setValues((vs) => ({ ...vs, [v.key]: value }));
                  setError("");
                }}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={sending} className={cn(primaryButtonClass, "text-caption")}>
            {sending ? "Sending…" : selected.length > 1 ? `Send to ${selected.length} users` : "Send form"}
          </button>
          {error && (
            <span role="alert" className="text-caption text-danger">
              {error}
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
