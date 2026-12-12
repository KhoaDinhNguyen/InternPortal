/** Colour theme of the whole portal; saved per device */
export type Theme = "light" | "dark";

/** Which direct messages raise a notification */
export type DmAlertLevel = "all" | "mentions" | "off";

export type DigestFrequency = "off" | "daily" | "weekly";

/** How long before an event or meeting starts to remind the user */
export type EventReminder = "off" | "15m" | "1h" | "1d";

/**
 * What the user wants to hear about and how. Saved per account.
 * Nothing is actually sent yet: the mock backend only stores the choices.
 */
export interface NotificationSettings {
  /** Per feature: what shows in the bell (and as a browser notification when that is on) */
  features: {
    directMessages: DmAlertLevel;
    announcements: boolean;
    /** Award forms sent to me (interns and NorthStar) */
    formsAssigned: boolean;
    /** My profile / hours requests approved or rejected; for admins, new requests to review */
    requests: boolean;
    ticketsAssigned: boolean;
    eventsAndSchedule: boolean;
  };
  channels: {
    /** Browser / desktop notifications; needs the browser's permission */
    browserPush: boolean;
    emailDigest: DigestFrequency;
  };
  reminders: {
    eventReminder: EventReminder;
    /** A form sent to me is due soon and not yet sent back */
    formDueSoon: boolean;
    /** Friday reminder to log the week's hours (roles that log hours) */
    weeklyHoursLog: boolean;
  };
}
