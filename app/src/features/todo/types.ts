export interface Todo {
  /** Numbers for tasks added in the widget; "ticket-<id>" for tasks that come from claimed / assigned tickets */
  id: TodoId
  text: string
  done: boolean
  author: string      // who created / delegated it
  assignee: string    // who should do it
  priority: "low" | "medium" | "high"
  delegated: boolean  // true when author !== assignee
  /** Set when the task is a tech support ticket someone claimed or was assigned */
  ticketId?: string
  /** Account ids behind `author` / `assignee` (saved tasks and ticket tasks) */
  authorId?: string
  assigneeId?: string
}

export type TodoId = number | string

export type TodoFilter = "all" | "mine" | "delegated-out" | "done"
export type AssignMode = "self" | "delegate"

export interface FilterConfig {
  id: TodoFilter,
  label: string,
  count?: number
}

export interface TodoStore {
  /** The signed-in user's name, as `author` / `assignee` show it */
  me: string,
  /** Everyone a task can be delegated to */
  people: { id: string; name: string }[],
  todos: Todo[],
  toggle: (id: TodoId) => void, // toggle incomplete/complete state (ticket tasks are resolved on the Tickets page instead)
  addTodo: (todo: Omit<Todo, "id">) => void,
  removeCompletedTodos: () => void
}