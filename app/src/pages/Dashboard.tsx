import PageHeader from "@components/PageHeader";
import { useConfirmed } from "@components/toast/toastContext";
import { widePageClass } from "@styles/ui";
import AnnouncementsWidget from "../features/announcements/components/AnnouncementsWidget";
import CalendarWidget from "../features/calendar/components/CalendarWidget";
import QuickDocsWidget from "../features/quickDocs/components/QuickDocsWidget";
import QuickLinksNav from "../features/quickLinks/components/QuickLinksNav";
import TodoWidget from "../features/todo/components/TodoWidget";
import PriorityTasksWidget from "../features/priorityTasks/components/PriorityTasksWidget";
import { useMyPriorityTasks } from "../features/priorityTasks/hooks";
import AvailabilityWidget from "../features/availability/components/AvailabilityWidget";
import { useMyAvailability } from "../features/availability/hooks";
import { useAuth } from "../features/login/useAuth";
import { usePortal } from "../layouts/usePortal";

/**
 * Dashboard page (inside `PortalLayout`), includes:
 * - Greeting
 * - Quick links bar
 * - Announcements + to-do on the left; priority tasks (light red, always shown),
 *   availability, calendar + quick docs on the right
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const { announcements, todos, calendar, docs, quickLinks } = usePortal();
  const priorityTasks = useMyPriorityTasks();
  const confirmed = useConfirmed();
  const { availability } = useMyAvailability();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = user?.profile?.preferredName || user?.profile?.name?.split(" ")[0] || "there";

  return (
    // The wide page width, so the Announcements column gets room
    <div className={widePageClass}>
      <PageHeader title={`${greeting}, ${firstName}`} description="Here's what's new for you today." />

      {/* `data-tour` marks what the walkthrough points at (features/tour/steps.ts) */}
      <div data-tour="quick-links">
        <QuickLinksNav linkStore={quickLinks} />
      </div>

      {/* Main grid: one column until lg, then announcements + to-do take the spare width next to a fixed-width right column */}
      <div className="flex flex-col items-start gap-4 lg:flex-row">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
          <div data-tour="announcements">
            <AnnouncementsWidget annStore={announcements} />
          </div>
          <div data-tour="todo">
            <TodoWidget todoStore={todos} />
          </div>
        </div>
        <div className="flex w-full shrink-0 flex-col gap-4 lg:w-80">
          <div data-tour="priority-tasks">
            <PriorityTasksWidget tasks={priorityTasks.tasks} onClose={confirmed(priorityTasks.close, "Priority task closed")} />
          </div>
          <div data-tour="availability">
            <AvailabilityWidget availability={availability} />
          </div>
          <div data-tour="calendar">
            <CalendarWidget calendarStore={calendar} />
          </div>
          <div data-tour="quick-docs">
            <QuickDocsWidget docStore={docs} />
          </div>
        </div>
      </div>
    </div>
  );
}
