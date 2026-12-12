import { useState } from "react";
import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass, sectionCardClass } from "@styles/ui";
import type { FormForMe } from "../../../lib/formsApi";
import { longDate } from "../../hoursLog/utils";
import { TODAY } from "../../hoursLog/mockData";
import type { FormAnswers } from "../types";
import { answersErrors, fillPlaceholders } from "../utils";
import SubmittedFormView from "./SubmittedFormView";

interface AwardFormViewProps {
  data: FormForMe;
  /** The awardee's name: used for {{name}} and the signature hint */
  name: string;
  /** Resolves to an error message, or null once sent */
  onSubmit: (answers: FormAnswers) => Promise<string | null>;
}

const FIELD = cn(inputClass, "w-full");

/**
 * An award form as the awardee sees it: congratulations header, fields, statements to
 * tick (optional ones marked), and a typed signature with today's date.
 * - Pending / approved submission: shows what was submitted, read-only, with the signature
 * - Rejected: shows the admin's note above the form so it can be fixed and resent
 * - Admin preview: everything is shown but can't be sent (a template shows each variable as [Its label])
 */
export default function AwardFormView({ data, name, onSubmit }: AwardFormViewProps) {
  const { form, values: variableValues, preview, submission, recipient } = data;
  const fill = (text: string) => fillPlaceholders(text, variableValues, name);
  const heading = fill(form.heading) || form.name;
  const subheading = fill(form.subheading);

  const [values, setValues] = useState<Record<string, string>>({});
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [signature, setSignature] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  const locked = submission && submission.status !== "rejected";

  async function send(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) return;

    const answers = { values, accepted, signature };
    const problems = answersErrors(form, answers);
    setErrors(problems);
    if (problems.length) return;

    setSending(true);
    const failure = await onSubmit(answers);
    setSending(false);
    if (failure) setErrors([failure]);
  }

  return (
    <div className={sectionCardClass}>
      <div className="border-b bg-primary-light px-6 py-5 text-center">
        <div className="text-sm font-bold text-primary">Lalaforever Inc.</div>
        <h1 className="mt-1 text-lg font-extrabold">{heading}</h1>
        {subheading && <div className="text-sm font-semibold text-secondary">{subheading}</div>}
      </div>

      {preview && (
        <p role="note" className="border-b bg-amber-50 px-6 py-2.5 text-caption text-amber-800">
          {recipient
            ? `Preview of the form sent to ${recipient.name}. Admins can't submit it.`
            : "Template preview. Variables show as [their label] until you send the form. Admins can't submit it."}
        </p>
      )}

      {locked ? (
        <SubmittedFormView submission={submission} />
      ) : (
        <form onSubmit={send} className="flex flex-col gap-5 px-6 py-5">
          {submission?.status === "rejected" && (
            <p role="alert" className="rounded-card border-l-3 border-danger bg-red-50 px-3 py-2 text-caption">
              Your last submission wasn't approved{submission.adminNote ? `: "${submission.adminNote}"` : "."} Please fix it and send it again.
            </p>
          )}

          <p className="text-sm leading-relaxed whitespace-pre-wrap">{fill(form.message)}</p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {form.fields.map((f) => (
              <div key={f.id}>
                <label htmlFor={`field-${f.id}`} className={labelClass}>
                  {f.label} {f.required ? <span className="text-danger">*</span> : <span className="font-normal tracking-normal text-subtle">(optional)</span>}
                </label>
                <input
                  id={`field-${f.id}`}
                  type="text"
                  value={values[f.id] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  className={FIELD}
                />
              </div>
            ))}
          </div>

          {form.statements.length > 0 && (
            <fieldset className="flex flex-col gap-2">
              <legend className={labelClass}>Tick each statement you agree to</legend>
              {form.statements.map((s) => (
                <label key={s.id} className="flex items-start gap-2.5 rounded-card border px-3 py-2 text-caption leading-relaxed">
                  <input
                    type="checkbox"
                    checked={!!accepted[s.id]}
                    onChange={(e) => setAccepted((a) => ({ ...a, [s.id]: e.target.checked }))}
                    className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
                  />
                  <span>
                    {fill(s.text)}{" "}
                    {s.required ? <span className="text-danger">*</span> : <span className="text-subtle">(optional)</span>}
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          <div className="flex flex-col gap-3 rounded-card bg-neutral-50 p-4">
            <p className="text-caption leading-relaxed">{form.signatureNote}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem]">
              <div>
                <label htmlFor="form-signature" className={labelClass}>
                  SIGNATURE (Firstname Lastname) <span className="text-danger">*</span>
                </label>
                <input
                  id="form-signature"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder={name.includes(" ") ? name : "Firstname Lastname"}
                  className={cn(FIELD, "font-semibold italic")}
                />
              </div>
              <div>
                <div className={labelClass}>Date</div>
                <div className="rounded-lg border bg-surface px-3 py-2 text-sm text-muted">{longDate(TODAY)}</div>
              </div>
            </div>
          </div>

          {errors.length > 0 && (
            <ul role="alert" className="list-inside list-disc text-caption text-danger">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <button type="submit" disabled={preview || sending} className={cn(primaryButtonClass, "self-start")}>
            {preview ? "Submit (disabled in preview)" : sending ? "Sending…" : "Sign and submit"}
          </button>
        </form>
      )}
    </div>
  );
}
