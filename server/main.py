from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
DB_PATH = DATA_DIR / "dashboard.db"
DIST_DIR = ROOT_DIR / "dist"

ADMIN_USERNAME = os.environ.get("DASHBOARD_ADMIN_USERNAME", "admin").strip() or "admin"
ADMIN_PASSWORD = os.environ.get("DASHBOARD_ADMIN_PASSWORD", "admin123")
CLIENT_PASSWORD = os.environ.get("DASHBOARD_CLIENT_PASSWORD", "1234")
PASSWORD_ITERATIONS = 120_000
FLAG_STATUSES = ("pending_delivery", "completed")

TASK_SELECT = """
    SELECT
        t.id,
        t.project_id,
        COALESCE(p.name, '') AS project_name,
        COALESCE(NULLIF(t.project_number, ''), p.project_number, '') AS project_number,
        t.task_number,
        t.title,
        t.status,
        t.assignee,
        t.active_blockers,
        t.start_date,
        t.end_date,
        t.otd,
        t.oqd
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
"""

PROJECT_SELECT = """
    SELECT
        p.id,
        p.name,
        p.project_number,
        COUNT(t.id) AS task_count,
        COALESCE(SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END), 0) AS done_count,
        CASE
            WHEN COUNT(t.id) = 0 THEN 0
            ELSE CAST(ROUND(100.0 * SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END)
                / COUNT(t.id)) AS INTEGER)
        END AS progress
    FROM projects p
    LEFT JOIN tasks t ON t.project_id = p.id
"""


@contextmanager
def db_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
    finally:
        connection.close()


def validate_completion_flags(status: str, otd: bool, oqd: bool) -> None:
    if status not in FLAG_STATUSES and (otd or oqd):
        raise HTTPException(
            status_code=400,
            detail=(
                "OTD and OQD can be assigned only when the task status is "
                "Pending Delivery or Completed."
            ),
        )


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt),
        PASSWORD_ITERATIONS,
    ).hex()
    return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${salt}${digest}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, iterations, salt, expected = encoded.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        digest = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            bytes.fromhex(salt),
            int(iterations),
        ).hex()
    except (TypeError, ValueError):
        return False
    return hmac.compare_digest(digest, expected)


def user_to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "username": row["username"],
        "displayName": row["display_name"],
        "role": row["role"],
    }


def client_username(display_name: str) -> str:
    words = re.sub(r"[^A-Za-z0-9 ]+", " ", display_name).split()
    return words[0].lower() if words else "client"


def unique_username(connection: sqlite3.Connection, base: str) -> str:
    candidate = base
    suffix = 2
    while connection.execute(
        "SELECT 1 FROM users WHERE username = ? COLLATE NOCASE", (candidate,)
    ).fetchone():
        candidate = f"{base}{suffix}"
        suffix += 1
    return candidate


def assignee_matches(assignee: str, display_name: str) -> bool:
    if not assignee or not display_name:
        return False
    aliases = {display_name.strip().lower()}
    first_name = display_name.strip().split()[0].lower()
    if first_name:
        aliases.add(first_name)
    haystack = assignee.lower()
    return any(
        re.search(rf"(?<![a-z]){re.escape(alias)}(?![a-z])", haystack)
        for alias in aliases
    )


def ensure_users(connection: sqlite3.Connection) -> None:
    admin = connection.execute(
        "SELECT id FROM users WHERE username = ? COLLATE NOCASE",
        (ADMIN_USERNAME,),
    ).fetchone()
    if admin is None:
        connection.execute(
            "INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, 'admin', ?)",
            (ADMIN_USERNAME, "Administrator", hash_password(ADMIN_PASSWORD)),
        )

    employees = [
        row["employee"]
        for row in connection.execute(
            "SELECT DISTINCT employee FROM billing ORDER BY employee"
        ).fetchall()
    ]
    for employee in employees:
        existing = connection.execute(
            "SELECT id FROM users WHERE role = 'client' AND display_name = ? COLLATE NOCASE",
            (employee,),
        ).fetchone()
        if existing:
            continue
        username = unique_username(connection, client_username(employee))
        connection.execute(
            "INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, 'client', ?)",
            (username, employee, hash_password(CLIENT_PASSWORD)),
        )
    connection.commit()


def bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="Please sign in to continue.")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Please sign in to continue.")
    return token.strip()


def current_user(authorization: str | None = Header(default=None)) -> dict:
    token = bearer_token(authorization)
    with db_connection() as connection:
        row = connection.execute(
            """
            SELECT u.id, u.username, u.display_name, u.role
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=401, detail="Your session has expired. Please sign in again.")
    return user_to_dict(row)


def require_admin(user: dict = Depends(current_user)) -> dict:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Administrator access is required.")
    return user


# Billing periods are stored as "Mon YYYY" labels and sorted chronologically.
def period_sort_key(period: str) -> tuple[int, int]:
    text = (period or "").strip()
    for pattern in ("%b %Y", "%B %Y", "%Y-%m"):
        try:
            parsed = datetime.strptime(text, pattern)
            return parsed.year, parsed.month
        except ValueError:
            continue
    return 0, 0


def next_project_number(connection: sqlite3.Connection) -> str:
    row = connection.execute(
        """
        SELECT MAX(CAST(project_number AS INTEGER)) AS highest
        FROM projects
        WHERE project_number GLOB '[0-9]*'
        """
    ).fetchone()
    highest = row["highest"] if row and row["highest"] is not None else 0
    return f"{int(highest) + 1:03d}"


def init_db() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with db_connection() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS projects (
                id             INTEGER PRIMARY KEY AUTOINCREMENT,
                name           TEXT NOT NULL UNIQUE,
                status         TEXT NOT NULL DEFAULT 'Active'
                               CHECK (status IN ('Active', 'At Risk', 'On Hold', 'Complete')),
                project_number TEXT NOT NULL DEFAULT '',
                created_at     TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id      INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                title           TEXT NOT NULL,
                status          TEXT NOT NULL DEFAULT 'todo'
                                CHECK (status IN ('todo', 'in_progress', 'pending_delivery', 'completed')),
                assignee        TEXT NOT NULL DEFAULT '',
                project_number  TEXT NOT NULL DEFAULT '',
                task_number     TEXT NOT NULL DEFAULT '',
                active_blockers TEXT NOT NULL DEFAULT '',
                start_date      TEXT NOT NULL DEFAULT '',
                end_date        TEXT NOT NULL DEFAULT '',
                otd             INTEGER NOT NULL DEFAULT 0 CHECK (otd IN (0, 1)),
                oqd             INTEGER NOT NULL DEFAULT 0 CHECK (oqd IN (0, 1)),
                created_at      TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS billing (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                employee  TEXT NOT NULL,
                project   TEXT NOT NULL,
                units     INTEGER NOT NULL CHECK (units >= 0),
                period    TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS users (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
                display_name  TEXT NOT NULL,
                role          TEXT NOT NULL DEFAULT 'client'
                              CHECK (role IN ('admin', 'client')),
                password_hash TEXT NOT NULL,
                created_at    TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token      TEXT PRIMARY KEY,
                user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
            CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
            CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
            """
        )
        ensure_users(connection)


init_db()

app = FastAPI(title="Dashboard API", version="2.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginPayload(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=200)


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    status: Literal["todo", "in_progress", "pending_delivery", "completed"] = "todo"
    assignee: str = Field(default="", max_length=80)
    activeBlockers: str = Field(default="", max_length=500)
    startDate: str = Field(default="", max_length=10)
    endDate: str = Field(default="", max_length=10)
    OTD: bool = False
    OQD: bool = False
    projectId: int | None = None
    projectNumber: str = Field(default="", max_length=40)
    taskNumber: str = Field(min_length=1, max_length=40)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    status: Literal["todo", "in_progress", "pending_delivery", "completed"] | None = None
    assignee: str | None = Field(default=None, max_length=80)
    activeBlockers: str | None = Field(default=None, max_length=500)
    startDate: str | None = Field(default=None, max_length=10)
    endDate: str | None = Field(default=None, max_length=10)
    OTD: bool | None = None
    OQD: bool | None = None
    projectId: int | None = None


class BillingCreate(BaseModel):
    project: str = Field(min_length=1, max_length=160)
    units: int = Field(ge=0, le=100000)
    period: str = Field(min_length=1, max_length=40)
    employee: str | None = Field(default=None, max_length=80)


def task_to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "projectId": row["project_id"],
        "projectName": row["project_name"].strip(),
        "title": row["title"],
        "status": row["status"],
        "assignee": row["assignee"],
        "projectNumber": row["project_number"],
        "taskNumber": row["task_number"],
        "activeBlockers": row["active_blockers"],
        "startDate": row["start_date"],
        "endDate": row["end_date"],
        "OTD": bool(row["otd"]),
        "OQD": bool(row["oqd"]),
    }


def project_to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "projectNumber": row["project_number"] or "",
        "taskCount": row["task_count"],
        "doneCount": row["done_count"],
        "progress": row["progress"],
    }


def get_task(connection: sqlite3.Connection, task_id: int) -> dict | None:
    row = connection.execute(f"{TASK_SELECT} WHERE t.id = ?", (task_id,)).fetchone()
    return task_to_dict(row) if row else None


def get_project(connection: sqlite3.Connection, project_id: int) -> dict | None:
    row = connection.execute(
        f"{PROJECT_SELECT} WHERE p.id = ? GROUP BY p.id", (project_id,)
    ).fetchone()
    return project_to_dict(row) if row else None


def project_exists(connection: sqlite3.Connection, project_id: int) -> bool:
    return (
        connection.execute("SELECT 1 FROM projects WHERE id = ?", (project_id,)).fetchone()
        is not None
    )


@app.post("/api/auth/login")
def login(payload: LoginPayload):
    with db_connection() as connection:
        row = connection.execute(
            "SELECT id, username, display_name, role, password_hash FROM users "
            "WHERE username = ? COLLATE NOCASE",
            (payload.username.strip(),),
        ).fetchone()
        if row is None or not verify_password(payload.password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid username or password.")

        token = secrets.token_urlsafe(32)
        connection.execute(
            "INSERT INTO sessions (token, user_id) VALUES (?, ?)",
            (token, row["id"]),
        )
        connection.commit()
        return {"token": token, "user": user_to_dict(row)}


@app.get("/api/auth/me")
def auth_me(user: dict = Depends(current_user)):
    return user


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    token = bearer_token(authorization)
    with db_connection() as connection:
        connection.execute("DELETE FROM sessions WHERE token = ?", (token,))
        connection.commit()
    return {"ok": True}


@app.get("/api/tasks")
def list_tasks(user: dict = Depends(current_user)):
    with db_connection() as connection:
        rows = connection.execute(f"{TASK_SELECT} ORDER BY t.id").fetchall()
        if user["role"] == "client":
            rows = [
                row for row in rows if assignee_matches(row["assignee"], user["displayName"])
            ]
        return [task_to_dict(row) for row in rows]


@app.post("/api/tasks", status_code=201)
def create_task(payload: TaskCreate, admin: dict = Depends(require_admin)):
    validate_completion_flags(payload.status, payload.OTD, payload.OQD)

    with db_connection() as connection:
        if payload.projectId is None or not project_exists(connection, payload.projectId):
            raise HTTPException(status_code=400, detail="A valid project is required")

        cursor = connection.execute(
            """
            INSERT INTO tasks
                (project_id, title, status, assignee,
                 project_number, task_number,
                 active_blockers, start_date, end_date, otd, oqd)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.projectId,
                payload.title.strip(),
                payload.status,
                payload.assignee.strip(),
                payload.projectNumber.strip(),
                payload.taskNumber.strip(),
                payload.activeBlockers.strip(),
                payload.startDate.strip(),
                payload.endDate.strip(),
                int(payload.OTD),
                int(payload.OQD),
            ),
        )
        connection.commit()
        return get_task(connection, cursor.lastrowid)


@app.patch("/api/tasks/{task_id}")
def update_task(
    task_id: int,
    payload: TaskUpdate,
    user: dict = Depends(current_user),
):
    with db_connection() as connection:
        existing = connection.execute(
            "SELECT status, assignee FROM tasks WHERE id = ?",
            (task_id,),
        ).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail="Task not found")
        if user["role"] == "client" and not assignee_matches(
            existing["assignee"], user["displayName"]
        ):
            raise HTTPException(status_code=404, detail="Task not found")

        changes = payload.model_dump(exclude_unset=True)
        if user["role"] == "client" and ("projectId" in changes or "assignee" in changes):
            raise HTTPException(
                status_code=403,
                detail="Clients can edit their task details but cannot reassign tasks.",
            )

        final_status = changes.get("status", existing["status"])

        if "OTD" in changes or "OQD" in changes:
            validate_completion_flags(
                final_status,
                bool(changes.get("OTD", False)),
                bool(changes.get("OQD", False)),
            )

        if "projectId" in changes:
            if changes["projectId"] is None or not project_exists(connection, changes["projectId"]):
                raise HTTPException(status_code=400, detail="A valid project is required")
            changes["project_id"] = changes.pop("projectId")

        if final_status not in FLAG_STATUSES:
            changes["OTD"] = False
            changes["OQD"] = False

        column_names = {
            "title": "title",
            "status": "status",
            "assignee": "assignee",
            "activeBlockers": "active_blockers",
            "startDate": "start_date",
            "endDate": "end_date",
            "OTD": "otd",
            "OQD": "oqd",
            "project_id": "project_id",
        }
        assignments = []
        values = []
        for field, column in column_names.items():
            if field in changes:
                value = changes[field]
                assignments.append(f"{column} = ?")
                values.append(
                    value.strip()
                    if isinstance(value, str)
                    else int(value)
                    if isinstance(value, bool)
                    else value
                )

        if assignments:
            assignments.append("updated_at = datetime('now')")
            values.append(task_id)
            connection.execute(
                f"UPDATE tasks SET {', '.join(assignments)} WHERE id = ?",
                values,
            )
            connection.commit()

        return get_task(connection, task_id)


@app.delete("/api/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, admin: dict = Depends(require_admin)):
    with db_connection() as connection:
        cursor = connection.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
        connection.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Task not found")


@app.get("/api/projects")
def list_projects(admin: dict = Depends(require_admin)):
    with db_connection() as connection:
        rows = connection.execute(
            f"{PROJECT_SELECT} GROUP BY p.id ORDER BY p.id"
        ).fetchall()
        return [project_to_dict(row) for row in rows]


@app.post("/api/projects", status_code=201)
def create_project(payload: ProjectCreate, admin: dict = Depends(require_admin)):
    with db_connection() as connection:
        project_number = next_project_number(connection)
        cursor = connection.execute(
            "INSERT INTO projects (name, project_number) VALUES (?, ?)",
            (payload.name.strip(), project_number),
        )
        connection.commit()
        return get_project(connection, cursor.lastrowid)


@app.patch("/api/projects/{project_id}")
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    admin: dict = Depends(require_admin),
):
    with db_connection() as connection:
        if not project_exists(connection, project_id):
            raise HTTPException(status_code=404, detail="Project not found")

        if payload.name is not None and payload.name.strip():
            connection.execute(
                "UPDATE projects SET name = ? WHERE id = ?",
                (payload.name.strip(), project_id),
            )
            connection.commit()

        return get_project(connection, project_id)


@app.delete("/api/projects/{project_id}", status_code=204)
def delete_project(project_id: int, admin: dict = Depends(require_admin)):
    with db_connection() as connection:
        cursor = connection.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        connection.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Project not found")


@app.get("/api/billing")
def list_billing(user: dict = Depends(current_user)):
    with db_connection() as connection:
        if user["role"] == "admin":
            rows = connection.execute(
                "SELECT id, employee, project, units, period FROM billing"
            ).fetchall()
            entries = [dict(row) for row in rows]
            entries.sort(key=lambda row: (row["employee"].lower(), row["id"]))
        else:
            rows = connection.execute(
                """
                SELECT id, employee, project, units, period
                FROM billing
                WHERE employee = ? COLLATE NOCASE
                ORDER BY id
                """,
                (user["displayName"],),
            ).fetchall()
            entries = [dict(row) for row in rows]
        entries.sort(key=lambda row: period_sort_key(row["period"]), reverse=True)
        return entries


@app.get("/api/billing/projects")
def billing_projects(user: dict = Depends(current_user)):
    with db_connection() as connection:
        rows = connection.execute(
            "SELECT id, name FROM projects ORDER BY project_number, name"
        ).fetchall()
        return [{"id": row["id"], "name": row["name"]} for row in rows]


@app.post("/api/billing", status_code=201)
def create_billing(payload: BillingCreate, user: dict = Depends(current_user)):
    employee = user["displayName"] if user["role"] == "client" else (payload.employee or "").strip()
    if not employee:
        raise HTTPException(status_code=400, detail="Employee is required.")

    with db_connection() as connection:
        project = connection.execute(
            "SELECT name FROM projects WHERE name = ? COLLATE NOCASE",
            (payload.project.strip(),),
        ).fetchone()
        if project is None:
            raise HTTPException(status_code=400, detail="Select a valid project.")

        cursor = connection.execute(
            "INSERT INTO billing (employee, project, units, period) VALUES (?, ?, ?, ?)",
            (employee, project["name"], payload.units, payload.period.strip()),
        )
        connection.commit()
        return {
            "id": cursor.lastrowid,
            "employee": employee,
            "project": project["name"],
            "units": payload.units,
            "period": payload.period.strip(),
        }


if DIST_DIR.exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        return FileResponse(DIST_DIR / "index.html")
