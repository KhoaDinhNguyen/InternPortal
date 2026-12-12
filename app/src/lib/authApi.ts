import type { User as AuthUser } from "@supabase/supabase-js";
import type { ProfileInput } from "../features/login/types";
import type { Certificate, Education, Job, PaymentInfo } from "../features/profile/types";
import { avatarUrl } from "./directory";
import { fromJson, toJson } from "./db";
import type { Database } from "./database.types";
import type { User } from "./supabase.types";
import { supabaseClient } from "./supabaseClient";

type PaymentRow = Database["public"]["Tables"]["payment_details"]["Row"];

/** A `payment_details` row as the app's PaymentInfo. Only the last 4 bank digits ever reach the browser. */
export function toPaymentInfo(pay: PaymentRow | null): PaymentInfo | undefined {
  if (!pay) return undefined;
  if (pay.method === "zelle") return { method: "zelle", zelleTag: pay.zelle_tag ?? "", zellePhone: pay.zelle_phone ?? "" };
  return {
    method: "bank",
    bankName: pay.bank_name ?? "",
    accountHolder: pay.account_holder ?? "",
    routingNumber: pay.routing_number ?? "",
    accountLast4: pay.account_last4 ?? "",
    accountType: pay.account_type ?? "checking",
  };
}

/** Builds the app's User from the person's profiles / profile_details / payment_details rows */
export async function loadPortalUser(authUser: AuthUser): Promise<{ data: User | null; error: Error | null }> {
  const [profileRes, detailsRes, paymentRes] = await Promise.all([
    supabaseClient.from("profiles").select("*").eq("id", authUser.id).single(),
    supabaseClient.from("profile_details").select("*").eq("id", authUser.id).maybeSingle(),
    supabaseClient.from("payment_details").select("*").eq("user_id", authUser.id).maybeSingle(),
  ]);
  const p = profileRes.data;
  if (profileRes.error || !p) return { data: null, error: profileRes.error ? new Error(profileRes.error.message) : null };

  const d = detailsRes.data;
  return {
    data: {
      id: p.id,
      email: p.email,
      role: p.role,
      titleId: p.title_id,
      department: p.department,
      canScheduleEvents: p.can_schedule_events,
      canPostAnnouncements: p.can_post_announcements,
      mustChangePassword: p.must_change_password,
      avatarUrl: await avatarUrl(p.avatar_path),
      // null until the first profile save, like the mock
      profile: p.profile_completed_at
        ? {
            name: p.full_name ?? "",
            preferredName: p.preferred_name,
            phone: d?.phone ?? "",
            skills: d?.skills ?? [],
            languages: d?.languages ?? [],
            education: fromJson<Education[]>(d?.education ?? []),
            certificates: fromJson<Certificate[]>(d?.certificates ?? []),
            jobs: fromJson<Job[]>(d?.jobs ?? []),
            payment: toPaymentInfo(paymentRes.data),
          }
        : null,
    },
    error: null,
  };
}

const PASSWORD_FIELD_CODES = ["same_password", "weak_password"];

/** Sign-in, first login, password and photo: the signed-in user's own account */
export const authApi = {
  /**
   * Signs in, then refuses accounts an admin hasn't activated yet (Supabase lets them in,
   * RLS gives them nothing but their own profile row).
   */
  async signIn(email: string, password: string): Promise<{ field: "email" | "password" | null; message: string }> {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      return error.code === "over_request_rate_limit"
        ? { field: "password", message: "Too many attempts. Wait a minute and try again." }
        : { field: "password", message: "Incorrect email or password." };
    }
    const { data: profile } = await supabaseClient.from("profiles").select("role").eq("id", data.user.id).single();
    if (!profile?.role) {
      await supabaseClient.auth.signOut({ scope: "local" });
      return { field: "email", message: "This account hasn't been activated yet. Ask your program administrator to activate it." };
    }
    return { field: null, message: "" };
  },

  /** Signs out on this browser and stops every Realtime subscription */
  async signOut() {
    const { error } = await supabaseClient.auth.signOut({ scope: "local" });
    await supabaseClient.removeAllChannels();
    return { error };
  },

  /** New password. `field` is "password" when the message belongs under the password field. */
  async changePassword(password: string): Promise<{ error: { message: string; field: "password" | "form" } | null }> {
    const { error } = await supabaseClient.auth.updateUser({ password });
    if (!error) return { error: null };
    return { error: { message: error.message, field: PASSWORD_FIELD_CODES.includes(error.code ?? "") ? "password" : "form" } };
  },

  /** Signed-in user's current password is right (re-signs in, which also refreshes the session) */
  async checkPassword(email: string, password: string) {
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    return !error;
  },

  /** First login: name, preferred name and phone (the password is changed first, separately) */
  async completeOnboarding(name: string, preferredName: string, phone: string) {
    const { error } = await supabaseClient.rpc("complete_onboarding", {
      p_full_name: name,
      p_preferred_name: preferredName,
      p_phone: phone,
    });
    return { error: error ? { message: error.message } : null };
  },

  /**
   * My Profile "Save". Admins and first saves apply straight away ("saved"); anyone else's
   * change goes to an admin ("pending"). A typed bank account number goes into Vault on the server.
   */
  async saveMyProfile(profile: ProfileInput): Promise<{ data: "saved" | "pending" | null; error: { message: string } | null }> {
    const { data, error } = await supabaseClient.rpc("save_my_profile", { p: toJson(profile) });
    if (error) return { data: null, error: { message: error.message } };
    return { data: data === "pending" ? "pending" : "saved", error: null };
  },

  /** Uploads a profile photo (a JPEG data URL) into the user's own folder and points the profile at it */
  async setPhoto(userId: string, dataUrl: string | null): Promise<{ error: { message: string } | null }> {
    const { data: row } = await supabaseClient.from("profiles").select("avatar_path").eq("id", userId).single();
    const previous = row?.avatar_path ?? null;

    let path: string | null = null;
    if (dataUrl) {
      const blob = await (await fetch(dataUrl)).blob();
      path = `${userId}/avatar-${Date.now()}.jpg`;
      const { error } = await supabaseClient.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
      if (error) return { error: { message: error.message } };
    }

    const { error } = await supabaseClient.from("profiles").update({ avatar_path: path }).eq("id", userId);
    if (error) return { error: { message: error.message } };
    if (previous) await supabaseClient.storage.from("avatars").remove([previous]);
    return { error: null };
  },

  /** Emails a link to /reset-password. Says nothing about whether the email has an account. */
  async sendPasswordReset(email: string) {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error: error && error.code === "over_email_send_rate_limit" ? { message: "Too many emails sent. Wait a few minutes and try again." } : null };
  },

  /** Marks the dashboard walkthrough as seen (finished or closed) */
  async markTourSeen(userId: string) {
    const { error } = await supabaseClient.from("profiles").update({ tour_completed_at: new Date().toISOString() }).eq("id", userId);
    return { error: error ? { message: error.message } : null };
  },
};
