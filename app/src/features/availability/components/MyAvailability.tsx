import SkeletonRows from "@components/Skeleton";
import { useConfirmed } from "@components/toast/toastContext";
import { cn } from "@lib/cn";
import { sectionCardClass } from "@styles/ui";
import { useMyAvailability } from "../hooks";
import { UPCOMING_DAYS } from "../mockData";
import { localDateKey, upcomingDays, upcomingOverrides } from "../utils";
import DayList from "./DayList";
import OverridesCard from "./OverridesCard";
import WeeklyScheduleEditor from "./WeeklyScheduleEditor";

/**
 * The signed-in user's own availability (second tab of the Schedule page):
 * the repeating weekly schedule, date exceptions, and the next 7 days with both applied.
 */
export default function MyAvailability() {
  const { availability, saveWeekly, saveOverride, removeOverride } = useMyAvailability();
  const today = localDateKey(new Date());
  const confirmed = useConfirmed();

  if (!availability) return <SkeletonRows rows={6} label="Loading your availability" className="rounded-card border bg-surface" />;

  return (
    <div className="flex flex-col items-start gap-5 lg:flex-row">
      <div className="flex w-full min-w-0 flex-1 flex-col gap-5">
        <WeeklyScheduleEditor saved={availability.weekly} onSave={confirmed(saveWeekly, "Weekly schedule saved")} />
        <OverridesCard
          overrides={upcomingOverrides(availability.overrides, today)}
          today={today}
          onSave={confirmed(saveOverride, "Exception saved")}
          onRemove={confirmed(removeOverride, "Exception removed")}
        />
      </div>

      <section aria-labelledby="next-days-heading" className={cn(sectionCardClass, "w-full shrink-0 lg:sticky lg:top-6 lg:w-80")}>
        <div className="border-b px-5 py-3.5">
          <h2 id="next-days-heading" className="font-bold">
            Next {UPCOMING_DAYS} days
          </h2>
          <p className="mt-0.5 text-caption text-muted">From your saved schedule and exceptions.</p>
        </div>
        <div className="px-5 py-1">
          <DayList days={upcomingDays(availability, today, UPCOMING_DAYS)} today={today} />
        </div>
      </section>
    </div>
  );
}
