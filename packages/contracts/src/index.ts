export const labels = ["Design", "Engineering", "Research", "Product", "Operations"] as const;
export const priorities = ["low", "medium", "high"] as const;
export const columnKinds = ["backlog", "queued", "active", "review", "done"] as const;
export const limits = {
  title: 140,
  description: 8000,
  assignee: 60,
  columnName: 48,
  checklistText: 240,
  comment: 2000,
} as const;

export type Label = (typeof labels)[number];
export type Priority = (typeof priorities)[number];
export type ColumnKind = (typeof columnKinds)[number];

export interface Column {
  id: number;
  name: string;
  kind: ColumnKind;
  position: number;
}

export interface TaskInput {
  columnId: number;
  title: string;
  description: string;
  label: Label | null;
  priority: Priority;
  assignee: string;
  dueDate: string | null;
  blocked: boolean;
}

export interface ChecklistItem {
  id: number;
  text: string;
  done: boolean;
}

export interface Comment {
  id: number;
  text: string;
  createdAt: string;
}

export interface Task extends TaskInput {
  id: number;
  position: number;
  createdAt: string;
  columnEnteredAt: string | null;
  completedAt: string | null;
  archivedAt: string | null;
  checklist: ChecklistItem[];
  comments: Comment[];
}

export interface Board {
  columns: Column[];
  tasks: Task[];
}

export interface MoveTaskInput {
  columnId: number;
  anchorTaskId?: number;
  side?: "before" | "after";
}

export * from "./assistant.js";
