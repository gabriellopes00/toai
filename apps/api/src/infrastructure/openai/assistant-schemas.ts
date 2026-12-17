import { labels, priorities, type TaskInput } from "@workstream/contracts";

function object(properties: Record<string, object>) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

const text = { type: "string" };
const integer = { type: "integer" };
const choice = (values: readonly string[]) => ({ type: "string", enum: values });
const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });

const taskFields: Record<keyof TaskInput, object> = {
  columnId: integer,
  title: text,
  description: text,
  label: nullable(choice(labels)),
  priority: choice(priorities),
  assignee: text,
  dueDate: nullable(text),
  blocked: { type: "boolean" },
};

export const replySchema = object({
  message: text,
  actions: {
    type: "array",
    items: {
      anyOf: [
        object({ kind: choice(["create"]), task: object(taskFields) }),
        object({
          kind: choice(["edit"]),
          taskId: integer,
          changes: {
            type: "array",
            items: {
              anyOf: Object.entries(taskFields).map(([field, value]) => object({ field: choice([field]), value })),
            },
          },
        }),
        object({ kind: choice(["archive", "restore"]), taskId: integer }),
      ],
    },
  },
});

export const taskDetailsTool = {
  type: "function" as const,
  name: "get_task_details",
  description: "Read descriptions, checklists, and recent comments for up to six exact task IDs from the board summary.",
  strict: true,
  parameters: object({ task_ids: { type: "array", items: integer } }),
};
