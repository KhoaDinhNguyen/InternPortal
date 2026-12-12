import SkeletonRows from "@components/Skeleton";
import { narrowPageClass } from "@styles/ui";
import HoursLogWidget from "../features/hoursLog/components/HoursLogWidget";
import { usePortal } from "../layouts/usePortal";

/**
 * Hours Log page, for interns and NorthStar only (see the route in App.tsx);
 * targets and internship dates are set per intern by admins on Hours Log Configuration
 */
export default function HoursPage() {
  const { hours } = usePortal();

  return (
    <div className={narrowPageClass}>
      {/* The widget picks its first week from the internship dates, so wait for them */}
      {hours.loading ? (
        <SkeletonRows rows={5} label="Loading hours" className="rounded-card border bg-surface" />
      ) : (
        <HoursLogWidget hoursStore={hours} />
      )}
    </div>
  );
}
