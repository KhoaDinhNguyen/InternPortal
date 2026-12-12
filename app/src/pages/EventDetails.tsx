import { Link, useParams } from "react-router";
import SkeletonRows from "@components/Skeleton";
import { useConfirmed } from "@components/toast/toastContext";
import { narrowPageClass } from "@styles/ui";
import EventDetails from "../features/events/components/EventDetails";
import { useEventDetails } from "../features/events/hooks";
import { useAuth } from "../features/login/useAuth";

/** One event's details, for everyone; admins can edit or end it */
export default function EventDetailsPage() {
  const { eventId = "" } = useParams();
  const { user } = useAuth();
  const { event, error, loading, update, end } = useEventDetails(eventId);
  const confirmed = useConfirmed();

  return (
    <div className={narrowPageClass}>
      <Link to="/events" className="self-start text-caption font-semibold text-primary hover:underline">
        Back to events
      </Link>

      {loading ? (
        <SkeletonRows rows={4} label="Loading event" className="rounded-card border bg-surface" />
      ) : !event ? (
        <p role="alert" className="py-12 text-center text-sm text-danger">
          {error || "This event couldn't be opened."}
        </p>
      ) : (
        <EventDetails
          event={event}
          isAdmin={user?.role === "admin"}
          onUpdate={confirmed(update, "Event saved")}
          onEnd={confirmed(end, "Event ended")}
        />
      )}
    </div>
  );
}
