import type { ColumnKind, TaskInput } from "@workstream/contracts";

export class BoardError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 = 400,
  ) {
    super(message);
    this.name = "BoardError";
  }
}

export function requiredText(value: string, message: string) {
  const text = value.trim();
  if (!text) throw new BoardError(message);
  return text;
}

export function normalizeTask(input: TaskInput): TaskInput {
  if (input.dueDate !== null) {
    const date = new Date(input.dueDate + "T00:00:00.000Z");
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.dueDate) {
      throw new BoardError("Enter a valid due date.");
    }
  }

  return {
    ...input,
    title: requiredText(input.title, "Enter a task title."),
    description: input.description.trim(),
    assignee: input.assignee.trim(),
  };
}

export function completionDate(
  kind: ColumnKind,
  previous: string | null,
  now: () => string,
) {
  return kind === "done" ? (previous ?? now()) : null;
}
