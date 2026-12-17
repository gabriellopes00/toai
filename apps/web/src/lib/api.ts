import type { Board, ChatReply, ChatRequest, MoveTaskInput, ProposalDecision, ProposalResult, TaskInput } from "@workstream/contracts";

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api" + path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the local server. Try again.");
  }

  if (!response.ok) {
    const error: { message?: string } | null = await response.json().catch(() => null);
    throw new Error(error?.message ?? "The server could not complete the request. Try again.");
  }
  return response.status === 204 ? undefined as T : response.json();
}

export const api = {
  board: () => request<Board>("/board"),
  createTask: (input: TaskInput) => request<{ id: number }>("/tasks", "POST", input),
  updateTask: (id: number, input: TaskInput) => request<void>(`/tasks/${id}`, "PUT", input),
  moveTask: (id: number, input: MoveTaskInput) => request<void>(`/tasks/${id}/position`, "PATCH", input),
  archiveTask: (id: number, archived: boolean) => request<void>(`/tasks/${id}/archive`, "PATCH", { archived }),
  deleteTask: (id: number) => request<void>(`/tasks/${id}`, "DELETE"),
  createColumn: (name: string) => request<{ id: number }>("/columns", "POST", { name }),
  renameColumn: (id: number, name: string) => request<void>(`/columns/${id}`, "PATCH", { name }),
  shiftColumn: (id: number, direction: "left" | "right") =>
    request<void>(`/columns/${id}/position`, "PATCH", { direction }),
  deleteColumn: (id: number) => request<void>(`/columns/${id}`, "DELETE"),
  addChecklistItem: (id: number, text: string) => request<void>(`/tasks/${id}/checklist`, "POST", { text }),
  setChecklistItem: (id: number, itemId: number, done: boolean) =>
    request<void>(`/tasks/${id}/checklist/${itemId}`, "PATCH", { done }),
  deleteChecklistItem: (id: number, itemId: number) =>
    request<void>(`/tasks/${id}/checklist/${itemId}`, "DELETE"),
  addComment: (id: number, text: string) => request<void>(`/tasks/${id}/comments`, "POST", { text }),
  chat: (input: ChatRequest) => request<ChatReply>("/assistant/chat", "POST", input),
  decideProposal: (id: string, decision: ProposalDecision) =>
    request<ProposalResult>(`/assistant/proposals/${id}`, "POST", { decision }),
};
