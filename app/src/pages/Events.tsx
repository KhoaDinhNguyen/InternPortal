import { useState } from "react";
import PageHeader from "@components/PageHeader";
import { useConfirmed, useToast } from "@components/toast/toastContext";
import { cn } from "@lib/cn";
import { narrowPageClass, primaryButtonClass, sectionCardClass } from "@styles/ui";
import EventForm from "../features/events/components/EventForm";
import EventList from "../features/events/components/EventList";
import { usePortalEvents } from "../features/events/hooks";
import { useAuth } from "../features/login/useAuth";

/**
 * Events page, for everyone: company-wide events in progress, each with a details page.
 * Admins also create events (broadcast to every user) and see the ones that have ended.
 */
export default function EventsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { inProgress, ended, loading, create, end } = usePortalEvents();
  const [composing, setComposing] = useState(false);
  const toast = useToast();
  const confirmed = useConfirmed();

  async function save(draft: Parameters<typeof create>[0]) {
    const failure = await create(draft);
    if (!failure) {
      toast("Event created — everyone has been told");
      setComposing(false);
    }
    return failure;
  }

  return (
    <div className={narrowPageClass}>
      <PageHeader
        title="Events"
        description={isAdmin ? "Company-wide events. Every user sees an event once you create it." : "Company-wide events and who to contact about them."}
      />

      {isAdmin && (
        <div className={sectionCardClass}>
          <div className="flex items-center justify-between border-b px-6 py-4">
            <h2 className="font-bold">New event</h2>
            {!composing && (
              <button type="button" onClick={() => setComposing(true)} className={cn(primaryButtonClass, "text-caption")}>
                Create event
              </button>
            )}
          </div>
          {composing && (
            <div className="px-6 py-5">
              <EventForm onSave={save} onCancel={() => setComposing(false)} />
            </div>
          )}
        </div>
      )}

      <EventList
        heading="In progress"
        events={inProgress}
        loading={loading}
        emptyText="No events in progress"
        onEnd={isAdmin ? confirmed(end, "Event ended") : undefined}
      />
      {isAdmin && <EventList heading="Ended" events={ended} loading={loading} emptyText="No ended events" />}
    </div>
  );
}
