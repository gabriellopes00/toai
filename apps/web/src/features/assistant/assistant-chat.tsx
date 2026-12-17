import { ArrowUp, CircleAlert, RotateCcw, Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { assistantLimits, type ChatMessage, type ProposalDecision, type ProposalResult } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form-controls";
import { taskCode } from "@/features/board/board-model";
import { api } from "@/lib/api";
import { ProposalCard, type ProposalView } from "./proposal-card";
import "./assistant.css";

interface TranscriptMessage extends ChatMessage {
  id: string;
  proposals?: ProposalView[];
}

const suggestedQuestions = ["What’s overdue?", "What’s in progress?"];

export function AssistantChat({ hidden, busy, applyProposal }: {
  hidden: boolean;
  busy: boolean;
  applyProposal: (id: string) => Promise<ProposalResult>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const requestPending = useRef(false);
  const decisionsPending = useRef(new Set<string>());
  const transcript = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const composerId = useId();
  const pending = messages.reduce((count, message) =>
    count + (message.proposals?.filter((item) => item.state === "pending").length ?? 0), 0);

  useEffect(() => {
    if (open && !hidden) input.current?.focus({ preventScroll: true });
  }, [open, hidden]);

  useEffect(() => {
    if (open && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [open, messages.length, sending, error]);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  }

  async function send(text: string, retry = false) {
    const content = text.trim();
    if (requestPending.current || (!retry && !content)) return;

    const history = retry ? messages : [...messages, { role: "user" as const, id: crypto.randomUUID(), content }];
    requestPending.current = true;
    setSending(true);
    setError("");
    if (!retry) {
      setDraft("");
      setMessages(history);
    }

    try {
      const response = await api.chat({
        messages: modelHistory(history),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response.message,
        proposals: response.proposals.map((proposal) => ({ proposal, state: "pending" })),
      }]);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The assistant could not respond. Try again.");
    } finally {
      requestPending.current = false;
      setSending(false);
    }
  }

  function updateProposal(id: string, state: ProposalView["state"], error?: string) {
    setMessages((current) => current.map((message) => {
      if (!message.proposals?.some(({ proposal }) => proposal.id === id)) return message;
      return {
        ...message,
        proposals: message.proposals.map((item) => item.proposal.id === id ? { ...item, state, error } : item),
      };
    }));
  }

  async function decide(id: string, decision: ProposalDecision) {
    if (decisionsPending.current.has(id)) return;

    decisionsPending.current.add(id);
    updateProposal(id, decision === "apply" ? "applying" : "discarding");
    try {
      const { state } = decision === "apply" ? await applyProposal(id) : await api.decideProposal(id, "discard");
      updateProposal(id, state);
    } catch (error) {
      updateProposal(id, "pending", error instanceof Error ? error.message : "Could not update the proposal.");
    } finally {
      decisionsPending.current.delete(id);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  return (
    <div hidden={hidden}>
      {!open ? (
        <Button type="button" ref={launcher} className="assistant-launcher" onClick={() => setOpen(true)}>
          <Sparkles size={19} aria-hidden="true" /> Ask AI
          {pending > 0 && <span className="assistant-launcher-count" aria-label={`${pending} pending approvals`}>{pending}</span>}
        </Button>
      ) : (
        <section className="assistant-panel" aria-labelledby={titleId} onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close();
          }
        }}>
          <header className="assistant-header">
            <span className="assistant-icon"><Sparkles size={19} aria-hidden="true" /></span>
            <div>
              <h2 id={titleId}>Board assistant</h2>
              <p>Workstream · OpenAI</p>
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label="Close assistant" onClick={close}>
              <X size={19} />
            </Button>
          </header>

          <div className="assistant-transcript" ref={transcript} role="log" aria-label="Chat messages" tabIndex={0}>
            {!messages.length && (
              <div className="assistant-empty">
                <span className="assistant-icon"><Sparkles size={22} aria-hidden="true" /></span>
                <h3>What would you like to know?</h3>
                <p>Ask about tasks or request a change. Each change needs your approval.</p>
                <div className="assistant-suggestions">
                  {suggestedQuestions.map((question) => (
                    <Button key={question} type="button" variant="outline" size="sm" onClick={() => void send(question)}>
                      {question}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((message) => (
              <div className={`assistant-message message-${message.role}`} key={message.id}>
                {message.role === "assistant" && <span className="assistant-message-icon"><Sparkles size={14} aria-hidden="true" /></span>}
                <div className="assistant-message-content">
                  <p><span className="sr-only">{message.role === "assistant" ? "Assistant: " : "You: "}</span>{message.content}</p>
                  {message.proposals?.map((item) => (
                    <ProposalCard key={item.proposal.id} item={item} busy={busy} onDecide={(id, decision) => void decide(id, decision)} />
                  ))}
                </div>
              </div>
            ))}
            {sending && <p className="assistant-pending" role="status">Working on your request…</p>}
            {error && (
              <div className="assistant-retry">
                <p className="assistant-error" role="alert"><CircleAlert size={16} /> {error}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void send("", true)}>
                  <RotateCcw size={14} /> Try again
                </Button>
              </div>
            )}
          </div>
          <form className="assistant-composer" onSubmit={submit}>
            <label className="sr-only" htmlFor={composerId}>Message the board assistant</label>
            <div className="assistant-composer-row">
              <Textarea id={composerId} ref={input} value={draft} maxLength={assistantLimits.message} rows={2}
                placeholder="Ask about the board…" onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send(draft);
                  }
                }} />
              <Button type="submit" className="assistant-send" aria-label="Send message" disabled={sending || !draft.trim()}>
                <ArrowUp size={20} />
              </Button>
            </div>
            <p>Enter to send · Shift+Enter for a new line</p>
          </form>
        </section>
      )}
    </div>
  );
}

function modelHistory(messages: TranscriptMessage[]): ChatMessage[] {
  return messages.slice(-assistantLimits.history).map(({ content, role, proposals }) => {
    const decisions = proposals?.map(({ proposal, state }) => {
      const task = proposal.taskId === undefined ? proposal.title : taskCode(proposal.taskId);
      return `${proposal.kind} for ${task}: ${state}`;
    }).join("; ");
    const text = decisions ? `${content}\nProposal status: ${decisions}` : content;
    return { role, content: text.slice(0, assistantLimits.message) };
  });
}
