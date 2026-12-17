import { Archive, ArrowRight, Check, CircleAlert, FilePlus2, MoveRight, Pencil, RotateCcw, X } from "lucide-react";
import type { AssistantProposal, ProposalDecision, ProposalResult } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import { taskCode } from "@/features/board/board-model";

const proposalTypes = {
  create: { label: "Create task", icon: FilePlus2 },
  move: { label: "Move task", icon: MoveRight },
  edit: { label: "Edit task", icon: Pencil },
  archive: { label: "Archive task", icon: Archive },
  restore: { label: "Restore task", icon: RotateCcw },
} as const;

export interface ProposalView {
  proposal: AssistantProposal;
  state: "pending" | "applying" | "discarding" | ProposalResult["state"];
  error?: string;
}

export function ProposalCard({ item, onDecide, busy }: {
  item: ProposalView;
  onDecide: (id: string, decision: ProposalDecision) => void;
  busy: boolean;
}) {
  const { proposal, state, error } = item;
  const { icon: Icon, label } = proposalTypes[proposal.kind];
  const pending = state === "pending";
  const resolved = state === "applied" || state === "discarded" || state === "expired";

  return (
    <article className="assistant-proposal" aria-label={`${label}: ${proposal.title}`}>
      <div className="assistant-proposal-header">
        <span className="assistant-proposal-kind"><Icon size={15} aria-hidden="true" /> {label}</span>
        <span className={`assistant-proposal-status state-${state}`} role="status">
          {state === "applied" && <><Check size={14} /> Applied</>}
          {state === "discarded" && <><X size={14} /> Discarded</>}
          {state === "expired" && <><CircleAlert size={14} /> Expired</>}
          {!resolved && "Needs approval"}
        </span>
      </div>
      <div className="assistant-proposal-body">
        {proposal.taskId !== undefined && <span className="task-code">{taskCode(proposal.taskId)}</span>}
        <h3>{proposal.title}</h3>
        <dl className="assistant-proposal-changes">
          {proposal.changes.map(({ field, before, after }) => (
            <div key={field}>
              <dt>{field}</dt>
              <dd>
                {before !== undefined && <><span>{before}</span><ArrowRight size={13} aria-label="to" /></>}
                <strong>{after}</strong>
              </dd>
            </div>
          ))}
        </dl>
        {error && <p className="assistant-error" role="alert"><CircleAlert size={15} /> {error}</p>}
      </div>
      {!resolved && (
        <div className="assistant-proposal-actions">
          <Button type="button" size="sm" variant="ghost" disabled={!pending}
            onClick={() => onDecide(proposal.id, "discard")}>
            {state === "discarding" ? "Discarding…" : "Discard"}
          </Button>
          <Button type="button" size="sm" disabled={!pending || busy} onClick={() => onDecide(proposal.id, "apply")}>
            {state === "applying" ? "Applying…" : "Apply"}
          </Button>
        </div>
      )}
    </article>
  );
}
