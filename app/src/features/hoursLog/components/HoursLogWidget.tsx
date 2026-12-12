import { useConfirmed } from "@components/toast/toastContext";
import PageHeader from "@components/PageHeader";
import type { HoursStore } from "../types";
import { useHoursWeek } from "../hooks";
import {
  countedEntries,
  formatHours,
  formatPeriod,
  isInPeriod,
  loggedEntries,
  longDate,
  pendingEntries,
  reserveFillable,
  reserveSummary,
  sumHours,
} from "../utils";
import PostHoursLog from "./PostHoursLog";
import HoursBar from "./HoursBar";
import HoursEntry from "./HoursEntry";
import WeekNavigator from "./WeekNavigator";
import RequirementCard from "./RequirementCard";
import ReserveCard from "./ReserveCard";

interface HoursLogWidgetProps {
  /** Mount once `hoursStore.loading` is false: the first week shown depends on the internship dates */
  hoursStore: HoursStore;
}

/**
 * Hours Log page content:
 * - Heading with the internship dates and this week's / the internship's approved totals
 * - Weekly and internship requirement progress, outside the log card, and the reserved hours
 *   (approved hours over the weekly target, saved automatically to fill a short week)
 * - Log card: week navigation, hours bar, the selected day's entries with their approval
 *   status, and the form to log new hours
 *
 * Only approved hours inside the internship count toward the requirements, and
 * only days inside the internship can be logged.
 */
export default function HoursLogWidget({ hoursStore }: HoursLogWidgetProps) {
  const { entries, requirements, logHours, reserveUses, applyReserve } = hoursStore;
  const { startDate, endDate, weeklyHours, internshipHours } = requirements;
  const { selectedWeek, canGoBack, canGoForward, viewDate, setViewDate, moveWeek } = useHoursWeek(requirements);

  const inWeek = (date: string) => selectedWeek.includes(date);
  const counted = countedEntries(entries, requirements);
  const pending = pendingEntries(entries, requirements);

  const weekApproved = sumHours(counted.filter((e) => inWeek(e.date)));
  const weekPending = sumHours(pending.filter((e) => inWeek(e.date)));
  // Reserved hours: earned automatically over the weekly target, used on short weeks by choice
  const reserve = reserveSummary(counted, reserveUses, weeklyHours);
  const weekStart = selectedWeek[0];
  const weekReserved = reserve.usedByWeek[weekStart] ?? 0;
  const weekInInternship = selectedWeek.some((d) => isInPeriod(d, requirements));
  const fillable = weekInInternship ? reserveFillable(weekApproved, weekReserved, weeklyHours, reserve.balance) : 0;

  // Reserved hours were already approved and counted, so they don't add to the internship total
  const internshipApproved = sumHours(counted);
  const internshipPending = sumHours(pending);
  const approvedToDate = sumHours(counted.filter((e) => e.date <= viewDate));

  const dayEntries = entries.filter((e) => e.date === viewDate);
  const dayLogged = sumHours(loggedEntries(dayEntries));

  const periodLabel = formatPeriod(requirements);
  const disabledReason = isInPeriod(viewDate, requirements)
    ? null
    : startDate && viewDate < startDate
      ? `Your internship starts on ${longDate(startDate)}. Hours can't be logged before then.`
      : `Your internship ended on ${longDate(endDate ?? viewDate)}. Hours after that can't be logged.`;

  const confirmed = useConfirmed();
  const submit = confirmed(
    (description: string, hours: string, project: string) => logHours({ date: viewDate, description, project, hours: parseFloat(hours) }),
    "Hours logged — waiting for approval",
  );

  return (
    <div className="w-full">
      <div className="pb-5">
        <PageHeader
          title="Hours Log"
          description={
            periodLabel ? (
              <>
                Internship: <strong className="text-ink">{periodLabel}</strong>
              </>
            ) : (
              "Your internship dates haven't been set yet. Ask an admin to add them."
            )
          }
          actions={
            <div className="flex flex-col items-end">
              <span className="text-sm font-bold text-primary">{formatHours(weekApproved)} approved this week</span>
              <span className="text-xs text-muted">{formatHours(internshipApproved)} approved this internship</span>
            </div>
          }
        />
      </div>

      {/* Requirement progress sits above the log card, side by side from sm up */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <RequirementCard
          label="Weekly requirement"
          approved={weekApproved}
          reserved={weekReserved}
          pending={weekPending}
          requirement={weeklyHours}
        />
        <RequirementCard
          label="Internship requirement"
          approved={internshipApproved}
          pending={internshipPending}
          requirement={internshipHours}
          tone="purple"
        />
        {weeklyHours > 0 && (
          <div className="sm:col-span-2">
            <ReserveCard balance={reserve.balance} weekReserved={weekReserved} fillable={fillable} weekStart={weekStart} onApply={applyReserve} />
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-card border bg-surface">
        {/* Week overview */}
        <div className="pt-4">
          <WeekNavigator week={selectedWeek} canGoBack={canGoBack} canGoForward={canGoForward} moveWeek={moveWeek} />

          <HoursBar
            entries={loggedEntries(entries)}
            week={selectedWeek}
            viewDate={viewDate}
            setViewDate={setViewDate}
            period={requirements}
          />
        </div>

        {/* Selected day entries + log form */}
        <div className="flex flex-col border-t border-divider">
          <div className="flex-1 px-5 pt-2.5">
            {/** Date display + number of hours  */}
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold">
                {new Date(viewDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
              </span>
              <span className="font-semibold text-primary">{formatHours(dayLogged)} logged</span>
            </div>

            {!dayEntries.length ? (
              <p className="pt-2 pb-3 text-center text-sm">No hours logged for this day</p>
            ) : (
              <div className="mb-3 flex flex-col gap-0.5">
                {dayEntries.map((e) => (
                  <HoursEntry entry={e} key={e.id} outsidePeriod={!isInPeriod(e.date, requirements)} />
                ))}
              </div>
            )}

            {/** Running total of approved hours up to and including the selected day */}
            <div className="flex justify-between gap-2.5 border-t border-divider pt-2 pb-3 text-xs text-muted">
              <span>Approved through this day</span>
              <strong className="text-primary">{formatHours(approvedToDate)} counted to date</strong>
            </div>
          </div>

          <PostHoursLog logHours={submit} disabledReason={disabledReason} />
        </div>
      </div>
    </div>
  );
}
