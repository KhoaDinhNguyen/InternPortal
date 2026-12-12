import { useEffect, useState } from "react";
import { useToast } from "@components/toast/toastContext";
import { settingsApi } from "../../lib/settingsApi";
import type { NotificationSettings, Theme } from "./types";
import { DEFAULT_NOTIFICATION_SETTINGS, applyTheme, readTheme } from "./utils";

/** The current theme and a setter that applies and remembers it */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(readTheme);

  function setTheme(next: Theme) {
    applyTheme(next);
    setThemeState(next);
  }

  return { theme, setTheme };
}

/** Whether this browser can show desktop notifications at all */
export const browserPushSupported = () => typeof window !== "undefined" && "Notification" in window;

/**
 * Notification settings dialog state: loads the saved settings into a draft,
 * edits it section by section, and saves it. `onSaved` runs after a successful save.
 */
export function useNotificationSettings(onSaved: () => void) {
  const toast = useToast();
  const [draft, setDraft] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    settingsApi.getNotificationSettings().then(({ data }) => {
      setDraft(data);
      setLoading(false);
    });
  }, []);

  /** Changes one setting inside one section, e.g. `set("features", "announcements", false)` */
  function set<S extends keyof NotificationSettings, K extends keyof NotificationSettings[S]>(section: S, key: K, value: NotificationSettings[S][K]) {
    setDraft((d) => ({ ...d, [section]: { ...d[section], [key]: value } }));
  }

  /** Turning browser notifications on first asks the browser for permission */
  async function setBrowserPush(on: boolean) {
    setError("");
    if (!on || !browserPushSupported()) return set("channels", "browserPush", false);

    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission === "granted") return set("channels", "browserPush", true);

    set("channels", "browserPush", false);
    setError("Your browser blocked notifications for this site. Allow them in the browser's site settings, then try again.");
  }

  async function save() {
    setSaving(true);
    const { error: saveError } = await settingsApi.saveNotificationSettings(draft);
    setSaving(false);

    if (saveError) return setError(saveError.message);
    toast("Notification settings saved");
    onSaved();
  }

  return { draft, set, setBrowserPush, loading, saving, error, save };
}
