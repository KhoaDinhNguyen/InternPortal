import { useEffect, useMemo, useState } from "react";
import { subscribe } from "../../lib/live";
import { todosApi, type TodoPerson } from "../../lib/todosApi";
import type { FilterConfig, Todo, TodoId, TodoStore } from "./types";
import type { AssignMode, TodoFilter } from "./types";

/**
 * `useTodos` controls the to-do list, saved in Supabase and kept live:
 * - `todos`: the team's claimed / assigned tickets (`ticketTodos`) on top, then the saved tasks
 * - `addTodo()`: add a task for yourself or delegate it
 * - `removeCompletedTodos()`: delete the finished tasks you created
 * - `toggle()`: tick / untick a task
 *
 * Ticket tasks are not saved here: they follow the ticket board, so they leave the
 * list when the ticket is unclaimed or resolved.
 * - `me`: the signed-in user's name (null while signed out)
 */
export function useTodos(me: string | null, ticketTodos: Todo[] = []): TodoStore {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [people, setPeople] = useState<TodoPerson[]>([]);

  useEffect(() => {
    if (me === null) return;
    const load = () => todosApi.listTodos().then(({ data, error }) => !error && setTodos(data));
    void load();
    void todosApi.listPeople().then(({ data }) => setPeople(data));
    return subscribe(["todos", "profiles"], () => void load());
  }, [me]);

  /** Toggles complete/incomplete given `id` (ticket tasks are resolved on the Tickets page) */
  function toggle(id: TodoId) {
    if (typeof id !== "number") return;
    const task = todos.find((t) => t.id === id);
    if (!task) return;
    setTodos((tasks) => tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
    void todosApi.setDone(id, !task.done);
  }

  /** Saves a new task; the list reloads with its id once it's saved */
  function addTodo(todo: Omit<Todo, "id">) {
    if (!todo.text.trim()) return;
    void todosApi.addTodo(todo.text, todo.priority, todo.assigneeId);
  }

  function removeCompletedTodos() {
    void todosApi.removeCompleted();
  }

  return { me: me ?? "", people, todos: [...ticketTodos, ...todos], toggle, addTodo, removeCompletedTodos };
}

/**
 * `useNewTodoForm` controls the input field for new to-do task, include
 * - `text`: task's description
 * - `priority`: "low" | "medium" | "high"
 * - `assignMode`: "self" | "delegate"
 * - `delegateTo`: the account id of the teammate to delegate to (empty if the `assignMode == "self"`)
 * - `reset()`: clear the input
 * - `buildTodo()`: create `Todo` object with no id
 */
export function useNewTodoForm(authUser: string, people: { id: string; name: string }[]) {
  const [text, setText] = useState("")
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium")
  const [assignMode, setAssignMode] = useState<AssignMode>("self")
  const [delegateTo, setDelegateTo] = useState("")

  function reset() {
    setText("");
    setDelegateTo("");
  }

  function buildTodo(): Omit<Todo, "id"> | null {
    if (!text.trim()) return null;

    const delegate = assignMode === "delegate" ? people.find((p) => p.id === delegateTo) : undefined;
    const assignee = delegate?.name ?? authUser;

    return {
      text: text.trim(),
      done: false,
      author: authUser,
      assignee,
      ...(delegate && { assigneeId: delegate.id }),
      priority,
      delegated: !!delegate
    }
  }

  return {
    text, setText,
    priority, setPriority,
    assignMode, setAssignMode,
    delegateTo, setDelegateTo,
    reset, buildTodo
  }
}

/**
 * `useTodoFilter` manages filter system, including:
 * - `filter`: "done" | "all" | "mine" | "delegate-out"
 * - `filteredTodos`: filtered to-do list
 * - `filterConfig`: contains the filter's label, with its statistics summaries
 */
export function useTodoFilter(todos: Todo[], authUser: string) {
  const [filter, setFilter] = useState<TodoFilter>("all")

  const filteredTodos = useMemo(() => {
    if (filter === "mine") return todos.filter(t => !t.done && t.assignee === authUser)
    if (filter === "delegated-out") return todos.filter(t => !t.done && t.author === authUser && t.assignee !== authUser)
    if (filter === "done") return todos.filter(t => t.done)
    return todos.filter(t => !t.done || filter === "all")
  }, [todos, filter, authUser])

  const mineCount = todos.filter(t => !t.done && t.assignee === authUser).length
  const delegatedCount = todos.filter(t => !t.done && t.author === authUser && t.assignee !== authUser).length

  const filterConfigs: FilterConfig[] = [
    { id: "all", label: "All" },
    { id: "mine", label: "Mine", count: mineCount },
    { id: "delegated-out", label: "Delegated", count: delegatedCount },
    { id: "done", label: "Done" },
  ]

  return { filter, setFilter, filteredTodos, filterConfigs }
}