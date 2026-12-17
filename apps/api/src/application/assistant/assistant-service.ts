import { randomUUID } from "node:crypto";
import type { AssistantProposal, ChatReply, ChatRequest, ProposalDecision, ProposalResult } from "@workstream/contracts";
import { BoardError } from "../../domain/board.js";
import type { BoardService } from "../board-service.js";
import { AssistantError, type AssistantModel } from "./assistant-model.js";
import { prepareProposal, type PreparedProposal } from "./task-proposals.js";

const proposalLifetime = 15 * 60 * 1000;
const maxProposals = 300;
const maxPerReply = 6;

interface PendingProposal {
  expiresAt: number;
  state: "pending" | "applying" | "applied" | "discarded";
  apply: PreparedProposal["apply"];
}

export class AssistantService {
  private readonly pending = new Map<string, PendingProposal>();

  constructor(private readonly board: BoardService, private readonly model: AssistantModel | undefined) {}

  async chat({ messages, timeZone }: ChatRequest): Promise<ChatReply> {
    const message = messages.at(-1);
    if (message?.role !== "user" || !message.content.trim()) {
      throw new BoardError("Enter a message for the assistant.");
    }
    if (!this.model) {
      throw new AssistantError("Set OPENAI_API_KEY in the root .env file and restart the server.", 503);
    }

    let validTimeZone = "UTC";
    try {
      validTimeZone = new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone;
    } catch {
      // Use UTC if the browser supplied an unrecognized time zone.
    }

    const board = await this.board.getBoard();
    const reply = await this.model.respond({ board, messages, timeZone: validTimeZone, now: new Date() });
    const proposals: AssistantProposal[] = [];
    const targetedTasks = new Set<number>();

    this.removeExpired();
    for (const action of reply.actions.slice(0, maxPerReply)) {
      let prepared: PreparedProposal | undefined;
      try {
        prepared = prepareProposal(this.board, board, action);
      } catch (error) {
        if (error instanceof BoardError) continue;
        throw error;
      }

      if (!prepared) continue;
      const taskId = prepared.preview.taskId;
      if (taskId !== undefined) {
        if (targetedTasks.has(taskId)) continue;
        targetedTasks.add(taskId);
      }
      if (this.pending.size >= maxProposals) break;

      const id = randomUUID();
      this.pending.set(id, { expiresAt: Date.now() + proposalLifetime, state: "pending", apply: prepared.apply });
      proposals.push({ ...prepared.preview, id });
    }

    const rejected = reply.actions.length > proposals.length;
    const note = rejected ? "\n\nSome requested changes could not be prepared. Review the proposals shown or ask for a fresh proposal." : "";
    return { message: reply.message.trim() + note, proposals };
  }

  async decide(id: string, decision: ProposalDecision): Promise<ProposalResult> {
    this.removeExpired();
    const proposal = this.pending.get(id);
    if (!proposal) return { state: "expired" };
    if (proposal.state === "applying") throw new BoardError("This proposal is already being applied.", 409);
    if (proposal.state !== "pending") return { state: proposal.state };

    if (decision === "discard") {
      proposal.state = "discarded";
    } else {
      proposal.state = "applying";
      try {
        await proposal.apply();
        proposal.state = "applied";
      } catch (error) {
        proposal.state = "pending";
        throw error;
      }
    }
    return { state: proposal.state };
  }

  private removeExpired() {
    const now = Date.now();
    for (const [id, proposal] of this.pending) {
      if (proposal.state !== "applying" && proposal.expiresAt <= now) this.pending.delete(id);
    }
  }
}
