import { useRef, useState } from "react";
import { useToast } from "@components/toast/toastContext";
import { cn } from "@lib/cn";
import { primaryButtonClass, sectionCardClass, toggleChipClass } from "@styles/ui";
import TeamAvailability from "../../availability/components/TeamAvailability";
import { useTeamAvailability } from "../../availability/hooks";
import { localDateKey } from "../../availability/utils";
import { useScheduledEvents } from "../hooks";
import { upcomingEvents } from "../utils";
import EventForm from "./EventForm";
import EventList from "./EventList";

interface ScheduleOverviewProps {
  myId: string;
  myTitleId: string | null;
  isAdmin: boolean;
}

/**
 * First tab of the Schedule page:
 * - Team availability for a week; ticking people and "Schedule meeting" opens the
 *   form with them invited (for those who may add meetings)
 * - Upcoming events and meetings; admins and allowed users add them here
 */
export default function ScheduleOverview({ myId, myTitleId, isAdmin }: ScheduleOverviewProps) {
  // Loaded here (not only in the layout) so a permission an admin just granted is picked up
  const { events, canCreate, create, cancel } = useScheduledEvents();
  const { people, loading } = useTeamAvailability();
  const [selected, setSelected] = useState<string[]>([]);
  // Each opening gets a new key so the form starts fresh
  const [composing, setComposing] = useState<{ key: number; invite: string[] } | null>(null);
  const eventsRef = useRef<HTMLElement>(null);
  const today = localDateKey(new Date());
  const toast = useToast();

  function compose(invite: string[]) {
    setComposing({ key: Date.now(), invite });
    eventsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save(input: Parameters<typeof create>[0]) {
    const failed = await create(input);
    if (!failed) {
      toast("Meeting added — everyone invited has been told");
      setComposing(null);
      setSelected([]);
    }
    return failed;
  }

  async function cancelEvent(id: string) {
    const failed = await cancel(id);
    if (!failed) toast("Cancelled — everyone invited has been told");
    return failed;
  }

  return (
    <div className="flex flex-col gap-5">
      <TeamAvailability
        people={people}
        loading={loading}
        today={today}
        myTitleId={myTitleId}
        selected={selected}
        onToggle={(id) => setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))}
        onClearSelection={() => setSelected([])}
        selectionAction={
          canCreate && (
            <button type="button" onClick={() => compose(selected)} className={cn(primaryButtonClass, "px-3 py-1 text-xs")}>
              Schedule meeting with {selected.length}
            </button>
          )
        }
      />

      <section ref={eventsRef} aria-labelledby="events-heading" className={cn(sectionCardClass, "scroll-mt-6")}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
          <div>
            <h2 id="events-heading" className="font-bold">
              Meetings
            </h2>
            <p className="mt-0.5 text-caption text-muted">
              {canCreate
                ? "Everyone invited sees them in Announcements and on their calendar."
                : "Only admins, and people an admin allows, can add meetings."}
            </p>
          </div>
          {canCreate && !composing && (
            <button type="button" onClick={() => compose([])} className={toggleChipClass(false)}>
              + New meeting
            </button>
          )}
        </div>

        {composing && (
          <div className="border-b px-5 py-4">
            <EventForm key={composing.key} people={people} invite={composing.invite} today={today} onSave={save} onCancel={() => setComposing(null)} />
          </div>
        )}

        <EventList events={upcomingEvents(events, today)} myId={myId} isAdmin={isAdmin} onCancel={cancelEvent} />
      </section>
    </div>
  );
}
