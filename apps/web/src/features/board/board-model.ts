import type { Board, Label, Priority, Task } from "@workstream/contracts";

export const priorityName: Record<Priority, string> = { low: "Low", medium: "Medium", high: "High" };

export function taskCode(id: number) {
  return `WK-${String(id).padStart(3, "0")}`;
}

export function completionCount(task: Task) {
  return task.checklist.filter((item) => item.done).length;
}

export function initials(name: string) {
  const words = name.split(/\s+/);
  return (words.length > 1 ? (words[0]?.[0] ?? "") + (words.at(-1)?.[0] ?? "") : name.slice(0, 2)).toUpperCase();
}

export function todayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(date: string) {
  const value = date.length === 10 ? date + "T00:00:00" : date;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value));
}

export function isOverdue(task: Task, today: string) {
  return Boolean(task.dueDate && task.dueDate < today && !task.completedAt);
}

export function getStats(board: Board, today: string) {
  const tasks = board.tasks.filter((task) => !task.archivedAt);
  const activeColumns = new Set(board.columns.filter(({ kind }) => kind === "active" || kind === "review").map(({ id }) => id));

  return {
    total: tasks.length,
    active: tasks.filter((task) => activeColumns.has(task.columnId)).length,
    done: tasks.filter((task) => task.completedAt).length,
    overdue: tasks.filter((task) => isOverdue(task, today)).length,
  };
}

export interface Filters {
  label: Label | "";
  priority: Priority | "";
  assignee: string;
  overdue: boolean;
  blocked: boolean;
}

export const emptyFilters: Filters = { label: "", priority: "", assignee: "", overdue: false, blocked: false };

export function countFilters(filters: Filters) {
  return Object.values(filters).filter(Boolean).length;
}

export function matchesTask(task: Task, query: string, filters: Filters, today: string) {
  const searchable = [task.title, task.description, task.assignee, task.label, taskCode(task.id)].join(" ").toLowerCase();
  return searchable.includes(query.trim().toLowerCase())
    && (!filters.label || task.label === filters.label)
    && (!filters.priority || task.priority === filters.priority)
    && (!filters.assignee || task.assignee === filters.assignee)
    && (!filters.overdue || isOverdue(task, today))
    && (!filters.blocked || (task.blocked && !task.completedAt));
}
