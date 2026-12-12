import type { UserRole } from "../features/login/types";
import { subscribe } from "./live";
import { supabaseClient } from "./supabaseClient";

/**
 * Everyone the signed-in user can see in `profiles` (activated users see every account,
 * RLS gives a not-activated one only its own row). The APIs use it to put names next to ids,
 * so each table doesn't need its own join. Cached for a short while and dropped when a
 * profile changes.
 */
export interface Person {
  id: string;
  email: string;
  role: UserRole | null;
  titleId: string | null;
  department: string;
  /** Full name, or the email until the profile is filled in */
  name: string;
  preferredName: string;
  hasProfile: boolean;
  avatarPath: string | null;
  canScheduleEvents: boolean;
  canPostAnnouncements: boolean;
  tourCompletedAt: string | null;
}

const TTL_MS = 30_000;
let cache: { at: number; people: Promise<Map<string, Person>> } | null = null;
let watching = false;

function watch() {
  if (watching) return;
  watching = true;
  subscribe(["profiles", "titles"], () => {
    cache = null;
  });
}

async function fetchPeople(): Promise<Map<string, Person>> {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select(
      "id, email, role, title_id, department, full_name, preferred_name, profile_completed_at, avatar_path, can_schedule_events, can_post_announcements, tour_completed_at",
    );
  if (error) throw error;
  return new Map(
    (data ?? []).map((p) => [
      p.id,
      {
        id: p.id,
        email: p.email,
        role: p.role,
        titleId: p.title_id,
        department: p.department,
        name: p.full_name?.trim() || p.email,
        preferredName: p.preferred_name,
        hasProfile: !!p.profile_completed_at,
        avatarPath: p.avatar_path,
        canScheduleEvents: p.can_schedule_events,
        canPostAnnouncements: p.can_post_announcements,
        tourCompletedAt: p.tour_completed_at,
      },
    ]),
  );
}

/** Every visible account by id. Throws the Supabase error when the read fails. */
export function loadPeople(): Promise<Map<string, Person>> {
  watch();
  if (!cache || Date.now() - cache.at > TTL_MS) {
    const people = fetchPeople();
    cache = { at: Date.now(), people };
    people.catch(() => {
      cache = null;
    });
  }
  return cache.people;
}

/** Drops the cache (after the signed-in user's own profile changes, or on sign-out) */
export function forgetPeople() {
  cache = null;
}

/** Name for an id, falling back to `fallback` when the account isn't visible or was deleted */
export const nameOf = (people: Map<string, Person>, id: string | null | undefined, fallback = "Former member") =>
  (id && people.get(id)?.name) || fallback;

/** Signed links to private profile photos, reused for most of their hour */
const signed = new Map<string, { url: string; until: number }>();

/** Photo URL per storage path (paths without a photo are left out) */
export async function avatarUrls(paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const now = Date.now();
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const missing = wanted.filter((p) => (signed.get(p)?.until ?? 0) < now);
  if (missing.length) {
    const { data } = await supabaseClient.storage.from("avatars").createSignedUrls(missing, 3600);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) signed.set(item.path, { url: item.signedUrl, until: now + 50 * 60_000 });
    }
  }
  return new Map(wanted.flatMap((p) => (signed.has(p) ? [[p, signed.get(p)!.url] as const] : [])));
}

/** One person's photo URL, or undefined */
export async function avatarUrl(path: string | null | undefined): Promise<string | undefined> {
  if (!path) return undefined;
  return (await avatarUrls([path])).get(path);
}
