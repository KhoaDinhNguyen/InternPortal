import { useSearchParams } from "react-router";
import PageHeader from "@components/PageHeader";
import { widePageClass } from "@styles/ui";
import MyAvailability from "../features/availability/components/MyAvailability";
import ScheduleOverview from "../features/schedule/components/ScheduleOverview";
import ScheduleTabs from "../features/schedule/components/ScheduleTabs";
import { SCHEDULE_TABS } from "../features/schedule/mockData";
import { schedulePanelId, scheduleTabId, tabFromParam } from "../features/schedule/utils";
import { useAuth } from "../features/login/useAuth";

/**
 * Schedule page, for every role:
 * - Tab 1 "Schedule": team availability, plus events and meetings (added by admins
 *   and the people they allow; they show up in Announcements and on the calendar)
 * - Tab 2 "My Availability": the user's weekly hours and exceptions
 * The tab is kept in the address (`?tab=availability`) so links can open it.
 */
export default function SchedulePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = tabFromParam(params.get("tab"));

  return (
    <div className={widePageClass}>
      <PageHeader
        title="Schedule"
        description="See when your team is available, and upcoming meetings. Set your own hours under My Availability."
      />

      <ScheduleTabs tab={tab} onChange={(next) => setParams(next === "schedule" ? {} : { tab: next }, { replace: true })} />

      {SCHEDULE_TABS.map((t) => (
        <div key={t.id} role="tabpanel" id={schedulePanelId(t.id)} aria-labelledby={scheduleTabId(t.id)} hidden={t.id !== tab}>
          {t.id === tab &&
            (t.id === "schedule" ? (
              <ScheduleOverview myId={user?.id ?? ""} myTitleId={user?.titleId ?? null} isAdmin={user?.role === "admin"} />
            ) : (
              <MyAvailability />
            ))}
        </div>
      ))}
    </div>
  );
}
