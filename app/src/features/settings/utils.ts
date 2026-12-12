import type { DigestFrequency, DmAlertLevel, EventReminder, NotificationSettings, Theme } from "./types";

/** localStorage key for the theme; index.html reads the same key before the first paint */
export const THEME_KEY = "portal-theme";

export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Switches the `.dark` class on <html> (see index.css) and remembers the choice on this device */
export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // storage unavailable: the theme still applies until reload
  }
}

/** What a new account starts with: everything on in the bell, no push, no email */
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  features: {
    directMessages: "all",
    announcements: true,
    formsAssigned: true,
    requests: true,
    ticketsAssigned: true,
    eventsAndSchedule: true,
  },
  channels: { browserPush: false, emailDigest: "off" },
  reminders: { eventReminder: "15m", formDueSoon: true, weeklyHoursLog: true },
};

/** Fills in anything missing from settings saved by an older version */
export function withDefaults(saved: Partial<NotificationSettings> | undefined): NotificationSettings {
  const d = DEFAULT_NOTIFICATION_SETTINGS;
  return {
    features: { ...d.features, ...saved?.features },
    channels: { ...d.channels, ...saved?.channels },
    reminders: { ...d.reminders, ...saved?.reminders },
  };
}

export const DM_ALERT_OPTIONS: { value: DmAlertLevel; label: string }[] = [
  { value: "all", label: "All messages" },
  { value: "mentions", label: "Only @mentions in groups" },
  { value: "off", label: "Off" },
];

export const DIGEST_OPTIONS: { value: DigestFrequency; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
];

export const EVENT_REMINDER_OPTIONS: { value: EventReminder; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "15m", label: "15 minutes before" },
  { value: "1h", label: "1 hour before" },
  { value: "1d", label: "1 day before" },
];
