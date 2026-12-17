import { limits, type AssistantProposal, type Board, type Column, type TaskInput } from "@workstream/contracts";
import type { BoardService, TaskChangeGuard } from "../board-service.js";
import { BoardError, normalizeTask } from "../../domain/board.js";
import type { SuggestedAction } from "./assistant-model.js";

export interface PreparedProposal {
  preview: Omit<AssistantProposal, "id">;
  apply: () => Promise<unknown>;
}

const fieldNames: Record<keyof TaskInput, string> = {
  title: "Title",
  columnId: "Column",
  description: "Description",
  assignee: "Assignee",
  label: "Label",
  priority: "Priority",
  dueDate: "Due date",
  blocked: "Blocked",
};

const fieldLimits = {
  title: limits.title,
  description: limits.description,
  assignee: limits.assignee,
};

export function prepareProposal(
  board: BoardService,
  snapshot: Board,
  action: SuggestedAction,
): PreparedProposal | undefined {
  const columns = new Map(snapshot.columns.map((column) => [column.id, column]));

  if (action.kind === "create") {
    const values = proposalTask(action.task);
    const column = columns.get(values.columnId);
    if (!column) return;

    const fields = Object.keys(fieldNames) as (keyof TaskInput)[];
    return {
      preview: {
        kind: "create",
        title: values.title,
        changes: fields.filter((field) => field !== "title" && values[field] && field !== "blocked")
          .map((field) => ({ field: fieldNames[field], after: describeValue(field, values[field], columns) }))
          .concat(values.blocked ? [{ field: fieldNames.blocked, after: "Yes" }] : []),
      },
      apply: () => board.createTask(values, column),
    };
  }

  const task = snapshot.tasks.find(({ id }) => id === action.taskId);
  const source = task && columns.get(task.columnId);
  if (!task || !source) return;

  const data: TaskInput = {
    title: task.title,
    columnId: task.columnId,
    priority: task.priority,
    label: task.label,
    description: task.description,
    assignee: task.assignee,
    dueDate: task.dueDate,
    blocked: task.blocked,
  };
  const guard: TaskChangeGuard = {
    task: { ...data, columnEnteredAt: task.columnEnteredAt, archivedAt: task.archivedAt },
    column: source,
  };

  if (action.kind === "archive" || action.kind === "restore") {
    const archive = action.kind === "archive";
    if (Boolean(task.archivedAt) === archive) return;

    return {
      preview: {
        kind: action.kind,
        title: task.title,
        taskId: task.id,
        changes: [{ field: "Location", before: archive ? source.name : "Archive", after: archive ? "Archive" : source.name }],
      },
      apply: () => board.setArchived(task.id, archive, guard),
    };
  }

  if (action.kind !== "edit" || task.archivedAt) return;
  const patch = Object.fromEntries(action.changes.map(({ field, value }) => [field, value])) as Partial<TaskInput>;
  const values = proposalTask({ ...data, ...patch });
  const destination = columns.get(values.columnId);
  if (!destination) return;

  const fields = (Object.keys(patch) as (keyof TaskInput)[]).filter((field) => data[field] !== values[field]);
  if (!fields.length) return;

  return {
    preview: {
      kind: fields.length === 1 && fields[0] === "columnId" ? "move" : "edit",
      title: task.title,
      taskId: task.id,
      changes: fields.map((field) => ({
        field: fieldNames[field],
        before: describeValue(field, data[field], columns),
        after: describeValue(field, values[field], columns),
      })),
    },
    apply: () => board.updateTask(task.id, values, guard, destination),
  };
}

function proposalTask(input: TaskInput) {
  const task = normalizeTask(input);
  for (const [field, max] of Object.entries(fieldLimits)) {
    if (task[field as keyof typeof fieldLimits].length > max) {
      throw new BoardError(`${field} exceeds its board limit.`);
    }
  }
  return task;
}

function describeValue(field: keyof TaskInput, value: TaskInput[keyof TaskInput], columns: Map<number, Column>) {
  switch (field) {
    case "columnId": return columns.get(Number(value))?.name ?? "";
    case "blocked": return value ? "Yes" : "No";
    case "assignee": return String(value || "Unassigned");
    default: return value === null || value === "" ? "None" : String(value);
  }
}
