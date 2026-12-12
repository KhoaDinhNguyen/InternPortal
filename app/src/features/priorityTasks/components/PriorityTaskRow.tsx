import { useState } from "react";
import Avatar from "@icons/Avatar";
import { cn } from "@lib/cn";
import { pillClass } from "@styles/ui";
import type { AssignableUser } from "../hooks";
import type { InternalPage, PriorityTask, PriorityTaskInput } from "../types";
import { taskDate } from "../utils";
import PriorityLinkButton from "./PriorityLinkButton";
import PriorityTaskForm from "./PriorityTaskForm";

interface PriorityTaskRowProps {
  task: PriorityTask;
  users: AssignableUser[];
  pages: InternalPage[];
  /** Each resolves to an error message, or null */
  onUpdate: (id: string, input: PriorityTaskInput) => Promise<string | null>;
  onClose: (id: string) => Promise<string | null>;
  onDismiss: (id: string) => Promise<string | null>;
  onDelete: (id: string) => Promise<string | null>;
}

const STATUS_PILL = {
  in_progress: { label: "IN PROGRESS", className: "bg-red-50 text-danger" },
  closed: { label: "CLOSED", className: "bg-secondary/10 text-secondary" },
  dismissed: { label: "DISMISSED", className: "bg-neutral-100 text-muted" },
} as const;

const ACTION = "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60";

/**
 * One priority task on the admin tab.
 * - In progress: Edit (inline), Close (done) and Dismiss (no longer needed) — both move it to history
 * - History: who closed / dismissed it and when, plus "Delete permanently" (asks first)
 */
export default function PriorityTaskRow({ task, users, pages, onUpdate, onClose, onDismiss, onDelete }: PriorityTaskRowProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inProgress = task.status === "in_progress";
  const pill = STATUS_PILL[task.status];

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    const failure = await action();
    setBusy(false);
    setError(failure ?? "");
  }

  return (
    <li className={cn("flex flex-col gap-2 px-5 py-3.5", inProgress && "border-l-4 border-l-danger")}>
      <div className="flex flex-wrap items-start gap-3">
        <Avatar name={task.userName} size={32} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{task.title}</div>
          <div className="text-xs text-muted">
            For <span className="font-semibold">{task.userName}</span>
            {task.userName !== task.userEmail && ` (${task.userEmail})`} · created {taskDate(task.createdAt)} by {task.createdByName}
            {task.updatedAt && ` · edited ${taskDate(task.updatedAt)}`}
            {task.userCanClose && " · the user can close it"}
          </div>
          {!inProgress && task.closedAt && (
            <div className="text-xs text-muted">
              {task.status === "closed" ? "Closed" : "Dismissed"} {taskDate(task.closedAt)} by {task.closedByName}
            </div>
          )}
        </div>
        <span className={cn(pillClass, pill.className, "shrink-0")}>{pill.label}</span>
      </div>

      {!editing && (task.description || task.link) && (
        <div className="flex flex-col gap-1.5 sm:pl-11">
          {task.description && <p className="text-caption whitespace-pre-wrap text-muted">{task.description}</p>}
          {task.link && <PriorityLinkButton link={task.link} className="self-start border text-primary hover:bg-primary-light" />}
        </div>
      )}

      {editing ? (
        <div className="rounded-card border bg-neutral-50 p-3 sm:ml-11">
          <PriorityTaskForm
            users={users}
            pages={pages}
            task={task}
            onSave={async (input) => {
              const failure = await onUpdate(task.id, input);
              if (!failure) setEditing(false);
              return failure;
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 sm:pl-11">
          {inProgress ? (
            <>
              <button type="button" disabled={busy} onClick={() => setEditing(true)} className={cn(ACTION, "hover:bg-hover")}>
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => onClose(task.id))}
                aria-label={`Close ${task.title}`}
                className={cn(ACTION, "border-secondary/40 text-secondary hover:bg-secondary/10")}>
                Close
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => onDismiss(task.id))}
                aria-label={`Dismiss ${task.title}`}
                className={cn(ACTION, "text-muted hover:bg-hover")}>
                Dismiss
              </button>
            </>
          ) : confirmDelete ? (
            <>
              <span className="text-xs font-semibold text-danger">Delete this task for good?</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => onDelete(task.id))}
                className={cn(ACTION, "border-red-200 bg-red-50 text-danger hover:bg-red-100")}>
                Delete permanently
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmDelete(false)} className={cn(ACTION, "hover:bg-hover")}>
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label={`Delete ${task.title}`}
              className={cn(ACTION, "text-danger hover:border-red-200 hover:bg-red-50")}>
              Delete
            </button>
          )}
          {error && <span className="text-xs text-danger">{error}</span>}
        </div>
      )}
    </li>
  );
}
