import { Migrator, type Kysely } from "kysely";
import type { Database } from "./database.js";
import { seedDemo } from "./demo-data.js";

export async function migrate(db: Kysely<Database>, demo: boolean) {
  let seededDemo = false;
  const migrator = new Migrator({
    db,
    provider: {
      async getMigrations() {
        return {
          "001_board": {
            async up(migration: Kysely<Database>) {
              await createBoard(migration);
              if (demo) {
                await seedDemo(migration);
                seededDemo = true;
              }
            },
          },
          "002_task_column_entry": {
            async up(migration: Kysely<Database>) {
              await migration.schema.alterTable("task").addColumn("columnEnteredAt", "text").execute();

              // The previous release already tracked entry into the completed column.
              await migration.updateTable("task").set(({ ref }) => ({ columnEnteredAt: ref("completedAt") }))
                .where("completedAt", "is not", null).execute();

              if (seededDemo) {
                await migration.updateTable("task").set(({ ref }) => ({ columnEnteredAt: ref("createdAt") }))
                  .where("columnEnteredAt", "is", null).execute();
              }
            },
          },
        };
      },
    },
  });

  const { error } = await migrator.migrateToLatest();
  if (error) throw error;
}

async function createBoard(db: Kysely<Database>) {
  await db.schema
    .createTable("column")
    .addColumn("id", "integer", (column) => column.primaryKey().autoIncrement())
    .addColumn("name", "text", (column) => column.notNull())
    .addColumn("kind", "text", (column) => column.notNull())
    .addColumn("position", "integer", (column) => column.notNull())
    .execute();

  await db.schema
    .createTable("task")
    .addColumn("id", "integer", (column) => column.primaryKey().autoIncrement())
    .addColumn("columnId", "integer", (column) => column.notNull().references("column.id"))
    .addColumn("title", "text", (column) => column.notNull())
    .addColumn("description", "text", (column) => column.notNull())
    .addColumn("label", "text")
    .addColumn("priority", "text", (column) => column.notNull())
    .addColumn("assignee", "text", (column) => column.notNull())
    .addColumn("dueDate", "text")
    .addColumn("blocked", "integer", (column) => column.notNull())
    .addColumn("position", "integer", (column) => column.notNull())
    .addColumn("createdAt", "text", (column) => column.notNull())
    .addColumn("completedAt", "text")
    .addColumn("archivedAt", "text")
    .execute();

  await db.schema
    .createIndex("taskColumnPositionIndex").on("task").columns(["columnId", "archivedAt", "position"])
    .execute();

  await db.schema
    .createTable("checklistItem")
    .addColumn("id", "integer", (column) => column.primaryKey().autoIncrement())
    .addColumn("taskId", "integer", (column) => column.notNull().references("task.id").onDelete("cascade"))
    .addColumn("text", "text", (column) => column.notNull())
    .addColumn("done", "integer", (column) => column.notNull())
    .execute();

  await db.schema
    .createTable("comment")
    .addColumn("id", "integer", (column) => column.primaryKey().autoIncrement())
    .addColumn("taskId", "integer", (column) => column.notNull().references("task.id").onDelete("cascade"))
    .addColumn("text", "text", (column) => column.notNull())
    .addColumn("createdAt", "text", (column) => column.notNull())
    .execute();

  await db.insertInto("column").values([
    { id: 1, name: "Backlog", kind: "backlog", position: 0 },
    { id: 2, name: "To do", kind: "queued", position: 1 },
    { id: 3, name: "In progress", kind: "active", position: 2 },
    { id: 4, name: "In review", kind: "review", position: 3 },
    { id: 5, name: "Done", kind: "done", position: 4 },
  ]).execute();
}
