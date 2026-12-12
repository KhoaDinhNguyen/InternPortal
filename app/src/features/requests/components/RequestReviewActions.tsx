import { useState } from "react";
import { cn } from "@lib/cn";
import { inputClass } from "@styles/ui";
import type { ReviewDecision } from "../types";

interface RequestReviewActionsProps {
  /** Unique per row; used for the note field's id */
  requestId: string;
  /** Names the request for screen readers, e.g. "hour log from Maya Chen" */
  subject: string;
  onReview: (decision: ReviewDecision, note?: string) => Promise<unknown>;
}

const BUTTON = "rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap disabled:opacity-70";
const APPROVE = cn(BUTTON, "bg-secondary text-white");
const REJECT = cn(BUTTON, "border border-red-200 bg-red-50 text-danger");

/**
 * Approve / Reject buttons for a pending request. Reject first asks for an
 * optional note, which the requester sees in their history.
 */
export default function RequestReviewActions({ requestId, subject, onReview }: RequestReviewActionsProps) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function decide(decision: ReviewDecision) {
    setBusy(true);
    await onReview(decision, decision === "rejected" ? note : undefined);
    setBusy(false);
  }

  if (rejecting) {
    const noteId = `reject-note-${requestId}`;

    return (
      <div className="flex min-w-48 flex-col gap-1.5">
        <label htmlFor={noteId} className="text-xs font-semibold text-muted">
          Rejection note (optional)
        </label>
        <input
          id={noteId}
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && decide("rejected")}
          placeholder="Reason for rejection…"
          className={cn(inputClass, "w-full px-2.5 py-1.5 text-xs")}
        />
        <div className="flex gap-1.5">
          <button type="button" disabled={busy} onClick={() => decide("rejected")} className={REJECT}>
            {busy ? "Rejecting…" : "Confirm reject"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setRejecting(false)}
            className="px-1 text-xs font-semibold text-muted hover:text-primary">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-1.5">
      <button type="button" disabled={busy} onClick={() => decide("approved")} aria-label={`Approve ${subject}`} className={APPROVE}>
        {busy ? "Approving…" : "Approve"}
      </button>
      <button type="button" disabled={busy} onClick={() => setRejecting(true)} aria-label={`Reject ${subject}`} className={REJECT}>
        Reject
      </button>
    </div>
  );
}
