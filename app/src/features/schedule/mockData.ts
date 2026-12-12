import colors from "@styles/colors";
import type { ScheduleTab } from "./types";

export const SCHEDULE_TABS: { id: ScheduleTab; label: string }[] = [
  { id: "schedule", label: "Schedule" },
  { id: "availability", label: "My Availability" },
];

export const MAX_EVENT_TITLE = 120;
export const MAX_EVENT_LOCATION = 200;
export const MAX_EVENT_DESCRIPTION = 1000;

/** Colour of a meeting's bar on the dashboard calendar */
export const MEETING_COLOR = colors.TERTIARY;

/** Names listed before "and N more" when warning who isn't available */
export const MAX_NAMES_SHOWN = 4;
