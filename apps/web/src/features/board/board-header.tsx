import { AlertCircle, CheckCircle2, Clock3, Layers3 } from "lucide-react";
import type { Board } from "@workstream/contracts";
import { getStats } from "./board-model";

export function BoardMetrics({ board, today }: { board: Board; today: string }) {
  const stats = getStats(board, today);
  const metrics = [
    { label: "Total tasks", value: stats.total, icon: Layers3, tone: "blue" },
    { label: "In progress", value: stats.active, icon: Clock3, tone: "purple" },
    { label: "Completed", value: stats.done, icon: CheckCircle2, tone: "green" },
    { label: "Overdue", value: stats.overdue, icon: AlertCircle, tone: "red" },
  ];

  return (
    <dl className="metrics">
      {metrics.map(({ label, value, icon: Icon, tone }) => (
        <div className="metric" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          <span className={`metric-icon tone-${tone}`}><Icon size={18} aria-hidden="true" /></span>
        </div>
      ))}
    </dl>
  );
}
