import { Archive, Check, ListChecks, MessageSquare, Plus, Trash2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { labels, limits, priorities, type Column, type Task, type TaskInput } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-controls";
import { api } from "@/lib/api";
import { completionCount, formatDate, priorityName, taskCode } from "./board-model";
import type { RunChange } from "./use-board";

interface TaskDialogProps {
  task?: Task;
  columnId: number;
  columns: Column[];
  assignees: string[];
  busy: boolean;
  onClose: () => void;
  runChange: RunChange;
}

function startTask(columnId: number, task?: Task): TaskInput {
  return {
    columnId,
    title: task?.title ?? "",
    description: task?.description ?? "",
    label: task?.label ?? null,
    priority: task?.priority ?? "medium",
    assignee: task?.assignee ?? "",
    dueDate: task?.dueDate ?? null,
    blocked: task?.blocked ?? false,
  };
}

export function TaskDialog({ task, columnId, columns, assignees, busy, onClose, runChange }: TaskDialogProps) {
  const [values, setValues] = useState(() => startTask(columnId, task));
  const [error, setError] = useState("");
  const formId = useId();
  const assigneesId = useId();

  function field<Key extends keyof TaskInput>(key: Key, value: TaskInput[Key]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function change(action: () => Promise<unknown>, success?: string) {
    setError("");
    try {
      await runChange(action, success);
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the change.");
      return false;
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = task
      ? await change(() => api.updateTask(task.id, values), "Task updated.")
      : await change(() => api.createTask(values), "Task created.");
    if (saved) onClose();
  }

  async function archive() {
    if (!task) return;
    if (await change(() => api.archiveTask(task.id, true), "Task archived.")) onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className={task ? "task-dialog task-dialog-edit" : "task-dialog"}>
        <div className="dialog-heading">
          {task && <span className="task-code">{taskCode(task.id)}</span>}
          <DialogTitle>{task ? "Task details" : "New task"}</DialogTitle>
          <DialogDescription className="sr-only">Set the title, status, and details for this task.</DialogDescription>
        </div>
        {error && <div className="dialog-error" role="alert">{error}</div>}
        <div className="dialog-scroll">
          <form id={formId} className="task-form" onSubmit={submit}>
            <label className="field-label">Task title
              <Input required maxLength={limits.title} value={values.title} placeholder="e.g. Review the launch checklist"
                onChange={(event) => field("title", event.target.value)} />
            </label>
            <div className="form-grid">
              <label className="field-label">Column
                <Select value={values.columnId} onChange={(event) => field("columnId", Number(event.target.value))}>
                  {columns.map((column) => <option key={column.id} value={column.id}>{column.name}</option>)}
                </Select>
              </label>
              <label className="field-label">Label
                <Select value={values.label ?? ""} onChange={(event) => field("label", (event.target.value || null) as TaskInput["label"])}>
                  <option value="">No label</option>
                  {labels.map((label) => <option key={label}>{label}</option>)}
                </Select>
              </label>
              <label className="field-label">Priority
                <Select value={values.priority} onChange={(event) => field("priority", event.target.value as TaskInput["priority"])}>
                  {priorities.map((priority) => <option value={priority} key={priority}>{priorityName[priority]}</option>)}
                </Select>
              </label>
              <label className="field-label">Assignee
                <Input list={assigneesId} maxLength={limits.assignee} placeholder="Unassigned" value={values.assignee}
                  onChange={(event) => field("assignee", event.target.value)} />
                <datalist id={assigneesId}>
                  {assignees.map((assignee) => <option key={assignee} value={assignee} />)}
                </datalist>
              </label>
              <label className="field-label">Due date
                <Input type="date" value={values.dueDate ?? ""} onChange={(event) => field("dueDate", event.target.value || null)} />
              </label>
              <label className="check-label blocked-field">
                <Checkbox checked={values.blocked} onCheckedChange={(checked) => field("blocked", checked === true)} />
                Mark as blocked
              </label>
            </div>
            <label className="field-label">Description
              <Textarea rows={4} maxLength={limits.description} placeholder="Add context for this task"
                value={values.description} onChange={(event) => field("description", event.target.value)} />
            </label>
          </form>
          {task && <TaskDetails task={task} busy={busy} change={change} />}
        </div>
        <div className="dialog-actions">
          {task && (
            <Button variant="ghost" className="archive-in-dialog" type="button" disabled={busy} onClick={() => void archive()}>
              <Archive size={16} /> Archive
            </Button>
          )}
          <DialogClose asChild><Button type="button" variant="outline" disabled={busy}>Cancel</Button></DialogClose>
          <Button form={formId} type="submit" disabled={busy || !values.title.trim()}>
            {task ? <Check size={17} /> : <Plus size={17} />}
            {task ? "Save changes" : "Create task"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TaskDetails({ task, busy, change }: {
  task: Task;
  busy: boolean;
  change: (action: () => Promise<unknown>, success?: string) => Promise<boolean>;
}) {
  const [checklistText, setChecklistText] = useState("");
  const [comment, setComment] = useState("");
  const done = completionCount(task);

  async function submitChecklist(event: FormEvent) {
    event.preventDefault();
    if (await change(() => api.addChecklistItem(task.id, checklistText))) setChecklistText("");
  }

  async function submitComment(event: FormEvent) {
    event.preventDefault();
    if (await change(() => api.addComment(task.id, comment))) setComment("");
  }

  return (
    <div className="task-details">
      <section className="detail-section" aria-label="Checklist">
        <div className="detail-heading">
          <h3><ListChecks size={18} /> Checklist</h3>
          <span>{done}/{task.checklist.length}</span>
        </div>
        {task.checklist.length > 0 && (
          <>
            <progress className="detail-progress" value={done} max={task.checklist.length} aria-label="Checklist progress" />
            <ul className="checklist">
              {task.checklist.map((item) => (
                <li className={item.done ? "checklist-done" : undefined} key={item.id}>
                  <label className="check-label">
                    <Checkbox checked={item.done} disabled={busy} onCheckedChange={(checked) => {
                      void change(() => api.setChecklistItem(task.id, item.id, checked === true));
                    }} />
                    <span>{item.text}</span>
                  </label>
                  <Button size="icon" variant="ghost" aria-label={`Remove checklist item ${item.text}`} disabled={busy}
                    onClick={() => { void change(() => api.deleteChecklistItem(task.id, item.id)); }}><Trash2 size={15} /></Button>
                </li>
              ))}
            </ul>
          </>
        )}
        <form className="inline-form" onSubmit={submitChecklist}>
          <Input aria-label="New checklist item" placeholder="Add a checklist item" required maxLength={limits.checklistText}
            value={checklistText} onChange={(event) => setChecklistText(event.target.value)} />
          <Button variant="outline" type="submit" disabled={busy || !checklistText.trim()}><Plus size={16} /> Add</Button>
        </form>
      </section>
      <section className="detail-section" aria-label="Comments">
        <div className="detail-heading"><h3><MessageSquare size={17} /> Comments</h3><span>{task.comments.length}</span></div>
        {task.comments.length > 0 && (
          <ul className="comments">
            {task.comments.map((item) => (
              <li key={item.id}><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time><p>{item.text}</p></li>
            ))}
          </ul>
        )}
        <form className="comment-form" onSubmit={submitComment}>
          <Textarea aria-label="Write a comment" placeholder="Write a comment" rows={2} required maxLength={limits.comment}
            value={comment} onChange={(event) => setComment(event.target.value)} />
          <Button type="submit" variant="outline" disabled={busy || !comment.trim()}>Post comment</Button>
        </form>
      </section>
    </div>
  );
}
