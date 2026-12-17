import { AlertCircle, CheckCircle2, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Shell, type View } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { AssistantChat } from "@/features/assistant/assistant-chat";
import { ColumnDialog, ConfirmDialog } from "@/features/board/board-dialogs";
import { BoardMetrics } from "@/features/board/board-header";
import { BoardView } from "@/features/board/board-view";
import { todayKey } from "@/features/board/board-model";
import { ArchiveView, Overview } from "@/features/board/secondary-views";
import { TaskDialog } from "@/features/board/task-dialog";
import { useBoard } from "@/features/board/use-board";

type Editor =
  | { type: "task"; id?: number; columnId: number }
  | { type: "column"; id?: number }
  | { type: "delete-column"; id: number }
  | { type: "delete-task"; id: number };

const headings: Record<View, { title: string; description: string }> = {
  board: { title: "Product roadmap", description: "Plan, prioritize, and track work across the product team." },
  overview: { title: "Overview", description: "Track completion and see how work is distributed across the board." },
  archive: { title: "Archive", description: "Find and restore tasks removed from the board." },
};

function currentView(): View {
  const hash = window.location.hash;
  if (hash === "#overview") return "overview";
  if (hash === "#archive") return "archive";
  return "board";
}

export function App() {
  const [view, setView] = useState(currentView);
  const [editor, setEditor] = useState<Editor>();
  const { board, busy, loadError, notice, loadBoard, runChange, dismissNotice } = useBoard();
  const today = todayKey();
  const defaultColumn = board?.columns.find(({ kind }) => kind === "queued") ?? board?.columns[0];
  const assignees = Array.from(new Set(board?.tasks.map(({ assignee }) => assignee).filter(Boolean))).sort();
  const editingTask = board?.tasks.find(({ id }) => id === editor?.id);
  const editingColumn = board?.columns.find(({ id }) => id === editor?.id);
  const onClose = () => setEditor(undefined);

  useEffect(() => {
    function navigate() {
      setView(currentView());
      setEditor(undefined);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  useEffect(() => {
    document.title = `${headings[view].title} | Workstream`;
  }, [view]);

  function change(action: () => Promise<unknown>, success?: string) {
    void runChange(action, success).catch(() => {});
  }

  return (
    <Shell view={view}>
      <div className="page-heading">
        <div>
          <h1>{headings[view].title}</h1>
          <p>{headings[view].description}</p>
        </div>
        {view === "board" && defaultColumn && (
          <Button className="new-task" onClick={() => setEditor({ type: "task", columnId: defaultColumn.id })}>
            <Plus size={19} /> New task
          </Button>
        )}
      </div>

      {loadError && (
        <div className="load-error" role="alert">
          <AlertCircle size={19} />
          <span>{loadError}</span>
          <Button variant="outline" size="sm" onClick={() => void loadBoard()}>Retry</Button>
        </div>
      )}
      {!board && !loadError && <div className="loading" role="status">Loading workspace…</div>}

      {board && view === "board" && (
        <>
          <BoardMetrics board={board} today={today} />
          <BoardView board={board} today={today} busy={busy} assignees={assignees} taskActions={{
            openTask: (id) => {
              const task = board.tasks.find((item) => item.id === id);
              if (task) setEditor({ type: "task", id, columnId: task.columnId });
            },
            moveTask: (id, input) => change(() => api.moveTask(id, input)),
            archiveTask: (id) => change(() => api.archiveTask(id, true), "Task archived."),
          }} columnActions={{
            addTask: (columnId) => setEditor({ type: "task", columnId }),
            addColumn: () => setEditor({ type: "column" }),
            renameColumn: ({ id }) => setEditor({ type: "column", id }),
            shiftColumn: (id, direction) => change(() => api.shiftColumn(id, direction)),
            deleteColumn: ({ id }) => setEditor({ type: "delete-column", id }),
          }} />
        </>
      )}
      {board && view === "overview" && <Overview board={board} today={today} />}
      {board && view === "archive" && (
        <ArchiveView board={board} busy={busy}
          onRestore={(id) => change(() => api.archiveTask(id, false), "Task restored.")}
          onDelete={({ id }) => setEditor({ type: "delete-task", id })} />
      )}

      {board && editor?.type === "task" && (
        <TaskDialog key={editor.id ?? `new-${editor.columnId}`} task={editingTask} columnId={editor.columnId}
          columns={board.columns} assignees={assignees} busy={busy} onClose={onClose} runChange={runChange} />
      )}
      {editor?.type === "column" && (
        <ColumnDialog key={editor.id ?? "new"} column={editingColumn} busy={busy} onClose={onClose} runChange={runChange} />
      )}
      {editor?.type === "delete-column" && editingColumn && (
        <ConfirmDialog title="Delete column?" description={`“${editingColumn.name}” will be removed from the board.`}
          label="Delete column" busy={busy} onClose={onClose}
          onConfirm={() => runChange(() => api.deleteColumn(editor.id), "Column deleted.")} />
      )}
      {editor?.type === "delete-task" && editingTask && (
        <ConfirmDialog title="Permanently delete task?"
          description={`“${editingTask.title}” and its checklist and comments will be permanently deleted.`}
          label="Delete task" busy={busy} onClose={onClose}
          onConfirm={() => runChange(() => api.deleteTask(editor.id), "Task deleted.")} />
      )}

      <AssistantChat hidden={!board || Boolean(editor)} busy={busy}
        applyProposal={(id) => runChange(() => api.decideProposal(id, "apply"))} />

      {notice && (
        <div className={`toast${notice.error ? " toast-error" : ""}`} role={notice.error ? "alert" : "status"}>
          {notice.error ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}
          <span>{notice.message}</span>
          <Button size="icon" variant="ghost" aria-label="Dismiss notification" onClick={dismissNotice}><X size={17} /></Button>
        </div>
      )}
    </Shell>
  );
}
