import { cn } from "@lib/cn";
import { labelClass } from "@styles/ui";
import { longDate } from "../../hoursLog/utils";
import { formatDate } from "../../requests/utils";
import type { AwardFormRequest } from "../../requests/types";

/**
 * A submitted award form, read-only, from the wording the awardee signed: status, answers,
 * the statements they agreed to, and their signature with the date.
 */
export default function SubmittedFormView({ submission }: { submission: AwardFormRequest }) {
  const { form } = submission;

  return (
    <div className="flex flex-col gap-5 px-6 py-5">
      <p role="status" className={cn("rounded-card px-3 py-2 text-caption font-semibold", submission.status === "approved" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary")}>
        {submission.status === "approved" ? "Approved." : "Waiting for review."}{" "}
        <span className="font-normal">Submitted {formatDate(submission.submittedAt)}.</span>
      </p>

      <p className="text-sm leading-relaxed whitespace-pre-wrap">{form.header}</p>

      {form.fields.length > 0 && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {form.fields.map((f) => (
            <div key={f.label}>
              <dt className={labelClass}>{f.label}</dt>
              <dd className="rounded-lg border bg-neutral-50 px-3 py-2 text-sm whitespace-pre-wrap">{f.value || "—"}</dd>
            </div>
          ))}
        </dl>
      )}

      {form.statements.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className={labelClass}>Statements</div>
          <ul className="flex flex-col gap-2">
            {form.statements.map((s, i) => (
              <li key={i} className={cn("rounded-card border px-3 py-2 text-caption leading-relaxed", !s.accepted && "text-subtle")}>
                <span className="font-semibold">{s.accepted ? "Agreed:" : "Not agreed:"}</span> {s.text}
                {!s.required && <span className="text-subtle"> (optional)</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-card bg-neutral-50 p-4">
        <p className="text-caption leading-relaxed">{form.signatureNote}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem]">
          <div>
            <div className={labelClass}>Signature</div>
            <div className="rounded-lg border bg-surface px-3 py-2 text-sm font-semibold italic">{form.signature}</div>
          </div>
          <div>
            <div className={labelClass}>Date</div>
            <div className="rounded-lg border bg-surface px-3 py-2 text-sm text-muted">{longDate(form.signedOn)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
