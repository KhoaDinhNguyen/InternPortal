import type { PortalEvent } from "./types";

export const MAX_EVENT_TITLE = 120;
export const MAX_EVENT_DESCRIPTION = 4000;

/** Used until an admin saves an event */
export const SEED_PORTAL_EVENTS: PortalEvent[] = [
  {
    id: "event-soc-gala-2026",
    title: "2026 Still Our Children Scholarship Gala",
    description:
      "Join us to celebrate this year's Still Our Children scholarship awardees. Volunteers are needed for check-in, stage support and photography.\n\nReach out to the event directors below if you'd like to help or have questions.",
    contacts: [
      { id: "c-1", name: "Dana Whitfield", role: "Event director", email: "dana.whitfield@lalaforever.org", phone: "+1 (555) 210-4471" },
      { id: "c-2", name: "Marcus Ortega", role: "Volunteer coordinator", email: "marcus@ortegaevents.com", phone: "+1 (555) 384-9902" },
    ],
    status: "in_progress",
    createdAt: "2026-11-20T15:00:00.000Z",
    createdByName: "Admin User",
  },
];
