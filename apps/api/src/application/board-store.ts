import type { Board, Column, Task } from "@workstream/contracts";

export type TaskRecord = Omit<Task, "checklist" | "comments">;

export interface BoardSession {
  getBoard(): Promise<Board>;
  findTask(id: number): Promise<TaskRecord | undefined>;
  findColumn(id: number): Promise<Column | undefined>;
  listColumns(): Promise<Column[]>;
  listActiveTaskIds(columnId: number): Promise<number[]>;
  countColumnTasks(columnId: number): Promise<number>;
  insertTask(task: Omit<TaskRecord, "id">): Promise<number>;
  updateTask(id: number, values: Partial<Omit<TaskRecord, "id">>): Promise<void>;
  removeTask(id: number): Promise<void>;
  insertColumn(column: Omit<Column, "id">): Promise<number>;
  updateColumn(id: number, values: Partial<Pick<Column, "name" | "position">>): Promise<void>;
  removeColumn(id: number): Promise<void>;
  insertChecklistItem(taskId: number, text: string): Promise<void>;
  updateChecklistItem(taskId: number, itemId: number, done: boolean): Promise<boolean>;
  removeChecklistItem(taskId: number, itemId: number): Promise<boolean>;
  insertComment(taskId: number, text: string, createdAt: string): Promise<void>;
}

export interface BoardStore {
  transaction<T>(work: (session: BoardSession) => Promise<T>): Promise<T>;
}
