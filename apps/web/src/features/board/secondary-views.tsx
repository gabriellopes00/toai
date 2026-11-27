import { Archive, RotateCcw, Trash2 } from "lucide-react";
import type { Board, Task } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import { formatDate, taskCode } from "./board-model";
import { LabelTag } from "./task-card";
import { BoardMetrics } from "./board-header";

export function Overview({ board, today }: { board: Board; today: string }) {
  const tasks = board.tasks.filter((task) => !task.archivedAt);
  const done = tasks.filter((task) => task.completedAt);
  const percent = (value: number, total: number) => total ? Math.round(value / total * 100) : 0;
  const released = [...done].sort((a, b) => b.completedAt!.localeCompare(a.completedAt!));
  const workstreams = Array.from(new Set(tasks.map((task) => task.label))).sort();
  const byColumn = board.columns.map((column) => ({
    ...column, count: tasks.filter((task) => task.columnId === column.id).length,
  }));

  return (
    <>
      <BoardMetrics board={board} today={today} />
      <section className="overview-panel">
        <div className="overview-heading">
          <div><h2>Board progress</h2><p>{done.length} of {tasks.length} tasks completed</p></div>
          <strong>{percent(done.length, tasks.length)}%</strong>
        </div>
        <div className="stacked-progress" aria-hidden="true">
          {byColumn.map((column) => <div className={`column-${column.kind}`} key={column.id} style={{ flex: column.count }} />)}
        </div>
        <ul className="progress-legend">
          {byColumn.map((column) => (
            <li className={`column-${column.kind}`} key={column.id}>
              <span className="legend-dot" aria-hidden="true" /> {column.name} <strong>{column.count}</strong>
            </li>
          ))}
        </ul>
      </section>
      <div className="overview-grid">
        <section className="overview-panel">
          <h2>Progress by label</h2>
          {!workstreams.length && <p className="section-empty">Add tasks to see label progress.</p>}
          <ul className="label-progress">
            {workstreams.map((label) => {
              const group = tasks.filter((task) => task.label === label);
              const completed = group.filter((task) => task.completedAt).length;
              return (
                <li key={label ?? "unlabeled"}>
                  <div>{label ? <LabelTag label={label} /> : <span>Unlabeled</span>} <span>{completed} of {group.length} done</span></div>
                  <progress className="detail-progress" value={completed} max={group.length} aria-label={`${label ?? "Unlabeled"} tasks completed`} />
                </li>
              );
            })}
          </ul>
        </section>
        <section className="overview-panel">
          <h2>Recent completions</h2>
          {!released.length && <p className="section-empty">Completed tasks will appear here.</p>}
          <ul className="completion-list">
            {released.slice(0, 6).map((task) => (
              <li key={task.id}>
                <span><span className="task-code">{taskCode(task.id)}</span>{task.title}</span>
                <time dateTime={task.completedAt!}>{formatDate(task.completedAt!)}</time>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

export function ArchiveView({ board, busy, onRestore, onDelete }: {
  board: Board;
  busy: boolean;
  onRestore: (id: number) => void;
  onDelete: (task: Task) => void;
}) {
  const archived = board.tasks.filter((task) => task.archivedAt).sort((a, b) => b.archivedAt!.localeCompare(a.archivedAt!));
  if (!archived.length) {
    return (
      <section className="empty-state">
        <Archive size={26} aria-hidden="true" />
        <h2>Archive is empty</h2>
        <p>Archived tasks appear here and can be restored to their original column.</p>
        <Button asChild variant="outline"><a href="#board">Back to board</a></Button>
      </section>
    );
  }

  return (
    <div className="archive-table-scroll">
      <table className="archive-table">
        <caption className="sr-only">Archived tasks</caption>
        <thead><tr><th>Task</th><th>Column</th><th>Archived</th><th>Actions</th></tr></thead>
        <tbody>
          {archived.map((task) => (
            <tr key={task.id}>
              <td><span className="task-code">{taskCode(task.id)}</span><strong>{task.title}</strong></td>
              <td>{board.columns.find((column) => column.id === task.columnId)?.name}</td>
              <td><time dateTime={task.archivedAt!}>{formatDate(task.archivedAt!)}</time></td>
              <td>
                <div className="archive-row-actions">
                  <Button type="button" size="sm" variant="outline" disabled={busy}
                    aria-label={`Restore ${task.title}`} onClick={() => onRestore(task.id)}><RotateCcw size={15} /> Restore</Button>
                  <Button type="button" size="icon" variant="ghost" disabled={busy}
                    aria-label={`Delete ${task.title}`} onClick={() => onDelete(task)}><Trash2 size={17} /></Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
