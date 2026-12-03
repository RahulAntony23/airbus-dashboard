# Dashboard

A legacy-styled workspace built with React + Vite on the frontend and a Python FastAPI API that persists data in SQLite. Projects own tasks. Users select a project and enter a Task Number when creating a task; the Project Number comes from the selected project, and both numbers are fixed once the task exists.

## Pages

- **Home** — three top stat boxes (**Total Pending Tasks**, **In Progress**, **Pending Delivery**), a **Task Progress** panel, a **Project Snapshot** panel, and the **Pending Tasks** table. Rows expand in place to show the full task title and blockers; no separate detail panel is shown.
- **Projects** — the **Projects** menu opens **Overview** and **Task Board**. Overview contains the `Add new project` / `Add New Tasks` buttons and the Project Overview table with project totals, pending/completed counts, progress bars, and per-project edit/delete buttons.
- **Task Board** — the three-column drag-and-drop board for active work (`To Do`, `In Progress`, `Pending Delivery`). Cards stay condensed until clicked; dragging changes a task's status. Completed tasks are hidden from the board.
- **Billing** — a work-unit summary by employee, project, and period. Entries submitted from the client portal appear here automatically, and periods are ordered newest first.
- **Training** — topic filter (`AI` / `Frontend` / `Backend`) over a list of YouTube tutorials.

## Accounts and roles

The app starts with a sign-in screen. Administrators see the full workspace described above. Client accounts see a separate two-tab portal:

- **Home** — a Taskboard-style list of tasks whose `Assignee` contains the client's name. Selecting a card opens an editable detail box for the task title, status, dates, blockers, and the OTD/OQD flags where the status allows them. Clients cannot reassign tasks or change their project.
- **Billing** — add work units for a project and month as many times as needed, and review only their own billing history. These entries are immediately visible on the administrator's Billing page.

On first startup the API seeds an administrator and one client account for every distinct employee in the billing table. Client usernames are the first name, lowercased (`Akshitha` → `akshitha`), with a numeric suffix if two employees share a first name.

Default credentials:

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `admin123` |
| Client | first name, lowercased | `1234` |

Set `DASHBOARD_ADMIN_USERNAME`, `DASHBOARD_ADMIN_PASSWORD`, or `DASHBOARD_CLIENT_PASSWORD` before starting the API to override the seeded defaults. Passwords are stored as salted PBKDF2-SHA256 hashes. Sessions are bearer tokens kept in browser storage and are removed on sign out.

## Task fields

- `Project Number` — set automatically from the selected project and immutable afterwards
- `Task Number` — user-entered at creation, immutable afterwards
- `Status` — `todo`, `in_progress`, `pending_delivery`, or `completed`
- `Active Blockers` — free-text blockers
- `Start Date` / `End Date` — ISO dates
- `OTD` / `OQD` — booleans displayed as green **Yes** or red **No**

`OTD` and `OQD` can be assigned when the Task status is `pending_delivery` or `completed`. The task form disables both checkboxes for other statuses, and the API rejects attempts to set them on ineligible tasks. Moving a task to any other status clears both flags.

`Description` and `Priority` are not part of the Task model. The same task fields appear in the Home Pending Tasks table and on Task Board cards.

## Features

- Admin sign-in gate plus a two-tab client portal for assigned tasks and monthly billing units
- Client task filtering by assignee, with inline task detail editing and role-scoped API access
- Client-submitted billing rows visible immediately in the admin Billing table
- Create projects and tasks from the Projects page; expand a task card on the Task Board to edit the full task
- Expandable pending-task rows and condensed task cards; the full task text appears only after a click
- Change task status by dragging a card on the Task Board
- Delete tasks from the task editor
- Edit or delete projects directly from the Project Overview table
- Collapsible Task Board columns and expandable project snapshots
- User-entered Task Numbers and project-assigned Project Numbers shown on Home, Task Board cards, and the Projects overview
- Project Overview table with project totals, pending/completed counts, progress bars, and row actions
- Billing work-unit table populated with sample rows from the tracker workbook
- Admin billing page groups entries by employee with a **Total Units** column, a per-month breakdown, and a project dropdown for employees who billed across multiple projects
- All application data stored in `data/dashboard.db`; tutorial links are a static frontend library
- Legacy enterprise UI: dense tables, blue gradient navigation, beveled buttons, small border radii

## Requirements

- Node.js 22.5+
- Python 3.12+
- The included `.venv` with packages from `requirements.txt`

If the virtual environment needs to be recreated:

```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Run locally

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173
- FastAPI: http://localhost:8001
- API docs: http://localhost:8001/docs

`npm run dev` starts the FastAPI server and Vite together. Vite proxies `/api` requests to FastAPI on port 8001.

## Production-style run

```bash
npm run build
npm start
```

Then open http://localhost:8001. FastAPI serves the built React app and the API from the same port.

## API

All `/api` endpoints except `POST /api/auth/login` require an `Authorization: Bearer <token>` header. Administrator-only routes create/delete projects and create/delete tasks. Clients can update only their own assigned tasks and can add billing rows only for themselves.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Sign in and receive a session token |
| `GET` | `/api/auth/me` | Return the current session's user |
| `POST` | `/api/auth/logout` | Delete the current session token |
| `GET` | `/api/tasks` | List tasks (clients receive only their assigned tasks) |
| `GET` | `/api/tasks/:id` | Get one task |
| `POST` | `/api/tasks` | Create a task under a project (admin) |
| `PATCH` | `/api/tasks/:id` | Update task fields (admins may also change `projectId`) |
| `DELETE` | `/api/tasks/:id` | Delete a task (admin) |
| `GET` | `/api/projects` | List projects with nested tasks and progress (admin) |
| `GET` | `/api/projects/:id` | Get one project with its tasks (admin) |
| `POST` | `/api/projects` | Create a project (admin) |
| `PATCH` | `/api/projects/:id` | Update a project (admin) |
| `DELETE` | `/api/projects/:id` | Delete a project and its tasks (admin) |
| `GET` | `/api/billing` | List billing rows (admin: all, client: own rows) |
| `GET` | `/api/billing/projects` | List project names for the client billing form |
| `POST` | `/api/billing` | Add a work-unit row (clients are always recorded as themselves) |

Example task create body:

```json
{
  "title": "Add task filters",
  "status": "todo",
  "assignee": "Riley",
  "activeBlockers": "Waiting on design approval",
  "startDate": "2026-12-01",
  "endDate": "2026-12-12",
  "OTD": false,
  "OQD": false,
  "projectId": 2,
  "projectNumber": "002",
  "taskNumber": "3"
}
```

Example project create body:

```json
{
  "name": "Website Redesign",
  "projectNumber": "001"
}
```

## Database

The SQLite database is created at `data/dashboard.db` on first run with sample projects, tasks, and billing rows. Sample rows are inserted only when the database file is brand new.

When an existing database is opened, missing columns (`projects.project_number`, `tasks.project_number`, `tasks.task_number`, `active_blockers`, `start_date`, `end_date`, `otd`, `oqd`) are added automatically with safe defaults. Legacy columns (`projects.blockers`, `tasks.description`, `tasks.priority`) are removed on startup. Existing `done` task statuses are migrated to `completed`, and OTD/OQD are cleared unless the task is `pending_delivery` or `completed`.

The `users` and `sessions` tables are created automatically. The administrator account is seeded once, and a client account is added for any billing employee that does not already have one, so rerunning the app or the workbook importer will not duplicate users.

The old SQLite file from the Express version is not used by this backend.

## Workbook import

The tracker workbook can fully repopulate the SQLite database:

```bash
.venv\Scripts\python.exe scripts\import_workbook.py
```

An optional path can be passed as the first argument. The importer uses only the 12 task-tracker tabs, treats each sheet name as a project name, assigns `001`–`012` as project numbers in sheet order, preserves each sheet's `Task No` as the Task Number, and maps workbook statuses to the app's four statuses (`completed`, `pending_delivery`, `in_progress`, `todo`). OTD comes from the `OTD` column and OQD from `OQD(%)`; both are forced off unless the task is `pending_delivery` or `completed`. Existing projects, tasks, and billing rows are cleared before import, then workbook-based sample billing rows are reinserted.

`openpyxl` is required for the importer and is included in `requirements.txt`.
