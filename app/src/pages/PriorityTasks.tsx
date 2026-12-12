import PageHeader from "@components/PageHeader";
import { useConfirmed } from "@components/toast/toastContext";
import { narrowPageClass } from "@styles/ui";
import { useState } from "react";
import { cn } from "@lib/cn";
import { sectionCardClass } from "@styles/ui";
import { useFormAssignments } from "../features/forms/hooks";
import PriorityTaskForm from "../features/priorityTasks/components/PriorityTaskForm";
import PriorityTaskList from "../features/priorityTasks/components/PriorityTaskList";
import { usePriorityTasksAdmin } from "../features/priorityTasks/hooks";
import { INTERNAL_PAGES } from "../features/priorityTasks/mockData";

type View = "current" | "history";

/**
 * Admin-only Priority Tasks page, with two sub-tabs at the top:
 * - Current: create a task, then edit, close or dismiss in-progress ones
 * - History: closed / dismissed tasks, which can be deleted permanently
 * Both lists filter by user name and show 5 per page.
 */
export default function PriorityTasksPage() {
  const store = usePriorityTasksAdmin();
  const { assignments } = useFormAssignments();
  const [view, setView] = useState<View>("current");

  // Links can point at any portal page or a sent award form (which must belong to the task's user)
  const pages = [...INTERNAL_PAGES, ...assignments.map((a) => ({ path: `/forms/${a.id}`, label: `Form: ${a.template.name} (${a.userName})` }))];
  const confirmed = useConfirmed();
  const rowProps = {
    users: store.users,
    pages,
    onUpdate: confirmed(store.update, "Priority task updated"),
    onClose: confirmed(store.close, "Priority task closed"),
    onDismiss: confirmed(store.dismiss, "Priority task dismissed"),
    onDelete: confirmed(store.remove, "Priority task deleted"),
  };

  const tabs: { id: View; label: string; count: number }[] = [
    { id: "current", label: "Current priority tasks", count: store.current.length },
    { id: "history", label: "Priority task history", count: store.history.length },
  ];

  return (
    <div className={narrowPageClass}>
      <PageHeader title="Priority Tasks" description="Urgent to-dos shown at the top of a user's dashboard until you close or dismiss them." />

      <div role="tablist" aria-label="Priority task lists" className="flex gap-1 border-b">
        {tabs.map((t) => {
          const active = view === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(t.id)}
              className={cn(
                "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors",
                active ? "border-primary font-bold text-primary" : "border-transparent font-medium hover:text-primary",
              )}>
              {t.label}
              <span className={cn("rounded-full px-1.5 text-xs", active ? "bg-primary text-white" : "bg-line")}>{t.count}</span>
            </button>
          );
        })}
      </div>

      {view === "current" ? (
        <>
          <div className={sectionCardClass}>
            <div className="border-b px-5 py-3.5">
              <h2 className="font-bold">New priority task</h2>
            </div>
            <div className="px-5 py-4">
              <PriorityTaskForm users={store.users} pages={pages} onSave={confirmed(store.create, "Priority task sent")} />
            </div>
          </div>
          <PriorityTaskList
            heading="In progress"
            tasks={store.current}
            emptyText="No priority tasks in progress"
            loading={store.loading}
            {...rowProps}
          />
        </>
      ) : (
        <PriorityTaskList
          heading="History"
          tasks={store.history}
          emptyText="No closed or dismissed tasks yet"
          loading={store.loading}
          {...rowProps}
        />
      )}
    </div>
  );
}
