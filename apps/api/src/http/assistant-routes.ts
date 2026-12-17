import { assistantLimits, type ChatRequest, type ProposalDecision } from "@workstream/contracts";
import type { FastifyInstance } from "fastify";
import type { AssistantService } from "../application/assistant/assistant-service.js";

function object(properties: Record<string, object>) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

const chatBody = object({
  timeZone: { type: "string", minLength: 1, maxLength: 100 },
  messages: {
    type: "array",
    minItems: 1,
    maxItems: assistantLimits.history,
    items: object({
      role: { type: "string", enum: ["user", "assistant"] },
      content: { type: "string", minLength: 1, maxLength: assistantLimits.message },
    }),
  },
});

export async function assistantRoutes(app: FastifyInstance, { assistant }: { assistant: AssistantService }) {
  app.post<{ Body: ChatRequest }>("/assistant/chat", { schema: { body: chatBody } }, (request) => {
    return assistant.chat(request.body);
  });

  app.post<{ Params: { id: string }; Body: { decision: ProposalDecision } }>("/assistant/proposals/:id", {
    schema: {
      params: object({ id: { type: "string", format: "uuid" } }),
      body: object({ decision: { type: "string", enum: ["apply", "discard"] } }),
    },
  }, (request) => assistant.decide(request.params.id, request.body.decision));
}
