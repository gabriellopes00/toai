import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import {
  CamelCasePlugin,
  Kysely,
  SqliteDialect,
  type Generated,
  type SqliteDatabase,
} from "kysely";
import type { Column, Comment, ChecklistItem } from "@workstream/contracts";
import type { TaskRecord } from "../application/board-store.js";

export interface Database {
  column: Omit<Column, "id"> & { id: Generated<number> };
  task: Omit<TaskRecord, "id" | "blocked" | "columnEnteredAt"> & {
    id: Generated<number>;
    blocked: number;
    columnEnteredAt: Generated<string | null>;
  };
  checklistItem: Omit<ChecklistItem, "id" | "done"> & {
    id: Generated<number>;
    taskId: number;
    done: number;
  };
  comment: Omit<Comment, "id"> & { id: Generated<number>; taskId: number };
}

export function openDatabase(filename: string) {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });

  return new Kysely<Database>({
    dialect: new SqliteDialect({ database: async () => connect(filename) }),
    plugins: [new CamelCasePlugin()],
  });
}

function connect(filename: string): SqliteDatabase {
  const connection = new DatabaseSync(filename);
  connection.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

  // Kysely takes query parameters as an array. Node's SQLite statements take positional arguments.
  return {
    close: () => connection.close(),
    prepare(sql) {
      const statement = connection.prepare(sql);
      return {
        reader: statement.columns().length > 0,
        all: (parameters) => statement.all(...parameters as SQLInputValue[]),
        iterate: (parameters) => statement.iterate(...parameters as SQLInputValue[]),
        run: (parameters) => statement.run(...parameters as SQLInputValue[]),
      };
    },
  };
}
