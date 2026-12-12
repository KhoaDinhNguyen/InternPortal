import type { Todo } from "../features/todo/types";
import { NOT_SIGNED_IN, dbError, fail, myId, type Result } from "./db";
import { loadPeople, nameOf } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

/** Someone a task can be delegated to */
export interface TodoPerson {
  id: string;
  name: string;
}

/** Tasks the signed-in user created or was given (RLS), oldest first, with names */
async function listTodos(): Promise<Result<Todo[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const [{ data, error }, people] = await Promise.all([supabaseClient.from("todos").select("*").order("created_at"), loadPeople()]);
  if (error) return { data: [], error: dbError(error) };
  return {
    data: (data ?? []).map((t) => ({
      id: t.id,
      text: t.text,
      done: t.done,
      author: nameOf(people, t.author_id),
      assignee: nameOf(people, t.assignee_id),
      authorId: t.author_id,
      assigneeId: t.assignee_id,
      priority: t.priority,
      delegated: t.author_id !== t.assignee_id,
    })),
    error: null,
  };
}

/** Everyone a task can be delegated to (activated accounts but you), by name */
async function listPeople(): Promise<Result<TodoPerson[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const people = await loadPeople();
  return {
    data: [...people.values()]
      .filter((p) => p.id !== meId && p.role !== null)
      .map((p) => ({ id: p.id, name: p.name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    error: null,
  };
}

/** A task for yourself, or delegated to `assigneeId` */
async function addTodo(text: string, priority: Todo["priority"], assigneeId?: string): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  if (!text.trim()) return { data: null, error: fail("Describe the task") };
  const { error } = await supabaseClient.from("todos").insert({ author_id: meId, assignee_id: assigneeId ?? meId, text: text.trim(), priority });
  if (error) return { data: null, error: dbError(error) };
  changed("todos");
  return { data: null, error: null };
}

/** Ticks or unticks a task (the person who made it or the one doing it) */
async function setDone(id: number, done: boolean): Promise<Result<null>> {
  const { error } = await supabaseClient
    .from("todos")
    .update({ done, done_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { data: null, error: dbError(error) };
  changed("todos");
  return { data: null, error: null };
}

/** Deletes the finished tasks the signed-in user created (RLS: only the author deletes) */
async function removeCompleted(): Promise<Result<null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  const { error } = await supabaseClient.from("todos").delete().eq("author_id", meId).eq("done", true);
  if (error) return { data: null, error: dbError(error) };
  changed("todos");
  return { data: null, error: null };
}

export const todosApi = { listTodos, listPeople, addTodo, setDone, removeCompleted };
