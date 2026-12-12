import { useToast } from "@components/toast/toastContext";
import { useState } from "react";
import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass, sectionCardClass } from "@styles/ui";
import type { FormDraft } from "../../../lib/formsApi";
import { VARIABLE_TYPE_LABELS } from "../mockData";
import type { FormField, FormStatement, FormTemplate, FormVariable, FormVariableType } from "../types";
import { blankField, blankStatement, blankVariable, move, templateErrors, variableKey } from "../utils";

interface FormEditorProps {
  /** Template to edit; omitted for a new one */
  form?: FormTemplate;
  /** Resolves to the saved template, or an error message */
  onSave: (draft: FormDraft) => Promise<FormTemplate | string>;
  onClose: () => void;
}

const FIELD = cn(inputClass, "w-full text-caption");
const ROW_INPUT = cn(inputClass, "py-1.5 text-caption");
const SMALL = "rounded-md border px-2 py-1 text-xs font-semibold transition-colors hover:bg-hover disabled:opacity-40";
const HINT = "mb-2 text-2xs text-subtle";

const EMPTY_DRAFT: FormDraft = {
  name: "",
  heading: "{{award}}",
  subheading: "{{amount}}",
  message: "Congratulations {{name}}! We are honored to award you with the {{award}}.",
  variables: [
    { id: "v-award", key: "award", label: "Award name", type: "text", options: [], required: true },
    { id: "v-amount", key: "amount", label: "Amount", type: "text", options: [], required: true },
  ],
  fields: [{ id: "f-name", label: "Full Name", required: true }],
  statements: [{ id: "s-accept", text: "You accept the {{award}} in the amount of {{amount}}.", required: true }],
  signatureNote: "Your signature below confirms everything above is true, correct, and your own.",
};

/** Up / down / remove buttons for a variable, field or statement row */
function RowControls({ index, count, label, onMove, onRemove }: { index: number; count: number; label: string; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="flex shrink-0 gap-1">
      <button type="button" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${label} up`} className={SMALL}>
        Up
      </button>
      <button type="button" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move ${label} down`} className={SMALL}>
        Down
      </button>
      <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className={cn(SMALL, "text-danger hover:bg-red-50")}>
        Remove
      </button>
    </div>
  );
}

/**
 * Admin editor for an award form template:
 * - Name, heading, subheading and message ({{name}} and each {{variable}} are filled in per person)
 * - Variables: values the admin picks when sending the form (text, dropdown or date)
 * - Fields the awardee fills in (all text), statements to tick (required / optional), signature paragraph
 * Forms already sent and earlier submissions keep their own wording when the template changes.
 */
export default function FormEditor({ form, onSave, onClose }: FormEditorProps) {
  const [draft, setDraft] = useState<FormDraft>(() => (form ? { ...form } : EMPTY_DRAFT));
  const [error, setError] = useState("");
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<FormDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
  };
  const setVariable = (i: number, patch: Partial<FormVariable>) =>
    set({ variables: draft.variables.map((v, j) => (j === i ? { ...v, ...patch } : v)) });
  const setField = (i: number, patch: Partial<FormField>) => set({ fields: draft.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const setStatement = (i: number, patch: Partial<FormStatement>) =>
    set({ statements: draft.statements.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  /** The placeholder follows the label until the admin types their own */
  function setVariableLabel(i: number, label: string) {
    const v = draft.variables[i];
    const followsLabel = !v.key || v.key === variableKey(v.label);
    setVariable(i, followsLabel ? { label, key: variableKey(label) } : { label });
  }

  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const problems = templateErrors(draft);
    if (problems.length) return setError(problems[0]);

    setSaving(true);
    const result = await onSave(draft);
    setSaving(false);

    if (typeof result === "string") return setError(result);
    setError("");
    setDraft({ ...result });
    toast("Template saved");
  }

  return (
    <form onSubmit={save} className={sectionCardClass} aria-label={form ? `Edit ${form.name}` : "New award form template"}>
      <div className="flex items-center justify-between border-b px-6 py-4">
        <div>
          <h2 className="font-bold">{form ? `Edit: ${form.name}` : "New award form template"}</h2>
          <p className="mt-0.5 text-caption text-muted">
            Use {"{{name}}"} for the awardee's name and {"{{placeholder}}"} for each variable in the heading, message and statements.
          </p>
        </div>
        <button type="button" onClick={onClose} className="text-caption font-semibold text-muted hover:text-primary">
          Close
        </button>
      </div>

      <div className="flex flex-col gap-5 px-6 py-5">
        {/* Header */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="form-name" className={labelClass}>
              Template name <span className="text-danger">*</span>
            </label>
            <input id="form-name" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="2026 Scholarship – Winner" className={FIELD} />
          </div>
          <div>
            <label htmlFor="form-heading" className={labelClass}>
              Heading
            </label>
            <input id="form-heading" value={draft.heading} onChange={(e) => set({ heading: e.target.value })} placeholder="{{award}}" className={FIELD} />
          </div>
          <div>
            <label htmlFor="form-subheading" className={labelClass}>
              Subheading
            </label>
            <input id="form-subheading" value={draft.subheading} onChange={(e) => set({ subheading: e.target.value })} placeholder="{{amount}}" className={FIELD} />
          </div>
        </div>
        <div>
          <label htmlFor="form-message" className={labelClass}>
            Congratulations message
          </label>
          <textarea id="form-message" rows={4} value={draft.message} onChange={(e) => set({ message: e.target.value })} className={cn(FIELD, "resize-y")} />
        </div>

        {/* Variables */}
        <div>
          <div className={cn(labelClass, "mb-0.5")}>Variables</div>
          <p className={HINT}>Filled in by you when you send the form (e.g. the amount: $500 for the winner, $250 for the runner-up). The awardee doesn't type these.</p>
          <ul className="flex flex-col gap-2">
            {draft.variables.map((v, i) => (
              <li key={v.id} className="flex flex-col gap-2 rounded-card border p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input aria-label={`Variable ${i + 1} label`} value={v.label} onChange={(e) => setVariableLabel(i, e.target.value)} placeholder="Label, e.g. Amount" className={cn(ROW_INPUT, "min-w-36 flex-1")} />
                  <div className="flex items-center gap-0.5 text-caption text-muted">
                    {"{{"}
                    <input aria-label={`Variable ${i + 1} placeholder`} value={v.key} onChange={(e) => setVariable(i, { key: e.target.value })} placeholder="amount" className={cn(ROW_INPUT, "w-28 font-mono")} />
                    {"}}"}
                  </div>
                  <select aria-label={`Variable ${i + 1} type`} value={v.type} onChange={(e) => setVariable(i, { type: e.target.value as FormVariableType })} className={ROW_INPUT}>
                    {Object.entries(VARIABLE_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <input type="checkbox" checked={v.required} onChange={(e) => setVariable(i, { required: e.target.checked })} className="size-3.5 accent-primary" />
                    Required
                  </label>
                  <RowControls index={i} count={draft.variables.length} label={`variable ${i + 1}`} onMove={(d) => set({ variables: move(draft.variables, i, d) })} onRemove={() => set({ variables: draft.variables.filter((_, j) => j !== i) })} />
                </div>
                {v.type === "dropdown" && (
                  <textarea
                    aria-label={`Variable ${i + 1} options`}
                    rows={2}
                    value={v.options.join("\n")}
                    onChange={(e) => setVariable(i, { options: e.target.value.split("\n") })}
                    placeholder={"One option per line, e.g.\n$500 USD"}
                    className={cn(ROW_INPUT, "w-full resize-y")}
                  />
                )}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => set({ variables: [...draft.variables, blankVariable()] })} className={cn(SMALL, "mt-2 text-primary")}>
            + Add variable
          </button>
        </div>

        {/* Fields */}
        <div>
          <div className={cn(labelClass, "mb-0.5")}>Awardee fields</div>
          <p className={HINT}>Text boxes the awardee fills in when they open the form, such as their full name or email address.</p>
          <ul className="flex flex-col gap-2">
            {draft.fields.map((f, i) => (
              <li key={f.id} className="flex flex-wrap items-center gap-2 rounded-card border p-2">
                <input aria-label={`Field ${i + 1} label`} value={f.label} onChange={(e) => setField(i, { label: e.target.value })} placeholder="Label, e.g. Mailing Address" className={cn(ROW_INPUT, "min-w-40 flex-1")} />
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <input type="checkbox" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} className="size-3.5 accent-primary" />
                  Required
                </label>
                <RowControls index={i} count={draft.fields.length} label={`field ${i + 1}`} onMove={(d) => set({ fields: move(draft.fields, i, d) })} onRemove={() => set({ fields: draft.fields.filter((_, j) => j !== i) })} />
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => set({ fields: [...draft.fields, blankField()] })} className={cn(SMALL, "mt-2 text-primary")}>
            + Add field
          </button>
        </div>

        {/* Statements */}
        <div>
          <div className={labelClass}>Statements to agree to</div>
          <ul className="flex flex-col gap-2">
            {draft.statements.map((s, i) => (
              <li key={s.id} className="flex flex-wrap items-start gap-2 rounded-card border p-2">
                <textarea aria-label={`Statement ${i + 1}`} rows={2} value={s.text} onChange={(e) => setStatement(i, { text: e.target.value })} placeholder="You understand that…" className={cn(ROW_INPUT, "min-w-56 flex-1 resize-y")} />
                <label className="flex items-center gap-1.5 pt-1.5 text-xs font-semibold">
                  <input type="checkbox" checked={s.required} onChange={(e) => setStatement(i, { required: e.target.checked })} className="size-3.5 accent-primary" />
                  Required
                </label>
                <RowControls index={i} count={draft.statements.length} label={`statement ${i + 1}`} onMove={(d) => set({ statements: move(draft.statements, i, d) })} onRemove={() => set({ statements: draft.statements.filter((_, j) => j !== i) })} />
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => set({ statements: [...draft.statements, blankStatement()] })} className={cn(SMALL, "mt-2 text-primary")}>
            + Add statement
          </button>
        </div>

        <div>
          <label htmlFor="form-signature-note" className={labelClass}>
            Signature paragraph
          </label>
          <textarea id="form-signature-note" rows={3} value={draft.signatureNote} onChange={(e) => set({ signatureNote: e.target.value })} className={cn(FIELD, "resize-y")} />
          <p className="mt-1 text-2xs text-subtle">The awardee types their full name (Firstname Lastname); the date is added automatically.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={cn(primaryButtonClass, "text-caption")}>
            {saving ? "Saving…" : "Save template"}
          </button>
          {error && <span className="text-caption text-danger">{error}</span>}
        </div>
      </div>
    </form>
  );
}
