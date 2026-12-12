import { Link } from "react-router";
import type { CalendarEvent } from "../types";

interface EventEntryProps {
  event: CalendarEvent;
  removeEvent: (id: CalendarEvent["id"]) => void;
}

/**
 * Renders one event row: its colour bar, title and remove button.
 * Events from the Schedule page get a "View" link instead, since they're managed there.
 */
export default function EventEntry({ event, removeEvent }: EventEntryProps) {
  return (
    <div className="flex items-center gap-2">
      {/* Bar colour is chosen per event */}
      <div className="h-7 w-0.75 shrink-0 rounded-xs" style={{ background: event.color }} />
      <span className="flex-1 text-sm">{event.title}</span>
      {event.scheduledId ? (
        <Link to="/schedule" title="Open in Schedule" className="rounded-sm px-1 text-xs font-semibold text-primary hover:underline">
          View
        </Link>
      ) : (
        <button
          onClick={() => removeEvent(event.id)}
          className="rounded-sm px-1 text-xs font-semibold text-muted transition-colors hover:text-primary">
          Remove
        </button>
      )}
    </div>
  );
}
