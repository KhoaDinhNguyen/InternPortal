import type { Announcement, MyAnnouncements, NewAnnouncement } from "../features/announcements/types";
import { audienceLabel, audienceTeams } from "../features/announcements/utils";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";
import { loadTitles, titleNameIn } from "./titlesApi";

type AnnouncementRow = Database["public"]["Tables"]["announcements"]["Row"];

/**
 * The dashboard lists announcements next to the user's notices, and both use numeric ids
 * from their own table. Announcements get negative ids in the app so the two never clash.
 */
const toAppId = (id: number) => -id;
const toDbId = (id: number) => Math.abs(id);

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

const toAnnouncement = (a: AnnouncementRow, people: Map<string, Person>): Announcement => ({
  id: toAppId(a.id),
  title: a.title,
  body: a.body,
  date: shortDate(a.created_at),
  tag: a.tag,
  postedBy: nameOf(people, a.created_by, "Admin"),
  audience: a.audience_label,
});

/** The announcements the signed-in user can see (RLS decides) and hasn't dismissed, newest first */
async function listMyAnnouncements(): Promise<Result<MyAnnouncements>> {
  const meId = await myId();
  if (!meId) return { data: { announcements: [], canPost: false }, error: NOT_SIGNED_IN };

  const [list, dismissed, people] = await Promise.all([
    supabaseClient.from("announcements").select("*").order("created_at", { ascending: false }),
    supabaseClient.from("announcement_dismissals").select("announcement_id").eq("user_id", meId),
    loadPeople(),
  ]);
  if (list.error) return { data: { announcements: [], canPost: false }, error: dbError(list.error) };

  const hidden = new Set((dismissed.data ?? []).map((d) => d.announcement_id));
  const me = people.get(meId);
  return {
    data: {
      announcements: (list.data ?? []).filter((a) => !hidden.has(a.id)).map((a) => toAnnouncement(a, people)),
      canPost: me?.role === "admin" || !!me?.canPostAnnouncements,
    },
    error: null,
  };
}

/**
 * Admins and allowed users: posts an announcement to the people chosen. Choosing everyone
 * saves it for everyone (the server checks), so people who join later see it too.
 */
async function postAnnouncement(input: NewAnnouncement): Promise<Result<Announcement | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };

  const title = input.title.trim();
  if (!title) return { data: null, error: fail("Add a title") };
  const ids = [...new Set(input.recipientIds)];
  if (ids.length === 0) return { data: null, error: fail("Choose who should see it") };

  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  const others = [...people.values()].filter((p) => p.id !== meId && p.role !== null);
  const teams = audienceTeams(
    others.map((p) => {
      const titleId = p.role !== "admin" ? p.titleId : null;
      return { id: p.id, name: p.name, titleId, titleName: titleNameIn(titles, titleId) };
    }),
  );

  const { data, error } = await supabaseClient.rpc("post_announcement", {
    p_title: title,
    p_body: input.body.trim(),
    p_tag: input.tag || "General",
    p_recipient_ids: ids,
    p_audience_label: audienceLabel(ids, teams),
  });
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Could not post the announcement") };
  changed("announcements");
  return { data: toAnnouncement(data, people), error: null };
}

/** Hides an announcement for the signed-in user, for good */
async function dismissAnnouncement(id: number): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const { error } = await supabaseClient.from("announcement_dismissals").upsert({ announcement_id: toDbId(id), user_id: meId });
  if (error) return { data: null, error: dbError(error) };
  return { data: null, error: null };
}

export const announcementsApi = { listMyAnnouncements, postAnnouncement, dismissAnnouncement };
