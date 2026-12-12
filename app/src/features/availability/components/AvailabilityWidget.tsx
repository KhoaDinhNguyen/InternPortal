import { Link } from "react-router";
import Card from "@components/Card";
import CardHeader from "@components/CardHeader";
import { Skeleton } from "@components/Skeleton";
import { cn } from "@lib/cn";
import { primaryButtonClass, toggleChipClass } from "@styles/ui";
import { WIDGET_DAYS } from "../mockData";
import type { Availability } from "../types";
import { hasAvailability, localDateKey, upcomingDays } from "../utils";
import DayList from "./DayList";

interface AvailabilityWidgetProps {
  /** Null while loading */
  availability: Availability | null;
}

/**
 * Dashboard card: the signed-in user's hours today and the next few days
 * (weekly schedule with exceptions applied), with an Edit link to My Availability on the Schedule page.
 * Until anything is set, it asks the user to set their weekly hours.
 */
export default function AvailabilityWidget({ availability }: AvailabilityWidgetProps) {
  const today = localDateKey(new Date());

  return (
    <Card>
      <CardHeader
        title="Availability"
        action={
          <Link to="/schedule?tab=availability" className={toggleChipClass(false)}>
            Edit
          </Link>
        }
      />

      <div className="px-5 py-3.5">
        {!availability ? (
          <div role="status" aria-label="Loading availability" className="flex flex-col gap-2.5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className={i % 2 ? "h-4 w-2/3" : "h-4 w-5/6"} />
            ))}
          </div>
        ) : hasAvailability(availability, today) ? (
          <DayList days={upcomingDays(availability, today, WIDGET_DAYS)} today={today} />
        ) : (
          <div className="flex flex-col items-start gap-2.5">
            <p className="text-sm text-muted">Set the hours you can usually work once. Next week, and every week after, gets the same hours.</p>
            <Link to="/schedule?tab=availability" className={cn(primaryButtonClass, "py-1.5 text-xs")}>
              Set availability
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}
