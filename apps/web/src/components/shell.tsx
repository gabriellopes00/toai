import { Archive, ChartNoAxesColumnIncreasing, Columns3, Layers3 } from "lucide-react";
import type { ReactNode } from "react";

export type View = "board" | "overview" | "archive";

const tabs = [
  { id: "board", label: "Board", icon: Columns3 },
  { id: "overview", label: "Overview", icon: ChartNoAxesColumnIncreasing },
  { id: "archive", label: "Archive", icon: Archive },
] as const;

export function Shell({ view, children }: { view: View; children: ReactNode }) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault();
        document.getElementById("main-content")?.focus();
      }}>Skip to content</a>
      <header className="topbar">
        <a className="brand" href="#board">
          <span className="brand-symbol" aria-hidden="true"><Columns3 size={17} strokeWidth={2.2} /></span>
          <span>Workstream</span>
        </a>
        <div className="local-indicator"><Layers3 size={16} aria-hidden="true" /> Local workspace</div>
      </header>
      <aside className="sidebar">
        <nav aria-label="Workspace">
          <div className="sidebar-label">Workspace</div>
          {tabs.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} className="nav-item" aria-current={id === view ? "page" : undefined}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </aside>
      <main className="main-content" id="main-content" tabIndex={-1}>{children}</main>
    </div>
  );
}
