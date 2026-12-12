import type { NotificationSettings } from "../features/settings/types";
import { withDefaults } from "../features/settings/utils";
import { NOT_SIGNED_IN, dbError, fromJson, myId, type Result, toJson } from "./db";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

/** The signed-in user's notification settings; defaults until they save their own */
async function getNotificationSettings(): Promise<Result<NotificationSettings>> {
  const meId = await myId();
  if (!meId) return { data: withDefaults(undefined), error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient.from("notification_settings").select("settings").eq("user_id", meId).maybeSingle();
  return { data: withDefaults(data ? fromJson<Partial<NotificationSettings>>(data.settings) : undefined), error: dbError(error) };
}

async function saveNotificationSettings(settings: NotificationSettings): Promise<Result<NotificationSettings | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const { error } = await supabaseClient.from("notification_settings").upsert({ user_id: meId, settings: toJson(settings) });
  if (error) return { data: null, error: dbError(error) };
  changed("settings");
  return { data: settings, error: null };
}

export const settingsApi = { getNotificationSettings, saveNotificationSettings };
