import EmptyState from "@components/EmptyState";
import SkeletonRows from "@components/Skeleton";
import { Link } from "react-router";
import { cn } from "@lib/cn";
import { pillClass, primaryButtonClass, sectionCardClass } from "@styles/ui";
import { formatDate } from "../../requests/utils";
import { useFormPdf } from "../hooks";
import type { AssignmentRow } from "../types";
import { ASSIGNMENT_STATUS_META, needsCompleting } from "../utils";
import DownloadPdfButton from "./DownloadPdfButton";

interface MyFormsListProps {
  heading: string;
  forms: AssignmentRow[];
  loading: boolean;
  emptyText: string;
}

/**
 * One list on the user's Forms page. Forms still to complete get "Complete the form";
 * completed ones get "View", which shows what was submitted and the signature.
 * Every form can be downloaded as a PDF (a blank copy until it's been submitted).
 */
export default function MyFormsList({ heading, forms, loading, emptyText }: MyFormsListProps) {
  const pdf = useFormPdf();
  return (
    <div className={sectionCardClass}>
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h2 className="font-bold">{heading}</h2>
        {!loading && <span className="text-caption text-muted">{forms.length}</span>}
      </div>

      {loading ? (
        <SkeletonRows rows={2} label={`Loading ${heading.toLowerCase()}`} />
      ) : forms.length === 0 ? (
        <EmptyState icon="forms" message={emptyText} compact />
      ) : (
        <ul className="divide-y divide-divider">
          {forms.map((f) => {
            const status = ASSIGNMENT_STATUS_META[f.status];
            const toComplete = needsCompleting(f.status);
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-6 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{f.template.name}</div>
                  <div className="text-xs text-muted">
                    Sent {formatDate(f.assignedAt)}
                    {f.submittedAt && ` · submitted ${formatDate(f.submittedAt)}`}
                    {f.status === "rejected" && " · not approved, please fix it and send it again"}
                  </div>
                </div>
                <span className={cn(pillClass, status.className)}>{status.label}</span>
                <DownloadPdfButton assignmentId={f.id} formName={f.template.name} busyId={pdf.busyId} download={pdf.download} />
                {toComplete ? (
                  <Link to={`/forms/${f.id}`} className={cn(primaryButtonClass, "px-3 py-1.5 text-caption")}>
                    Complete the form
                  </Link>
                ) : (
                  <Link
                    to={`/forms/${f.id}`}
                    aria-label={`View ${f.template.name}`}
                    className="rounded-md border px-3 py-1.5 text-caption font-semibold text-primary hover:bg-primary-light">
                    View
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
