import { Filter, Plus, Search, X } from "lucide-react";
import { labels, priorities } from "@workstream/contracts";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/form-controls";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { countFilters, emptyFilters, priorityName, type Filters } from "./board-model";

interface BoardToolbarProps {
  query: string;
  setQuery: (value: string) => void;
  filters: Filters;
  setFilters: (filters: Filters) => void;
  assignees: string[];
  onAddColumn: () => void;
}

export function BoardToolbar({ query, setQuery, filters, setFilters, assignees, onAddColumn }: BoardToolbarProps) {
  const count = countFilters(filters);

  return (
    <div className="board-toolbar">
      <h2 id="board-title">Task board</h2>
      <div className="board-actions">
        <div className="task-search">
          <Search size={17} aria-hidden="true" />
          <Input type="search" aria-label="Search tasks" placeholder="Search tasks" value={query} onChange={(event) => setQuery(event.target.value)} />
          {query && (
            <Button variant="ghost" size="icon" aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={16} />
            </Button>
          )}
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={count ? "filter-active" : undefined}>
              <Filter size={16} /> Filters {count > 0 && <span className="filter-count">{count}</span>}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="filter-panel" aria-label="Task filters">
            <div className="filter-heading">
              <h3>Filter tasks</h3>
              <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)} disabled={!count}>Clear</Button>
            </div>
            <label className="field-label">Label
              <Select value={filters.label} onChange={(event) => setFilters({ ...filters, label: event.target.value as Filters["label"] })}>
                <option value="">Any label</option>
                {labels.map((label) => <option key={label}>{label}</option>)}
              </Select>
            </label>
            <label className="field-label">Priority
              <Select value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value as Filters["priority"] })}>
                <option value="">Any priority</option>
                {priorities.map((priority) => <option key={priority} value={priority}>{priorityName[priority]}</option>)}
              </Select>
            </label>
            <label className="field-label">Assignee
              <Select value={filters.assignee} onChange={(event) => setFilters({ ...filters, assignee: event.target.value })}>
                <option value="">Anyone</option>
                {assignees.map((assignee) => <option key={assignee}>{assignee}</option>)}
              </Select>
            </label>
            <label className="check-label">
              <Checkbox checked={filters.overdue} onCheckedChange={(checked) => setFilters({ ...filters, overdue: checked === true })} />
              Overdue only
            </label>
            <label className="check-label">
              <Checkbox checked={filters.blocked} onCheckedChange={(checked) => setFilters({ ...filters, blocked: checked === true })} />
              Blocked only
            </label>
          </PopoverContent>
        </Popover>
        <Button variant="outline" onClick={onAddColumn}><Plus size={17} /> Add column</Button>
      </div>
    </div>
  );
}
