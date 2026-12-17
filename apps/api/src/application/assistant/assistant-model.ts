import type { Board, ChatMessage, TaskInput } from "@workstream/contracts";

export type TaskEdit = {
  [Field in keyof TaskInput]: { field: Field; value: TaskInput[Field] };
}[keyof TaskInput];

export type SuggestedAction =
  | { kind: "create"; task: TaskInput }
  | { kind: "edit"; taskId: number; changes: TaskEdit[] }
  | { kind: "archive" | "restore"; taskId: number };

export interface AssistantModel {
  respond(input: {
    board: Board;
    messages: ChatMessage[];
    timeZone: string;
    now: Date;
  }): Promise<{ message: string; actions: SuggestedAction[] }>;
}

export class AssistantError extends Error {
  constructor(message: string, readonly status: 502 | 503) {
    super(message);
    this.name = "AssistantError";
  }
}
