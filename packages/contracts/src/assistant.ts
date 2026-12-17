export const assistantLimits = { message: 4000, history: 12 } as const;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  timeZone: string;
}

export interface ProposalChange {
  field: string;
  before?: string;
  after: string;
}

export interface AssistantProposal {
  id: string;
  kind: "create" | "move" | "edit" | "archive" | "restore";
  title: string;
  taskId?: number;
  changes: ProposalChange[];
}

export interface ChatReply {
  message: string;
  proposals: AssistantProposal[];
}

export type ProposalDecision = "apply" | "discard";

export interface ProposalResult {
  state: "applied" | "discarded" | "expired";
}
