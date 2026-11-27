import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Check, Ellipsis, Plus } from "lucide-react";
import { useState } from "react";
import type { Board, Column, Task } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BoardToolbar } from "./board-toolbar";
import { CardPreview, TaskCard, type TaskActions } from "./task-card";
import { countFilters, emptyFilters, matchesTask } from "./board-model";

export interface ColumnActions {
  addColumn: () => void;
  renameColumn: (column: Column) => void;
  shiftColumn: (id: number, direction: "left" | "right") => void;
  deleteColumn: (column: Column) => void;
  addTask: (id: number) => void;
}

interface BoardProps {
  board: Board;
  today: string;
  busy: boolean;
  assignees: string[];
  taskActions: TaskActions;
  columnActions: ColumnActions;
}

const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.filter(({ id }) => String(id).startsWith("task-")).slice(0, 1).concat(hits);
};

export function BoardView({ board, today, busy, assignees, taskActions, columnActions }: BoardProps) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [draggedId, setDraggedId] = useState<number>();
  const [overId, setOverId] = useState<string>();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 7 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );
  const tasks = board.tasks.filter((task) => !task.archivedAt);
  const visible = tasks.filter((task) => matchesTask(task, query, filters, today));
  const filtered = Boolean(query.trim() || countFilters(filters));
  const dragged = tasks.find((task) => task.id === draggedId);

  function clearDrag() {
    setDraggedId(undefined);
    setOverId(undefined);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    clearDrag();
    const source = active.data.current;
    const target = over?.data.current;
    if (!source || !target || !over || active.id === over.id) return;

    const movedRect = active.rect.current.translated;
    const side = movedRect && movedRect.top + movedRect.height / 2 > over.rect.top + over.rect.height / 2
      ? "after" : "before";
    taskActions.moveTask(source.taskId, { columnId: target.columnId, anchorTaskId: target.taskId, side });
  }

  return (
    <section aria-labelledby="board-title" className="board-section">
      <BoardToolbar query={query} setQuery={setQuery} filters={filters} setFilters={setFilters}
        assignees={assignees} onAddColumn={columnActions.addColumn} />
      {filtered && (
        <div className="filter-summary">
          <span role="status">{visible.length} of {tasks.length} tasks</span>
          <Button variant="ghost" size="sm" onClick={() => { setFilters(emptyFilters); setQuery(""); }}>Clear search and filters</Button>
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={collisionDetection}
        onDragStart={({ active }) => setDraggedId(active.data.current?.taskId)}
        onDragOver={({ over }) => setOverId(over ? String(over.id) : undefined)}
        onDragCancel={clearDrag} onDragEnd={onDragEnd}>
        <div className="board-scroll">
          <div className="board-grid" style={{ "--column-count": board.columns.length } as React.CSSProperties}>
            {board.columns.map((column, index) => (
              <BoardColumn key={column.id} column={column} columns={board.columns} busy={busy} today={today}
                isFirst={index === 0} isLast={index === board.columns.length - 1}
                tasks={visible.filter((task) => task.columnId === column.id)}
                allTasks={tasks.filter((task) => task.columnId === column.id)}
                containsArchived={board.tasks.some((task) => task.columnId === column.id && task.archivedAt)}
                filtered={filtered} overId={overId} taskActions={taskActions} actions={columnActions} />
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>{dragged && <CardPreview task={dragged} today={today} />}</DragOverlay>
      </DndContext>
    </section>
  );
}

interface BoardColumnProps {
  column: Column;
  columns: Column[];
  tasks: Task[];
  allTasks: Task[];
  containsArchived: boolean;
  filtered: boolean;
  busy: boolean;
  today: string;
  isFirst: boolean;
  isLast: boolean;
  overId?: string;
  taskActions: TaskActions;
  actions: ColumnActions;
}

function BoardColumn({
  column, columns, tasks, allTasks, containsArchived, filtered, busy, today, isFirst, isLast,
  overId, taskActions, actions,
}: BoardColumnProps) {
  const id = `column-${column.id}`;
  const { setNodeRef, isOver } = useDroppable({ id, data: { columnId: column.id }, disabled: busy });

  return (
    <section className={`board-column column-${column.kind}${isOver ? " board-column-over" : ""}`}
      ref={setNodeRef} aria-labelledby={`${id}-title`}>
      <header className="column-header">
        <span className="column-marker" aria-hidden="true">{column.kind === "done" && <Check size={10} strokeWidth={3} />}</span>
        <h3 id={`${id}-title`}>{column.name}</h3>
        <span className="column-count" title={filtered ? `${tasks.length} of ${allTasks.length} tasks` : undefined}>{tasks.length}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="column-menu" aria-label={`${column.name} column options`}><Ellipsis size={19} /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => actions.renameColumn(column)}>Rename column</DropdownMenuItem>
            <DropdownMenuItem disabled={busy || isFirst} onSelect={() => actions.shiftColumn(column.id, "left")}>Move left</DropdownMenuItem>
            <DropdownMenuItem disabled={busy || isLast} onSelect={() => actions.shiftColumn(column.id, "right")}>Move right</DropdownMenuItem>
            {column.kind !== "done" && (
              <>
                <DropdownMenuSeparator className="ui-menu-separator" />
                <DropdownMenuItem disabled={busy || Boolean(allTasks.length || containsArchived)}
                  className="text-danger" onSelect={() => actions.deleteColumn(column)}>Delete empty column</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <div className="column-body">
        <SortableContext items={tasks.map(({ id: taskId }) => `task-${taskId}`)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => {
            const index = allTasks.indexOf(task);
            return <TaskCard key={task.id} task={task} columns={columns} busy={busy} today={today}
              previous={allTasks[index - 1]} next={allTasks[index + 1]} over={overId === `task-${task.id}`}
              actions={taskActions} />;
          })}
        </SortableContext>
        {!tasks.length && <div className="empty-column">{filtered ? "No matching tasks" : "No tasks yet"}</div>}
        <Button type="button" variant="ghost" className="column-add" onClick={() => actions.addTask(column.id)}>
          <Plus size={16} /> Add task
        </Button>
      </div>
    </section>
  );
}
