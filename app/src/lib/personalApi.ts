import type { CalendarEvent } from "../features/calendar/types";
import type { Doc } from "../features/quickDocs/types";
import type { QuickLink } from "../features/quickLinks/types";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result, toJson } from "./db";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

/**
 * The signed-in user's own dashboard things: calendar entries, quick links and quick docs.
 * RLS keeps each person's rows to themselves.
 */

const dateKey = (year: number, month: number, day: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** The signed-in user's calendar entries (meetings come from the Schedule instead) */
async function listCalendar(): Promise<Result<CalendarEvent[]>> {
  if (!(await myId())) return { data: [], error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient.from("calendar_entries").select("*").order("entry_date");
  if (error) return { data: [], error: dbError(error) };
  return {
    data: (data ?? []).map((e) => {
      const [year, month, day] = e.entry_date.split("-").map(Number);
      return { id: e.id, day, month: month - 1, year, title: e.title, color: e.color };
    }),
    error: null,
  };
}

async function addCalendarEntry(event: Omit<CalendarEvent, "id">): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  if (!event.title.trim()) return { data: null, error: fail("Add a title") };
  const { error } = await supabaseClient.from("calendar_entries").insert({
    user_id: meId,
    entry_date: dateKey(event.year, event.month, event.day),
    title: event.title.trim().slice(0, 120),
    color: /^#[0-9a-fA-F]{6}$/.test(event.color) ? event.color : "#2b6cb0",
  });
  if (error) return { data: null, error: dbError(error) };
  changed("calendar");
  return { data: null, error: null };
}

async function removeCalendarEntry(id: string): Promise<Result<null>> {
  const { error } = await supabaseClient.from("calendar_entries").delete().eq("id", id);
  if (error) return { data: null, error: dbError(error) };
  changed("calendar");
  return { data: null, error: null };
}

/** Nav bar shortcuts, in order */
async function listQuickLinks(): Promise<Result<QuickLink[]>> {
  if (!(await myId())) return { data: [], error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient.from("quick_links").select("*").order("position");
  if (error) return { data: [], error: dbError(error) };
  return { data: (data ?? []).map((l) => ({ id: l.id, label: l.label, url: l.url })), error: null };
}

/** Saves the list confirmed in the Update quick links dialog, in that order (one server call) */
async function replaceQuickLinks(links: QuickLink[]): Promise<Result<null>> {
  const { error } = await supabaseClient.rpc("replace_quick_links", {
    p_links: toJson(links.map(({ label, url }) => ({ label, url }))),
  });
  if (error) return { data: null, error: dbError(error) };
  changed("quickLinks");
  return { data: null, error: null };
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Quick Docs, in order. Ids are list positions (the dialog only needs them unique). */
async function listQuickDocs(): Promise<Result<Doc[]>> {
  if (!(await myId())) return { data: [], error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient.from("quick_docs").select("*").order("position");
  if (error) return { data: [], error: dbError(error) };
  return {
    data: (data ?? []).map((d, i) => ({ id: i + 1, title: d.title, url: d.url, updatedAt: shortDate(d.updated_at), type: d.doc_type })),
    error: null,
  };
}

/** Saves the list confirmed in the Update quick docs dialog; unchanged documents keep their date */
async function replaceQuickDocs(docs: Doc[]): Promise<Result<null>> {
  const { error } = await supabaseClient.rpc("replace_quick_docs", {
    p_docs: toJson(docs.map(({ title, url, type }) => ({ title, url, type }))),
  });
  if (error) return { data: null, error: dbError(error) };
  changed("quickDocs");
  return { data: null, error: null };
}

export const personalApi = {
  listCalendar,
  addCalendarEntry,
  removeCalendarEntry,
  listQuickLinks,
  replaceQuickLinks,
  listQuickDocs,
  replaceQuickDocs,
};
