import { labels, limits, priorities } from "@workstream/contracts";
import type { MoveTaskInput, TaskInput } from "@workstream/contracts";
import type { FastifyInstance } from "fastify";
import type { BoardService } from "../application/board-service.js";

const id = { type: "integer", minimum: 1, maximum: Number.MAX_SAFE_INTEGER };
const flag = { type: "boolean" };
const text = (maxLength: number) => ({ type: "string", maxLength });
const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });
const choice = (values: readonly string[]) => ({ type: "string", enum: values });

function object(properties: Record<string, unknown>, required = Object.keys(properties)) {
  return { type: "object", properties, required, additionalProperties: false };
}

const task = object({
  columnId: id,
  title: text(limits.title),
  description: text(limits.description),
  label: nullable(choice(labels)),
  priority: choice(priorities),
  assignee: text(limits.assignee),
  dueDate: nullable({ type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
  blocked: flag,
});

type ById = { id: number };
type ChecklistParams = ById & { itemId: number };
const params = object({ id });
const checklistParams = object({ id, itemId: id });
const columnName = object({ name: text(limits.columnName) });

export async function boardRoutes(app: FastifyInstance, { board }: { board: BoardService }) {
  app.get("/health", async () => ({ status: "ok" }));
  app.get("/board", async () => board.getBoard());

  app.post<{ Body: TaskInput }>("/tasks", { schema: { body: task } }, async (request, reply) => {
    return reply.code(201).send({ id: await board.createTask(request.body) });
  });

  app.put<{ Params: ById; Body: TaskInput }>("/tasks/:id", { schema: { params, body: task } }, async (request, reply) => {
    await board.updateTask(request.params.id, request.body);
    return reply.code(204).send();
  });

  app.patch<{ Params: ById; Body: MoveTaskInput }>("/tasks/:id/position", {
    schema: {
      params,
      body: object({ columnId: id, anchorTaskId: id, side: choice(["before", "after"]) }, ["columnId"]),
    },
  }, async (request, reply) => {
    await board.moveTask(request.params.id, request.body);
    return reply.code(204).send();
  });

  app.patch<{ Params: ById; Body: { archived: boolean } }>("/tasks/:id/archive", {
    schema: { params, body: object({ archived: flag }) },
  }, async (request, reply) => {
    await board.setArchived(request.params.id, request.body.archived);
    return reply.code(204).send();
  });

  app.delete<{ Params: ById }>("/tasks/:id", { schema: { params } }, async (request, reply) => {
    await board.deleteTask(request.params.id);
    return reply.code(204).send();
  });

  app.post<{ Body: { name: string } }>("/columns", { schema: { body: columnName } }, async (request, reply) => {
    return reply.code(201).send({ id: await board.createColumn(request.body.name) });
  });

  app.patch<{ Params: ById; Body: { name: string } }>("/columns/:id", {
    schema: { params, body: columnName },
  }, async (request, reply) => {
    await board.renameColumn(request.params.id, request.body.name);
    return reply.code(204).send();
  });

  app.patch<{ Params: ById; Body: { direction: "left" | "right" } }>("/columns/:id/position", {
    schema: { params, body: object({ direction: choice(["left", "right"]) }) },
  }, async (request, reply) => {
    await board.shiftColumn(request.params.id, request.body.direction);
    return reply.code(204).send();
  });

  app.delete<{ Params: ById }>("/columns/:id", { schema: { params } }, async (request, reply) => {
    await board.deleteColumn(request.params.id);
    return reply.code(204).send();
  });

  app.post<{ Params: ById; Body: { text: string } }>("/tasks/:id/checklist", {
    schema: { params, body: object({ text: text(limits.checklistText) }) },
  }, async (request, reply) => {
    await board.addChecklistItem(request.params.id, request.body.text);
    return reply.code(204).send();
  });

  app.patch<{ Params: ChecklistParams; Body: { done: boolean } }>("/tasks/:id/checklist/:itemId", {
    schema: { params: checklistParams, body: object({ done: flag }) },
  }, async (request, reply) => {
    const { id, itemId } = request.params;
    await board.setChecklistItem(id, itemId, request.body.done);
    return reply.code(204).send();
  });

  app.delete<{ Params: ChecklistParams }>("/tasks/:id/checklist/:itemId", {
    schema: { params: checklistParams },
  }, async (request, reply) => {
    const { id, itemId } = request.params;
    await board.deleteChecklistItem(id, itemId);
    return reply.code(204).send();
  });

  app.post<{ Params: ById; Body: { text: string } }>("/tasks/:id/comments", {
    schema: { params, body: object({ text: text(limits.comment) }) },
  }, async (request, reply) => {
    await board.addComment(request.params.id, request.body.text);
    return reply.code(204).send();
  });
}
