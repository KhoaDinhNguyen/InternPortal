import type { UserRole } from "../features/login/types";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import { forgetPeople, loadPeople, type Person } from "./directory";
import { changed } from "./live";
import type { User } from "./supabase.types";
import { supabaseClient } from "./supabaseClient";

/** Fields an admin sets on an account */
export type AccountUpdate = Partial<Pick<User, "role" | "titleId" | "department" | "canScheduleEvents" | "canPostAnnouncements">>;

export interface NewAccount {
  email: string;
  password: string;
  role: UserRole;
  /** Required for everyone but admins */
  titleId: string | null;
  department: string;
}

/** A directory entry as the Users table shows it */
const toUser = (p: Person): User => ({
  id: p.id,
  email: p.email,
  role: p.role,
  titleId: p.titleId,
  department: p.department,
  canScheduleEvents: p.canScheduleEvents,
  canPostAnnouncements: p.canPostAnnouncements,
  profile: p.hasProfile ? { name: p.name, preferredName: p.preferredName, phone: "" } : null,
});

async function requireAdmin() {
  const meId = await myId();
  if (!meId) return NOT_SIGNED_IN;
  if ((await loadPeople()).get(meId)?.role !== "admin") return fail("Only admins can manage accounts", 403);
  return null;
}

/** Admin only: every account, oldest first */
async function listUsers(): Promise<Result<User[]>> {
  const denied = await requireAdmin();
  if (denied) return { data: [], error: denied };
  forgetPeople();
  const people = await loadPeople();
  return { data: [...people.values()].map(toUser), error: null };
}

/**
 * Admin only: creates an account with a temporary password (the person picks their own on first
 * login). Needs the secret key, so it runs in the `admin-create-user` Edge Function.
 */
async function createUser(input: NewAccount): Promise<Result<User | null>> {
  const denied = await requireAdmin();
  if (denied) return { data: null, error: denied };
  if (input.role !== "admin" && !input.titleId) return { data: null, error: fail("Choose a title") };

  const { data, error } = await supabaseClient.functions.invoke<{ data: { user: { id: string } } | null; error: { message: string } | null }>(
    "admin-create-user",
    { body: { ...input, email: input.email.trim(), department: input.department.trim() } },
  );
  // A refused request carries the function's own message in the response body
  if (error) {
    const context = (error as { context?: Response }).context;
    const body = context ? await context.json().catch(() => null) : null;
    return { data: null, error: fail(body?.error?.message ?? error.message) };
  }
  if (data?.error || !data?.data) return { data: null, error: fail(data?.error?.message ?? "Could not create the account") };

  forgetPeople();
  changed("profiles");
  const created = (await loadPeople()).get(data.data.user.id);
  return { data: created ? toUser(created) : null, error: null };
}

/** Admin only: role, title, department and permissions (one server call with every field) */
async function updateAccount(id: string, attrs: AccountUpdate): Promise<Result<User | null>> {
  const denied = await requireAdmin();
  if (denied) return { data: null, error: denied };

  const current = (await loadPeople()).get(id);
  if (!current) return { data: null, error: fail("User not found", 404) };
  const role = attrs.role !== undefined ? attrs.role : current.role;
  if (!role) return { data: null, error: fail("Choose a role") };
  const titleId = attrs.titleId !== undefined ? attrs.titleId : current.titleId;
  if (role !== "admin" && !titleId) return { data: null, error: fail("Choose a title") };

  const { error } = await supabaseClient.rpc("admin_update_account", {
    p_user: id,
    p_role: role,
    // null for admins (the SQL accepts it; the generated type says string)
    p_title_id: (role === "admin" ? null : titleId) as string,
    p_department: attrs.department ?? current.department,
    p_can_schedule_events: attrs.canScheduleEvents ?? current.canScheduleEvents,
    p_can_post_announcements: attrs.canPostAnnouncements ?? current.canPostAnnouncements,
  });
  if (error) return { data: null, error: dbError(error) };

  forgetPeople();
  changed("profiles");
  const saved = (await loadPeople()).get(id);
  return { data: saved ? toUser(saved) : null, error: null };
}

export const adminApi = { listUsers, createUser, updateAccount };
