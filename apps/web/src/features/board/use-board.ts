import { useEffect, useRef, useState } from "react";
import type { Board } from "@workstream/contracts";
import { api } from "@/lib/api";

export type RunChange = <T>(action: () => Promise<T>, success?: string) => Promise<T>;

export function useBoard() {
  const [board, setBoard] = useState<Board>();
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; error: boolean }>();
  const busyRef = useRef(false);

  async function loadBoard() {
    setLoadError("");
    try {
      setBoard(await api.board());
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load the board.");
    }
  }

  useEffect(() => {
    void loadBoard();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), notice.error ? 8500 : 4000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const runChange: RunChange = async (action, success) => {
    if (busyRef.current) throw new Error("Another change is being saved.");
    busyRef.current = true;
    setBusy(true);

    try {
      const result = await action();
      if (success) setNotice({ message: success, error: false });
      await loadBoard();
      return result;
    } catch (error) {
      setNotice({ message: error instanceof Error ? error.message : "The change could not be saved.", error: true });
      throw error;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return { board, busy, loadError, notice, loadBoard, runChange, dismissNotice: () => setNotice(undefined) };
}
