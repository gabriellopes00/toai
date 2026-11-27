# Workstream

Workstream is a local kanban board for tracking product work. Create tasks and columns, drag tasks through the workflow, and see completion and overdue counts in the overview.

## Run locally

Use Node.js 22.18 or newer and npm. Node.js provides the SQLite driver.

```sh
npm ci
npm run dev
```

Open [the development board](http://127.0.0.1:5173). Vite forwards API requests to Fastify on port 3001. The first launch creates `data/workstream.sqlite` with five columns and sample tasks.

To build and serve the app on a single port, run these commands and open [the built board](http://127.0.0.1:3001).

```sh
npm run build
npm start
```

## Use the board

- **New task** opens an editor for the title, description, column, label, priority, assignee, and due date. Open any card to edit it, add checklist items or comments, or archive it.
- Drag a card to move or reorder it. Its action menu provides **Move to**, **Move up**, and **Move down** as keyboard-accessible options.
- Use **Search tasks** and **Filters** to find work. Each column's menu lets you rename it, change its position, or delete it once it is empty. **Done** is the completion column.
- **Overview** summarizes the active board. **Archive** lets you restore tasks to their original column or delete them permanently.

## Configuration

Pass settings as environment variables when starting the app.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `data/workstream.sqlite` at the repository root | Use an absolute path to select a different SQLite file. |
| `SEED_DEMO` | `1` | Set to `0` before starting with a new database to create the default columns with no sample tasks. |
| `API_PORT` | `3001` | Fastify port and the development proxy's default target port. |
| `API_HOST` | `127.0.0.1` | Fastify listening address. |
| `API_ORIGIN` | `http://127.0.0.1:${API_PORT}` | Override Vite's API proxy target if you run the API separately. |

For example, this starts an empty board in a separate database.

```sh
DATABASE_PATH="$PWD/data/empty.sqlite" SEED_DEMO=0 npm run dev
```

## Project layout

| Workspace | Responsibility |
| --- | --- |
| `apps/api` | Fastify HTTP adapter, board use cases and domain rules, and a Kysely SQLite adapter with migrations. |
| `apps/web` | React and TypeScript frontend with Vite and local shadcn/ui components styled after Carbon. |
| `packages/contracts` | Shared data contracts and field limits for the API and frontend. |

The API's application layer depends on a board storage interface. The SQLite adapter supplies the transactions that keep task moves, ordering, and related updates consistent.

Run `npm run typecheck` to check the TypeScript workspaces.
