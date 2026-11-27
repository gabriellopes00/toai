import { useState, type FormEvent } from "react";
import { limits, type Column } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form-controls";
import { api } from "@/lib/api";
import type { RunChange } from "./use-board";

export function ColumnDialog({ column, busy, onClose, runChange }: {
  column?: Column;
  busy: boolean;
  onClose: () => void;
  runChange: RunChange;
}) {
  const [name, setName] = useState(column?.name ?? "");
  const [error, setError] = useState("");
  const title = column ? "Rename column" : "Add column";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (column) {
        await runChange(() => api.renameColumn(column.id, name), "Column renamed.");
      } else {
        await runChange(() => api.createColumn(name), "Column added.");
      }
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the column.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="small-dialog">
        <div className="dialog-heading">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">Enter the name displayed above the tasks in this column.</DialogDescription>
        </div>
        <form onSubmit={submit}>
          <label className="field-label small-dialog-field">Column name
            <Input required maxLength={limits.columnName} placeholder="e.g. Waiting for feedback"
              value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          {error && <div className="dialog-error" role="alert">{error}</div>}
          <div className="dialog-actions">
            <DialogClose asChild><Button variant="outline" type="button" disabled={busy}>Cancel</Button></DialogClose>
            <Button type="submit" disabled={busy || !name.trim()}>{column ? "Save name" : "Add column"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({ title, description, label, busy, onClose, onConfirm }: {
  title: string;
  description: string;
  label: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => Promise<unknown>;
}) {
  const [error, setError] = useState("");

  async function confirm() {
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not complete the change.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="small-dialog">
        <div className="dialog-heading">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </div>
        {error && <div className="dialog-error" role="alert">{error}</div>}
        <div className="dialog-actions">
          <DialogClose asChild><Button variant="outline" type="button" disabled={busy}>Cancel</Button></DialogClose>
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void confirm()}>{label}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
