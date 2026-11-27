import type { Kysely, Selectable } from "kysely";
import type { Board, ChecklistItem, Column, Comment } from "@workstream/contracts";
import type { BoardSession, BoardStore, TaskRecord } from "../application/board-store.js";
import type { Database } from "./database.js";

export class KyselyBoardStore implements BoardStore {
  constructor(private readonly db: Kysely<Database>) {}

  transaction<T>(work: (session: BoardSession) => Promise<T>) {
    return this.db.transaction().execute((transaction) => work(new KyselyBoardSession(transaction)));
  }
}

class KyselyBoardSession implements BoardSession {
  constructor(private readonly db: Kysely<Database>) {}

  async getBoard(): Promise<Board> {
    const columns = await this.listColumns();
    const tasks = await this.db.selectFrom("task").selectAll()
      .orderBy("columnId").orderBy("position").orderBy("id").execute();
    const checklist = await this.db.selectFrom("checklistItem").selectAll().orderBy("id").execute();
    const comments = await this.db.selectFrom("comment").selectAll().orderBy("id").execute();

    const checklistsByTask = groupByTask<ChecklistItem>(checklist.map(({ done, ...item }) => ({
      ...item,
      done: Boolean(done),
    })));
    const commentsByTask = groupByTask<Comment>(comments);

    return {
      columns,
      tasks: tasks.map((task) => ({
        ...fromTaskRow(task),
        checklist: checklistsByTask.get(task.id) ?? [],
        comments: commentsByTask.get(task.id) ?? [],
      })),
    };
  }

  async findTask(id: number) {
    const row = await this.db.selectFrom("task").selectAll().where("id", "=", id).executeTakeFirst();
    return row && fromTaskRow(row);
  }

  findColumn(id: number) {
    return this.db.selectFrom("column").selectAll().where("id", "=", id).executeTakeFirst();
  }

  listColumns() {
    return this.db.selectFrom("column").selectAll().orderBy("position").execute();
  }

  async listActiveTaskIds(columnId: number) {
    const rows = await this.db.selectFrom("task").select("id").where("columnId", "=", columnId)
      .where("archivedAt", "is", null).orderBy("position").orderBy("id").execute();
    return rows.map(({ id }) => id);
  }

  async countColumnTasks(columnId: number) {
    const row = await this.db.selectFrom("task").select(({ fn }) => fn.countAll<number>().as("count"))
      .where("columnId", "=", columnId).executeTakeFirstOrThrow();
    return row.count;
  }

  async insertTask({ blocked, ...task }: Omit<TaskRecord, "id">) {
    const row = await this.db.insertInto("task").values({ ...task, blocked: Number(blocked) })
      .returning("id").executeTakeFirstOrThrow();
    return row.id;
  }

  async updateTask(id: number, { blocked, ...values }: Partial<Omit<TaskRecord, "id">>) {
    await this.db.updateTable("task")
      .set({ ...values, blocked: blocked === undefined ? undefined : Number(blocked) })
      .where("id", "=", id).execute();
  }

  async removeTask(id: number) {
    await this.db.deleteFrom("task").where("id", "=", id).execute();
  }

  async insertColumn(column: Omit<Column, "id">) {
    const row = await this.db.insertInto("column").values(column).returning("id").executeTakeFirstOrThrow();
    return row.id;
  }

  async updateColumn(id: number, values: Partial<Pick<Column, "name" | "position">>) {
    await this.db.updateTable("column").set(values).where("id", "=", id).execute();
  }

  async removeColumn(id: number) {
    await this.db.deleteFrom("column").where("id", "=", id).execute();
  }

  async insertChecklistItem(taskId: number, text: string) {
    await this.db.insertInto("checklistItem").values({ taskId, text, done: 0 }).execute();
  }

  async updateChecklistItem(taskId: number, itemId: number, done: boolean) {
    const row = await this.db.updateTable("checklistItem").set({ done: Number(done) })
      .where("taskId", "=", taskId).where("id", "=", itemId).executeTakeFirst();
    return row.numUpdatedRows > 0n;
  }

  async removeChecklistItem(taskId: number, itemId: number) {
    const row = await this.db.deleteFrom("checklistItem").where("taskId", "=", taskId)
      .where("id", "=", itemId).executeTakeFirst();
    return row.numDeletedRows > 0n;
  }

  async insertComment(taskId: number, text: string, createdAt: string) {
    await this.db.insertInto("comment").values({ taskId, text, createdAt }).execute();
  }
}

function fromTaskRow({ blocked, ...task }: Selectable<Database["task"]>): TaskRecord {
  return { ...task, blocked: Boolean(blocked) };
}

function groupByTask<T>(rows: (T & { taskId: number })[]) {
  const result = new Map<number, T[]>();
  for (const { taskId, ...item } of rows) {
    const list = result.get(taskId) ?? [];
    list.push(item as T);
    result.set(taskId, list);
  }
  return result;
}
