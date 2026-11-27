import { useSortable } from "@dnd-kit/sortable";
import { AlertCircle, Archive, CalendarDays, ChevronDown, ChevronRight, ChevronUp, Ellipsis, ListChecks, Minus } from "lucide-react";
import type { Column, Label, MoveTaskInput, Priority, Task } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { completionCount, formatDate, initials, isOverdue, priorityName, taskCode } from "./board-model";

export interface TaskActions {
  openTask: (id: number) => void;
  moveTask: (id: number, input: MoveTaskInput) => void;
  archiveTask: (id: number) => void;
}

export function LabelTag({ label }: { label: Label }) {
  return <span className={`label-tag label-${label.toLowerCase()}`}>{label}</span>;
}

export function TaskAvatar({ name }: { name: string }) {
  const tone = Array.from(name).reduce((sum, char) => sum + char.codePointAt(0)!, 0) % 5;
  return <span className={`avatar avatar-${tone}`} title={name} aria-label={name} role="img">{initials(name)}</span>;
}

function PriorityTag({ priority }: { priority: Priority }) {
  const Icon = { high: ChevronUp, medium: Minus, low: ChevronDown }[priority];
  return (
    <span className={`priority priority-${priority}`} title={`${priorityName[priority]} priority`}>
      <Icon size={14} aria-hidden="true" /> {priorityName[priority]}
    </span>
  );
}

function CardFooter({ task, today }: { task: Task; today: string }) {
  return (
    <div className="task-footer">
      <div className="task-meta">
        {task.dueDate && (
          <span className={isOverdue(task, today) ? "overdue" : undefined} title={isOverdue(task, today) ? "Overdue" : "Due date"}>
            <CalendarDays size={14} aria-hidden="true" /> {formatDate(task.dueDate)}
          </span>
        )}
        {task.checklist.length > 0 && (
          <span title={`${completionCount(task)} of ${task.checklist.length} checklist items complete`}>
            <ListChecks size={14} aria-hidden="true" /> {completionCount(task)}/{task.checklist.length}
          </span>
        )}
      </div>
      {task.assignee && <TaskAvatar name={task.assignee} />}
    </div>
  );
}

export function CardPreview({ task, today }: { task: Task; today: string }) {
  return (
    <div className="task-card task-card-preview" aria-hidden="true">
      <div className="task-top"><span className="task-code">{taskCode(task.id)}</span></div>
      <div className="task-tags">{task.label && <LabelTag label={task.label} />}<PriorityTag priority={task.priority} /></div>
      <div className="task-title">{task.title}</div>
      <CardFooter task={task} today={today} />
    </div>
  );
}

interface CardProps {
  task: Task;
  today: string;
  columns: Column[];
  previous?: Task;
  next?: Task;
  busy: boolean;
  over: boolean;
  actions: TaskActions;
}

export function TaskCard({ task, today, columns, previous, next, busy, over, actions }: CardProps) {
  const sortable = useSortable({
    id: `task-${task.id}`,
    data: { taskId: task.id, columnId: task.columnId },
    disabled: busy,
  });

  return (
    <article
      className={`task-card${sortable.isDragging ? " task-card-dragging" : ""}${over ? " task-card-over" : ""}`}
      ref={sortable.setNodeRef}
      {...sortable.listeners}
    >
      <div className="task-top">
        <span className="task-code">{taskCode(task.id)}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="task-menu-button" aria-label={`Actions for ${task.title}`}
              onPointerDown={(event) => event.stopPropagation()} onTouchStart={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}>
              <Ellipsis size={18} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => actions.openTask(task.id)}>Open task</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger aria-disabled={busy}>
                Move to <ChevronRight size={15} />
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {columns.filter((column) => column.id !== task.columnId).map((column) => (
                  <DropdownMenuItem disabled={busy} key={column.id} onSelect={() => actions.moveTask(task.id, { columnId: column.id })}>{column.name}</DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem disabled={busy || !previous} onSelect={() => actions.moveTask(task.id, {
              columnId: task.columnId, anchorTaskId: previous?.id, side: "before",
            })}>Move up</DropdownMenuItem>
            <DropdownMenuItem disabled={busy || !next} onSelect={() => actions.moveTask(task.id, {
              columnId: task.columnId, anchorTaskId: next?.id, side: "after",
            })}>Move down</DropdownMenuItem>
            <DropdownMenuSeparator className="ui-menu-separator" />
            <DropdownMenuItem disabled={busy} onSelect={() => actions.archiveTask(task.id)}><Archive size={15} /> Archive task</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="task-tags">
        {task.label && <LabelTag label={task.label} />}
        <PriorityTag priority={task.priority} />
      </div>
      <button className="task-title" type="button" onClick={() => actions.openTask(task.id)}>{task.title}</button>
      {task.blocked && !task.completedAt && <span className="blocked-tag"><AlertCircle size={13} aria-hidden="true" /> Blocked</span>}
      <CardFooter task={task} today={today} />
    </article>
  );
}
