// Admin "Create user" on the Users page. Creating an account needs the secret (service role) key,
// so it can't happen in the browser. Deploy: npx supabase functions deploy admin-create-user
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*", // tighten to the portal's domain in production
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const refuse = (message: string, status: number) => reply({ data: null, error: { message, status } }, status);

const ROLES = ["admin", "intern", "intern_leader", "northstar"];
const ROLE_LABELS: Record<string, string> = { admin: "Admin", intern: "Intern", intern_leader: "Intern Leader", northstar: "NorthStar" };

/** Same wording as the Users page (features/admin/utils.ts emailTakenMessage) */
function emailTakenMessage(email: string, role: string | null) {
  const label = role ? (ROLE_LABELS[role] ?? role) : "";
  const who = label ? `${/^[aeiou]/i.test(label) ? "an" : "a"} ${label} account` : "another account";
  return `${email} is already used by ${who}. One email can only be used for one account.`;
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return refuse("Use POST", 405);

  const url = Deno.env.get("SUPABASE_URL")!;

  // 1. Who is calling? Their own token, so is_admin() sees them.
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: isAdmin } = await asCaller.rpc("is_admin");
  if (!isAdmin) return refuse("Only admins can create accounts", 403);

  // 2. The same checks as the Users page
  let body: { email?: string; password?: string; role?: string; titleId?: string | null; department?: string };
  try {
    body = await req.json();
  } catch {
    return refuse("Send the account as JSON", 400);
  }
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const role = body.role ?? "";
  if (!EMAIL.test(email)) return refuse("Enter a valid email address", 400);
  if (password.length < 8) return refuse("The temporary password needs at least 8 characters", 400);
  if (!ROLES.includes(role)) return refuse("Choose a role", 400);
  if (role !== "admin" && !body.titleId) return refuse("Choose a title", 400);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // One email, one account (and so one role): say who already has it. Emails are stored in lower
  // case, and the profiles_email_lower_key index backs this up if two requests race.
  const { data: existing } = await admin.from("profiles").select("role").eq("email", email).maybeSingle();
  if (existing) return refuse(emailTakenMessage(email, existing.role), 422);

  if (role !== "admin") {
    const { data: title } = await admin.from("titles").select("id").eq("id", body.titleId).maybeSingle();
    if (!title) return refuse("That title doesn't exist", 400);
  }

  // 3. Create it. app_metadata can't be edited by users; the on_auth_user_created trigger reads it.
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password, // temporary: the person must choose their own on first login
    email_confirm: true,
    app_metadata: { role, title_id: role === "admin" ? null : body.titleId, department: role === "admin" ? "" : (body.department ?? "").trim() },
  });
  if (error) {
    const taken = error.code === "email_exists" || /already/i.test(error.message);
    return refuse(taken ? emailTakenMessage(email, null) : error.message, taken ? 422 : 400);
  }
  return reply({ data: { user: { id: data.user.id, email: data.user.email } }, error: null });
});
