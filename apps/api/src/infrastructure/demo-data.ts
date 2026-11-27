import type { Kysely } from "kysely";
import type { Label, Priority } from "@workstream/contracts";
import type { Database } from "./database.js";

interface DemoTask {
  title: string;
  column: number;
  label: Label;
  priority: Priority;
  assignee: string;
  due?: number;
  description?: string;
  checklist?: [string, boolean][];
}

const demoTasks: DemoTask[] = [
  { title: "Audit onboarding analytics", column: 1, label: "Research", priority: "medium", assignee: "Sam Rivera", due: 8,
    description: "Review signup and activation events to find where new users drop off. Share the three most significant opportunities with the team.",
    checklist: [["Review the activation funnel", false], ["Identify the largest drop-off points", false], ["Share recommendations", false]] },
  { title: "Explore notification preferences", column: 1, label: "Design", priority: "low", assignee: "Maya Chen",
    description: "Explore how people can control which updates they receive and where they receive them." },
  { title: "Map the billing edge cases", column: 1, label: "Product", priority: "medium", assignee: "Jordan Lee", due: 12 },
  { title: "Write empty-state copy", column: 2, label: "Design", priority: "medium", assignee: "Maya Chen", due: 4,
    description: "Draft copy for the first-run experience, empty search results, and cleared filters.",
    checklist: [["Draft first-run message", true], ["Draft search and filter messages", false], ["Review with product", false]] },
  { title: "Add export to the reports API", column: 2, label: "Engineering", priority: "high", assignee: "Alex Morgan", due: 6 },
  { title: "Schedule customer interviews", column: 2, label: "Research", priority: "low", assignee: "Sam Rivera", due: 9 },
  { title: "Build the settings navigation", column: 3, label: "Engineering", priority: "high", assignee: "Alex Morgan", due: 2,
    description: "Implement the new settings structure and make each section reachable from a direct URL.",
    checklist: [["Define settings routes", true], ["Build the navigation", true], ["Check small-screen layout", false], ["Review keyboard navigation", false]] },
  { title: "Refresh the component library", column: 3, label: "Design", priority: "medium", assignee: "Maya Chen", due: 5,
    checklist: [["Update color tokens", true], ["Update form components", false], ["Publish usage examples", false]] },
  { title: "Define activation metrics", column: 3, label: "Product", priority: "medium", assignee: "Jordan Lee", due: 7 },
  { title: "Review accessibility audit", column: 4, label: "Research", priority: "high", assignee: "Sam Rivera", due: -1,
    description: "Confirm the reported accessibility findings, agree on severity, and create follow-up tasks.",
    checklist: [["Review reported findings", true], ["Confirm severity with design", true], ["Create follow-up tasks", false]] },
  { title: "Validate webhook retries", column: 4, label: "Engineering", priority: "medium", assignee: "Alex Morgan", due: 3,
    checklist: [["Check transient errors", true], ["Check permanent failures", true], ["Review logs", false]] },
  { title: "Finalize the release checklist", column: 4, label: "Operations", priority: "low", assignee: "Jordan Lee" },
  { title: "Publish the roadmap brief", column: 5, label: "Product", priority: "medium", assignee: "Jordan Lee", due: -4,
    checklist: [["Align on milestones", true], ["Publish the brief", true]] },
  { title: "Set up the staging environment", column: 5, label: "Engineering", priority: "high", assignee: "Alex Morgan", due: -5,
    checklist: [["Configure the environment", true], ["Verify the deployment", true], ["Share access details", true]] },
  { title: "Consolidate design feedback", column: 5, label: "Design", priority: "low", assignee: "Maya Chen",
    checklist: [["Collect notes", true], ["Summarize recurring themes", true]] },
];

export async function seedDemo(db: Kysely<Database>) {
  const today = new Date();
  const dateAt = (offset: number) => {
    const date = new Date(today);
    date.setDate(date.getDate() + offset);
    return date.toISOString();
  };

  const positions = new Map<number, number>();
  for (const [index, demo] of demoTasks.entries()) {
    const id = 101 + index;
    const position = positions.get(demo.column) ?? 0;
    positions.set(demo.column, position + 1);

    await db.insertInto("task").values({
      id,
      columnId: demo.column,
      title: demo.title,
      description: demo.description ?? "",
      label: demo.label,
      priority: demo.priority,
      assignee: demo.assignee,
      dueDate: demo.due === undefined
        ? null
        : new Date(dateAt(demo.due)).toLocaleDateString("sv-SE"),
      blocked: 0,
      position,
      createdAt: dateAt(-12),
      completedAt: demo.column === 5 ? dateAt(-position - 1) : null,
      archivedAt: null,
    }).execute();

    if (demo.checklist?.length) {
      await db.insertInto("checklistItem").values(demo.checklist.map(([text, done]) => ({
        taskId: id,
        text,
        done: Number(done),
      }))).execute();
    }
  }
}
