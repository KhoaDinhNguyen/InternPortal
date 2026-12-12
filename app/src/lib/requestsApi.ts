import type { Profile, ProfileInput } from "../features/login/types";
import type { FormSnapshot } from "../features/forms/types";
import type { NotificationKind, PortalRequest, ProfileUpdateRequest, ReviewDecision, UserNotification } from "../features/requests/types";
import { authApi } from "./authApi";
import { NOT_SIGNED_IN, dbError, fail, fromJson, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

type RequestRow = Database["public"]["Tables"]["requests"]["Row"];

/** A `requests` row as the app's PortalRequest (profile update, hour log or award form) */
export function toRequest(r: RequestRow, people: Map<string, Person>): PortalRequest {
  const base = {
    id: r.id,
    userId: r.user_id,
    userEmail: people.get(r.user_id)?.email ?? "",
    userName: nameOf(people, r.user_id, people.get(r.user_id)?.email ?? "Former member"),
    submittedAt: r.submitted_at,
    status: r.status,
    ...(r.reviewed_at && { reviewedAt: r.reviewed_at }),
    ...(r.admin_note && { adminNote: r.admin_note }),
  };
  if (r.type === "hours") {
    return {
      ...base,
      type: "hours",
      log: { date: r.work_date ?? "", project: r.project ?? "", description: r.description ?? "", hours: Number(r.hours ?? 0) },
    };
  }
  if (r.type === "form") return { ...base, type: "form", form: fromJson<FormSnapshot>(r.form_snapshot) };
  return { ...base, type: "profile", oldProfile: fromJson<Profile>(r.old_profile), newProfile: fromJson<Profile>(r.new_profile) };
}

/**
 * Non-admins with a profile: sends the change for approval. A typed bank account number waits
 * encrypted in Vault; the request keeps only its last 4 digits.
 */
async function submitProfileUpdate(newProfile: ProfileInput): Promise<Result<ProfileUpdateRequest | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const { data, error } = await authApi.saveMyProfile(newProfile);
  if (error) return { data: null, error: fail(error.message) };
  changed("requests");
  if (data !== "pending") return { data: null, error: null };

  const { data: row } = await supabaseClient
    .from("requests")
    .select("*")
    .eq("user_id", meId)
    .eq("type", "profile")
    .eq("status", "pending")
    .maybeSingle();
  const request = row && toRequest(row, await loadPeople());
  return { data: request?.type === "profile" ? request : null, error: null };
}

/** Requests of every type. RLS: admins see everyone's, everyone else only their own. Newest first. */
async function listRequests(): Promise<Result<PortalRequest[]>> {
  if (!(await myId())) return { data: [], error: NOT_SIGNED_IN };
  const [{ data, error }, people] = await Promise.all([
    supabaseClient.from("requests").select("*").order("submitted_at", { ascending: false }),
    loadPeople(),
  ]);
  if (error) return { data: [], error: dbError(error) };
  return { data: (data ?? []).map((r) => toRequest(r, people)), error: null };
}

/**
 * Admin only: approve or reject a pending request of any type. The server applies an approved
 * profile change, closes the form's priority task and notifies the user.
 */
async function reviewRequest(id: string, decision: ReviewDecision, note?: string): Promise<Result<PortalRequest | null>> {
  const { data, error } = await supabaseClient.rpc("review_request", { p_id: id, p_decision: decision, p_note: note ?? "" });
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Request not found", 404) };
  changed("requests", "notifications", "priorityTasks", "reserve");
  return { data: toRequest(data, await loadPeople()), error: null };
}

/** The signed-in user's notices that haven't been dismissed, oldest first */
async function listNotifications(): Promise<Result<UserNotification[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient
    .from("notifications")
    .select("*")
    .eq("user_id", meId)
    .is("dismissed_at", null)
    .order("created_at");
  if (error) return { data: [], error: dbError(error) };
  return {
    data: (data ?? []).map((n) => ({
      id: n.id,
      userId: n.user_id,
      kind: n.kind as NotificationKind,
      title: n.title,
      body: n.body,
      createdAt: n.created_at,
      ...(n.link_label && n.link_to && { link: { label: n.link_label, to: n.link_to } }),
    })),
    error: null,
  };
}

async function dismissNotification(id: number): Promise<Result<null>> {
  const { error } = await supabaseClient.from("notifications").update({ dismissed_at: new Date().toISOString() }).eq("id", id);
  if (error) return { data: null, error: dbError(error) };
  changed("notifications");
  return { data: null, error: null };
}

export const requestsApi = {
  submitProfileUpdate,
  listRequests,
  reviewRequest,
  listNotifications,
  dismissNotification,
};
