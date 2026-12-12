import EmptyState from "@components/EmptyState";
import SkeletonRows from "@components/Skeleton";
import { useState } from "react";
import { Link } from "react-router";
import { cn } from "@lib/cn";
import { inputClass, pillClass, sectionCardClass } from "@styles/ui";
import { formatDate } from "../../requests/utils";
import { useFormPdf } from "../hooks";
import type { AssignmentRow } from "../types";
import { ASSIGNMENT_STATUS_META, filterAssignments } from "../utils";
import DownloadPdfButton from "./DownloadPdfButton";

interface SentFormsListProps {
  assignments: AssignmentRow[];
  loading: boolean;
}

/**
 * "Sent forms" card on Assign Forms: every form sent, newest first, with its variable values
 * and status. Sent forms can't be deleted, and stay here after their template is deleted.
 * Each can be downloaded as a PDF: with the answers once submitted, otherwise a blank copy.
 */
export default function SentFormsList({ assignments, loading }: SentFormsListProps) {
  const [query, setQuery] = useState("");
  const shown = filterAssignments(assignments, query);
  const pdf = useFormPdf();

  return (
    <div className={sectionCardClass}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
        <div>
          <h2 className="font-bold">Sent forms</h2>
          <p className="mt-0.5 text-caption text-muted">Sent forms are kept, even when their template is deleted.</p>
        </div>
        <input
          type="search"
          aria-label="Filter sent forms"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by user or form…"
          className={cn(inputClass, "text-caption sm:w-56")}
        />
      </div>

      {loading ? (
        <SkeletonRows rows={3} label="Loading sent forms" />
      ) : shown.length === 0 ? (
        <EmptyState icon="send" message={assignments.length ? "No sent forms match" : "No forms sent yet"} />
      ) : (
        <ul className="divide-y divide-divider">
          {shown.map((a) => {
            const status = ASSIGNMENT_STATUS_META[a.status];
            const values = a.template.variables.map((v) => `${v.label}: ${a.values[v.key] || "—"}`).join(" · ");
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-6 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">
                    {a.userName} <span className="font-normal text-muted">· {a.template.name}</span>
                  </div>
                  {values && <div className="text-xs">{values}</div>}
                  <div className="text-xs text-muted">
                    Sent {formatDate(a.assignedAt)} by {a.assignedByName}
                  </div>
                </div>
                <span className={cn(pillClass, status.className)}>{status.label}</span>
                <DownloadPdfButton
                  assignmentId={a.id}
                  formName={`${a.template.name} for ${a.userName}`}
                  busyId={pdf.busyId}
                  download={pdf.download}
                  className="px-2.5 py-1 text-xs"
                />
                <Link
                  to={`/forms/${a.id}`}
                  aria-label={`Open ${a.template.name} sent to ${a.userName}`}
                  className="rounded-md border px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-light">
                  Open
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
