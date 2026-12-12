import { INTERNAL_PAGES, MAX_PRIORITY_DESCRIPTION, MAX_PRIORITY_TITLE } from "../features/priorityTasks/mockData";
import type { PriorityLink, PriorityTask, PriorityTaskInput } from "../features/priorityTasks/types";
import { isInternalPath, isWebUrl } from "../features/priorityTasks/utils";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";
import { loadTitles, titleNameIn } from "./titlesApi";

type TaskRow = Database["public"]["Tables"]["priority_tasks"]["Row"];
type AuthError = NonNullable<Result<null>["error"]>;

/** A `priority_tasks` row with the names the pages show */
function toTask(t: TaskRow, people: Map<string, Person>): PriorityTask {
  const link: PriorityLink | undefined =
    t.link_kind && t.link_target ? { kind: t.link_kind === "external" ? "external" : "internal", target: t.link_target } : undefined;
  return {
    id: t.id,
    title: t.title,
    ...(t.description && { description: t.description }),
    ...(link && { link }),
    userId: t.user_id,
    userName: nameOf(people, t.user_id),
    userEmail: people.get(t.user_id)?.email ?? "",
    status: t.status,
    ...(t.user_can_close && { userCanClose: true }),
    createdAt: t.created_at,
    createdByName: nameOf(people, t.created_by, "Admin"),
    ...(t.updated_at !== t.created_at && { updatedAt: t.updated_at }),
    ...(t.closed_at && { closedAt: t.closed_at }),
    ...(t.closed_by && { closedByName: nameOf(people, t.closed_by) }),
  };
}

async function withNames(rows: TaskRow[] | null): Promise<PriorityTask[]> {
  const people = await loadPeople();
  return (rows ?? []).map((t) => toTask(t, people));
}

/** Admin, or the reason they can't continue */
async function requireAdmin(): Promise<{ id: string } | AuthError> {
  const meId = await myId();
  if (!meId) return NOT_SIGNED_IN;
  const people = await loadPeople();
  if (people.get(meId)?.role !== "admin") return fail("Only admins can manage priority tasks", 403);
  return { id: meId };
}

const isError = (value: { id: string } | AuthError): value is AuthError => "status" in value;

/** A link is a known portal page (or an award form sent to `userId`), or an http(s) URL */
async function linkError(link: PriorityLink, userId: string): Promise<string | null> {
  if (link.kind === "external") return isWebUrl(link.target) ? null : "Enter a full web address starting with https://";

  const formId = /^\/forms\/([0-9a-f-]{36})$/i.exec(link.target)?.[1];
  if (formId) {
    const { data: sent } = await supabaseClient.from("form_assignments").select("user_id").eq("id", formId).maybeSingle();
    if (sent && sent.user_id !== userId) return "That form was sent to someone else";
    if (sent) return null;
  }
  const known = INTERNAL_PAGES.some((p) => p.path === link.target);
  return isInternalPath(link.target) && known ? null : "Choose a page in the portal";
}

/** The row to save, or why it can't be saved */
async function checkInput(input: PriorityTaskInput): Promise<{ error: AuthError } | { row: Omit<Database["public"]["Tables"]["priority_tasks"]["Insert"], "created_by"> }> {
  const title = input.title.trim();
  if (!title) return { error: fail("Enter a priority title") };
  if (title.length > MAX_PRIORITY_TITLE) return { error: fail(`Keep the title under ${MAX_PRIORITY_TITLE} characters`) };

  const people = await loadPeople();
  const user = people.get(input.userId);
  if (!user || user.role === null || user.role === "admin") return { error: fail("Choose who the task is for") };

  const description = input.description?.trim() || null;
  if (description && description.length > MAX_PRIORITY_DESCRIPTION) {
    return { error: fail(`Keep the description under ${MAX_PRIORITY_DESCRIPTION} characters`) };
  }

  const link = input.link?.target.trim() ? { kind: input.link.kind, target: input.link.target.trim() } : null;
  const badLink = link && (await linkError(link, user.id));
  if (badLink) return { error: fail(badLink) };

  return {
    row: {
      title,
      description,
      user_id: user.id,
      link_kind: link?.kind ?? null,
      link_target: link?.target ?? null,
      user_can_close: !!input.userCanClose,
    },
  };
}

/** The signed-in user's in-progress priority tasks, newest first (shown in red on the dashboard) */
async function listMyTasks(): Promise<Result<PriorityTask[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient
    .from("priority_tasks")
    .select("*")
    .eq("user_id", meId)
    .eq("status", "in_progress")
    .order("created_at", { ascending: false });
  if (error) return { data: [], error: dbError(error) };
  return { data: await withNames(data), error: null };
}

/** Admin only: every priority task, in progress and history, newest first */
async function listAllTasks(): Promise<Result<PriorityTask[]>> {
  const admin = await requireAdmin();
  if (isError(admin)) return { data: [], error: admin };
  const { data, error } = await supabaseClient.from("priority_tasks").select("*").order("created_at", { ascending: false });
  if (error) return { data: [], error: dbError(error) };
  return { data: await withNames(data), error: null };
}

/** Admin only: who a priority task can be given to, sorted by name */
async function listAssignableUsers(): Promise<Result<{ id: string; name: string; email: string; title: string }[]>> {
  const admin = await requireAdmin();
  if (isError(admin)) return { data: [], error: admin };
  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  return {
    data: [...people.values()]
      .filter((p) => p.role !== null && p.role !== "admin")
      .map((p) => ({ id: p.id, name: p.name, email: p.email, title: titleNameIn(titles, p.titleId) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    error: null,
  };
}

/** Admin only: gives one user a priority task (title and user required; description and link optional) */
async function createTask(input: PriorityTaskInput): Promise<Result<PriorityTask | null>> {
  const admin = await requireAdmin();
  if (isError(admin)) return { data: null, error: admin };
  const checked = await checkInput(input);
  if ("error" in checked) return { data: null, error: checked.error };

  const { data, error } = await supabaseClient
    .from("priority_tasks")
    .insert({ ...checked.row, created_by: admin.id })
    .select()
    .single();
  if (error) return { data: null, error: dbError(error) };
  changed("priorityTasks");
  return { data: (await withNames([data]))[0], error: null };
}

/** Admin only: edits an in-progress task */
async function updateTask(id: string, input: PriorityTaskInput): Promise<Result<PriorityTask | null>> {
  const admin = await requireAdmin();
  if (isError(admin)) return { data: null, error: admin };
  const checked = await checkInput(input);
  if ("error" in checked) return { data: null, error: checked.error };

  const { data, error } = await supabaseClient
    .from("priority_tasks")
    .update(checked.row)
    .eq("id", id)
    .eq("status", "in_progress")
    .select()
    .maybeSingle();
  if (error) return { data: null, error: dbError(error) };
  if (!data) return { data: null, error: fail("Only in-progress tasks can be edited", 404) };
  changed("priorityTasks");
  return { data: (await withNames([data]))[0], error: null };
}

/** Admin only: closes (done) or dismisses (no longer needed) a task; both move it to history */
async function finishTask(id: string, status: "closed" | "dismissed"): Promise<Result<PriorityTask | null>> {
  const admin = await requireAdmin();
  if (isError(admin)) return { data: null, error: admin };

  const { data, error } = await supabaseClient
    .from("priority_tasks")
    .update({ status, closed_at: new Date().toISOString(), closed_by: admin.id })
    .eq("id", id)
    .eq("status", "in_progress")
    .select()
    .maybeSingle();
  if (error) return { data: null, error: dbError(error) };
  if (!data) return { data: null, error: fail("Task not found or already in history", 404) };
  changed("priorityTasks");
  return { data: (await withNames([data]))[0], error: null };
}

/** The signed-in user closes one of their own in-progress tasks, if the admin allowed it */
async function closeMyTask(id: string): Promise<Result<PriorityTask | null>> {
  const { data, error } = await supabaseClient.rpc("close_my_priority_task", { p_id: id });
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Task not found", 404) };
  changed("priorityTasks");
  return { data: (await withNames([data]))[0], error: null };
}

/** Admin only: permanently deletes a task from history (in-progress tasks must be closed or dismissed first) */
async function deleteTask(id: string): Promise<Result<null>> {
  const admin = await requireAdmin();
  if (isError(admin)) return { data: null, error: admin };

  const { data, error } = await supabaseClient.from("priority_tasks").delete().eq("id", id).neq("status", "in_progress").select("id");
  if (error) return { data: null, error: dbError(error) };
  if (!data?.length) return { data: null, error: fail("Close or dismiss the task before deleting it", 409) };
  changed("priorityTasks");
  return { data: null, error: null };
}

export const priorityTasksApi = {
  listMyTasks,
  listAllTasks,
  listAssignableUsers,
  createTask,
  updateTask,
  closeTask: (id: string) => finishTask(id, "closed"),
  dismissTask: (id: string) => finishTask(id, "dismissed"),
  closeMyTask,
  deleteTask,
};
