import { shortDate } from "../../hoursLog/utils";
import type { AwardFormRequest, PortalRequest } from "../types";
import { changedFields } from "../utils";

/**
 * "Additional Information" cell of Request History:
 * - Hours log: project, hours and day worked, then what the intern worked on
 * - Profile: each changed field as old → new
 * - Award form: form name, then the admin's variable values, every answer, statement and the signature
 */
export default function RequestDetails({ request }: { request: PortalRequest }) {
  if (request.type === "form") return <FormDetails request={request} />;

  if (request.type === "hours") {
    const { project, hours, date, description } = request.log;

    return (
      <div className="min-w-40">
        <div className="font-semibold">
          {project} · {hours}h on {shortDate(date)}
        </div>
        <div className="mt-0.5 text-xs text-muted">{description}</div>
      </div>
    );
  }

  const changes = changedFields(request);
  if (changes.length === 0) return <span className="text-xs text-subtle">No changes</span>;

  return (
    <ul className="flex min-w-40 flex-col gap-0.5">
      {changes.map(({ key, label, before, after }) => (
        <li key={key}>
          <span className="font-semibold">{label}:</span>{" "}
          <span className="text-subtle line-through">{before || "—"}</span> →{" "}
          <span className="font-semibold text-secondary">{after || "—"}</span>
        </li>
      ))}
    </ul>
  );
}

/** Award form answers, folded away until the reviewer opens them */
function FormDetails({ request }: { request: AwardFormRequest }) {
  const { form } = request;
  const accepted = form.statements.filter((st) => st.accepted).length;

  return (
    <div className="min-w-56">
      <div className="font-semibold">
        {form.formName}
      </div>
      <div className="mt-0.5 text-xs text-muted">
        Signed "{form.signature}" on {shortDate(form.signedOn)} · {accepted} of {form.statements.length} statements agreed
      </div>
      <details className="mt-1.5">
        <summary className="cursor-pointer text-xs font-semibold text-primary">View answers</summary>
        <dl className="mt-1.5 flex flex-col gap-1 text-xs">
          {(form.variables ?? []).map((v) => (
            <div key={`var-${v.label}`}>
              <dt className="font-semibold">{v.label}</dt>
              <dd className="text-muted">{v.value || "—"}</dd>
            </div>
          ))}
          {form.fields.map((f) => (
            <div key={f.label}>
              <dt className="font-semibold">{f.label}</dt>
              <dd className="whitespace-pre-wrap text-muted">{f.value || "—"}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-2 flex flex-col gap-1 text-xs">
          {form.statements.map((st, i) => (
            <li key={i} className={st.accepted ? "" : "text-subtle"}>
              <span className="font-semibold">{st.accepted ? "Agreed:" : "Not agreed:"}</span> {st.text}
              {!st.required && <span className="text-subtle"> (optional)</span>}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
