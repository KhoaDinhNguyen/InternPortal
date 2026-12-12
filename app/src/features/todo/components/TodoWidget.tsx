import { useTodoFilter } from "../hooks";

import NewTodoPanel from "./NewTodoPanel";
import TodoView from "./TodoView";
import Card from "@components/Card";
import CardHeader from "@components/CardHeader";
import EmptyState from "@components/EmptyState";
import { DismissCompleteButton, FilterButton } from "./TodoButtons";

import type { TodoStore } from "../types";

interface TodoWidgetProps {
  todoStore: TodoStore;
}

/**
 * Renders to-do widget, includes:
 * - To-do list
 * - Filter system
 * - Remove completed to-do task
 * - Add new to-do task
 */
export default function TodoWidget({ todoStore }: TodoWidgetProps) {
  const { me: authUser, people, todos, toggle, addTodo, removeCompletedTodos } = todoStore;
  const { filter, setFilter, filteredTodos, filterConfigs } = useTodoFilter(todos, authUser);

  return (
    <Card>
      <CardHeader
        title="Team To-Do"
        action={
          <div className="flex flex-wrap items-center gap-1">
            {filterConfigs.map((f) => (
              <FilterButton key={f.id} filter={filter} setFilter={setFilter} filterConfig={f} />
            ))}
          </div>
        }
      />

      {filteredTodos.some((t) => t.done) && <DismissCompleteButton dismiss={removeCompletedTodos} />}

      <div className="max-h-75 overflow-y-auto px-5">
        {filteredTodos.length === 0 ? (
          <EmptyState compact icon="inbox" message="All clear" hint="Nothing in this list right now." />
        ) : (
          filteredTodos.map((todo) => (
            <TodoView key={todo.id} todo={todo} toggleComplete={toggle} authUser={authUser} />
          ))
        )}
      </div>

      <NewTodoPanel addTodo={addTodo} authUser={authUser} people={people} />
    </Card>
  );
}
