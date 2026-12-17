import type { Column, MoveTaskInput, TaskInput } from "@workstream/contracts";
import { BoardError, completionDate, normalizeTask, requiredText } from "../domain/board.js";
import type { BoardSession, BoardStore, TaskRecord } from "./board-store.js";

export type ExpectedColumn = Pick<Column, "id" | "name">;
export type ExpectedTask = Pick<TaskRecord, keyof TaskInput | "columnEnteredAt" | "archivedAt">;

export interface TaskChangeGuard {
  task: ExpectedTask;
  column: ExpectedColumn;
}

export class BoardService {
  constructor(
    private readonly store: BoardStore,
    private readonly now = () => new Date().toISOString(),
  ) {}

  getBoard() {
    return this.store.transaction((session) => session.getBoard());
  }

  createTask(input: TaskInput, expectedColumn?: ExpectedColumn) {
    return this.store.transaction(async (session) => {
      const values = normalizeTask(input);
      const column = await this.getColumn(session, values.columnId, expectedColumn);
      const ids = await session.listActiveTaskIds(column.id);
      const createdAt = this.now();
      return session.insertTask({
        ...values,
        position: ids.length,
        createdAt,
        columnEnteredAt: createdAt,
        completedAt: completionDate(column.kind, null, () => createdAt),
        archivedAt: null,
      });
    });
  }

  updateTask(id: number, input: TaskInput, guard?: TaskChangeGuard, destination?: ExpectedColumn) {
    return this.store.transaction(async (session) => {
      const task = guard ? await this.getGuardedTask(session, id, guard) : await this.getActiveTask(session, id);
      const values = normalizeTask(input);
      const column = await this.getColumn(session, values.columnId, destination);
      const moved = task.columnId !== column.id;
      const changedAt = this.now();

      if (moved) {
        await this.placeTask(session, task.id, task.columnId, { columnId: column.id });
      }
      await session.updateTask(id, {
        ...values,
        columnEnteredAt: moved ? changedAt : task.columnEnteredAt,
        completedAt: completionDate(column.kind, task.completedAt, () => changedAt),
      });
    });
  }

  moveTask(id: number, input: MoveTaskInput) {
    return this.store.transaction(async (session) => {
      const task = await this.getActiveTask(session, id);
      const column = await this.getColumn(session, input.columnId);
      await this.placeTask(session, id, task.columnId, input);
      if (task.columnId !== column.id) {
        const movedAt = this.now();
        await session.updateTask(id, {
          columnEnteredAt: movedAt,
          completedAt: completionDate(column.kind, task.completedAt, () => movedAt),
        });
      }
    });
  }

  setArchived(id: number, archived: boolean, guard?: TaskChangeGuard) {
    return this.store.transaction(async (session) => {
      const task = guard ? await this.getGuardedTask(session, id, guard) : await this.getTask(session, id);
      if (Boolean(task.archivedAt) === archived) return;

      if (archived) {
        await session.updateTask(id, { archivedAt: this.now() });
        await this.repositionTasks(session, await session.listActiveTaskIds(task.columnId));
      } else {
        const ids = await session.listActiveTaskIds(task.columnId);
        await session.updateTask(id, { archivedAt: null, position: ids.length });
      }
    });
  }

  deleteTask(id: number) {
    return this.store.transaction(async (session) => {
      const task = await this.getTask(session, id);
      if (!task.archivedAt) throw new BoardError("Archive the task before deleting it.", 409);
      await session.removeTask(id);
    });
  }

  createColumn(name: string) {
    return this.store.transaction(async (session) => {
      const columns = await session.listColumns();
      const value = this.uniqueColumnName(columns, name);
      return session.insertColumn({ name: value, kind: "queued", position: columns.length });
    });
  }

  renameColumn(id: number, name: string) {
    return this.store.transaction(async (session) => {
      await this.getColumn(session, id);
      const columns = await session.listColumns();
      const value = this.uniqueColumnName(columns.filter((column) => column.id !== id), name);
      await session.updateColumn(id, { name: value });
    });
  }

  shiftColumn(id: number, direction: "left" | "right") {
    return this.store.transaction(async (session) => {
      const current = await this.getColumn(session, id);
      const columns = await session.listColumns();
      const neighbor = columns[current.position + (direction === "left" ? -1 : 1)];
      if (!neighbor) return;

      await session.updateColumn(current.id, { position: neighbor.position });
      await session.updateColumn(neighbor.id, { position: current.position });
    });
  }

  deleteColumn(id: number) {
    return this.store.transaction(async (session) => {
      const column = await this.getColumn(session, id);
      if (column.kind === "done") throw new BoardError("Keep a completed column on the board.", 409);
      if (await session.countColumnTasks(id)) {
        throw new BoardError("Move or remove all active and archived tasks in this column first.", 409);
      }

      await session.removeColumn(id);
      const columns = await session.listColumns();
      for (const [position, remaining] of columns.entries()) {
        if (remaining.position !== position) {
          await session.updateColumn(remaining.id, { position });
        }
      }
    });
  }

  addChecklistItem(taskId: number, text: string) {
    return this.store.transaction(async (session) => {
      await this.getActiveTask(session, taskId);
      await session.insertChecklistItem(taskId, requiredText(text, "Enter a checklist item."));
    });
  }

  setChecklistItem(taskId: number, itemId: number, done: boolean) {
    return this.store.transaction(async (session) => {
      await this.getActiveTask(session, taskId);
      if (!await session.updateChecklistItem(taskId, itemId, done)) {
        throw new BoardError("Checklist item not found.", 404);
      }
    });
  }

  deleteChecklistItem(taskId: number, itemId: number) {
    return this.store.transaction(async (session) => {
      await this.getActiveTask(session, taskId);
      if (!await session.removeChecklistItem(taskId, itemId)) {
        throw new BoardError("Checklist item not found.", 404);
      }
    });
  }

  addComment(taskId: number, text: string) {
    return this.store.transaction(async (session) => {
      await this.getActiveTask(session, taskId);
      await session.insertComment(taskId, requiredText(text, "Enter a comment."), this.now());
    });
  }

  private async getColumn(session: BoardSession, id: number, expected?: ExpectedColumn) {
    const column = await session.findColumn(id);
    if (expected && (column?.id !== expected.id || column.name !== expected.name)) {
      throw new BoardError("A column changed after this proposal. Ask the assistant for a new proposal.", 409);
    }
    if (!column) throw new BoardError("Column not found.", 404);
    return column;
  }

  private async getTask(session: BoardSession, id: number) {
    const task = await session.findTask(id);
    if (!task) throw new BoardError("Task not found.", 404);
    return task;
  }

  private async getActiveTask(session: BoardSession, id: number) {
    const task = await this.getTask(session, id);
    if (task.archivedAt) throw new BoardError("Restore the task before editing it.", 409);
    return task;
  }

  private async getGuardedTask(session: BoardSession, id: number, guard: TaskChangeGuard) {
    const task = await session.findTask(id);
    const fields = Object.keys(guard.task) as (keyof ExpectedTask)[];
    if (!task || fields.some((field) => task[field] !== guard.task[field])) {
      throw new BoardError("The task changed after this proposal. Ask the assistant for a new proposal.", 409);
    }
    await this.getColumn(session, task.columnId, guard.column);
    return task;
  }

  private uniqueColumnName(columns: { name: string }[], name: string) {
    const value = requiredText(name, "Enter a column name.");
    if (columns.some((column) => column.name.toLowerCase() === value.toLowerCase())) {
      throw new BoardError("A column already has that name.", 409);
    }
    return value;
  }

  private async placeTask(session: BoardSession, id: number, from: number, input: MoveTaskInput) {
    if (input.anchorTaskId === id && from === input.columnId) return;
    const destination = (await session.listActiveTaskIds(input.columnId)).filter((taskId) => taskId !== id);
    let position = destination.length;
    if (input.anchorTaskId !== undefined) {
      const anchor = destination.indexOf(input.anchorTaskId);
      if (anchor < 0) throw new BoardError("The target task has moved. Try again.", 409);
      position = anchor + (input.side === "after" ? 1 : 0);
    }

    destination.splice(position, 0, id);
    if (from !== input.columnId) {
      await session.updateTask(id, { columnId: input.columnId });
      await this.repositionTasks(session, await session.listActiveTaskIds(from));
    }
    await this.repositionTasks(session, destination);
  }

  private async repositionTasks(session: BoardSession, ids: number[]) {
    for (const [position, id] of ids.entries()) {
      await session.updateTask(id, { position });
    }
  }
}
