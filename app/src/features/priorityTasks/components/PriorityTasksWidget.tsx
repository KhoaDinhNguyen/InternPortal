import { useState } from "react";
import EmptyState from "@components/EmptyState";
import { cn } from "@lib/cn";
import type { PriorityTask } from "../types";
import { taskDate } from "../utils";
import PriorityLinkButton from "./PriorityLinkButton";

interface PriorityTasksWidgetProps {
  tasks: PriorityTask[];
  /** Closes a task the admin let the user close; resolves to an error message, or null */
  onClose: (id: string) => Promise<string | null>;
}

/**
 * White dashboard card with a red bar (above the availability card) listing the user's
 * in-progress priority tasks. Each title has an arrow button that opens / closes its description and link.
 * Tasks the admin let the user close also get "Mark as done" there.
 * Grows with the list (no scrolling). Always shown: with no tasks it says so.
 */
export default function PriorityTasksWidget({ tasks, onClose }: PriorityTasksWidgetProps) {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [closingId, setClosingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function close(id: string) {
    setClosingId(id);
    const failure = await onClose(id);
    setClosingId(null);
    setError(failure ?? "");
  }

  function toggle(id: string) {
    setOpenIds((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section aria-labelledby="priority-tasks-heading" className="overflow-hidden rounded-card border border-l-4 border-l-danger bg-surface">
      <div className="flex items-center gap-2 border-b border-divider px-5 py-3.5">
        <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-full bg-danger text-xs font-black text-white">
          !
        </span>
        <h2 id="priority-tasks-heading" className="font-bold">
          Priority tasks
        </h2>
        {tasks.length > 0 && <span className="rounded-full bg-red-50 px-2 py-px text-xs font-bold text-danger">{tasks.length}</span>}
      </div>

      {error && (
        <p role="alert" className="px-5 py-2 text-caption text-danger">
          {error}
        </p>
      )}

      {tasks.length === 0 ? (
        <EmptyState compact icon="priority" message="No priority tasks right now" />
      ) : (
        <ul className="divide-y divide-divider">
          {tasks.map((task) => {
            const open = openIds.has(task.id);
            const panelId = `priority-${task.id}`;
  
            return (
              <li key={task.id}>
                <div className="flex items-start gap-2.5 px-5 py-2.5">
                  <span className="min-w-0 flex-1 text-sm leading-snug font-semibold">{task.title}</span>
                  <button
                    type="button"
                    onClick={() => toggle(task.id)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    aria-label={`${open ? "Hide" : "Show"} details for ${task.title}`}
                    className="flex size-6.5 shrink-0 items-center justify-center rounded-md border text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-danger">
                    <span aria-hidden="true" className={cn("text-lg leading-none transition-transform", open ? "-rotate-90" : "rotate-90")}>
                      ›
                    </span>
                  </button>
                </div>
  
                {open && (
                  <div id={panelId} className="flex flex-col gap-2 bg-slate-50 px-5 py-3">
                    {task.description ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{task.description}</p>
                    ) : (
                      <p className="text-sm text-muted">No extra details.</p>
                    )}
                    {(task.link || task.userCanClose) && (
                      <div className="flex flex-wrap gap-2">
                        {task.link && <PriorityLinkButton link={task.link} className="bg-danger text-white hover:bg-red-700" />}
                        {task.userCanClose && (
                          <button
                            type="button"
                            disabled={closingId === task.id}
                            onClick={() => close(task.id)}
                            aria-label={`Mark ${task.title} as done`}
                            className="rounded-md border border-secondary/40 bg-surface px-3 py-1 text-xs font-bold text-secondary hover:bg-secondary/10 disabled:opacity-60">
                            {closingId === task.id ? "Closing…" : "Mark as done"}
                          </button>
                        )}
                      </div>
                    )}
                    <div className="text-xs text-muted">
                      From {task.createdByName} · {taskDate(task.createdAt)}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
