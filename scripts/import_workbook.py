"""Repopulate dashboard.db from the Flight Physics tracker workbook."""

from __future__ import annotations

import argparse
import re
import sys
from collections import Counter
from datetime import date, datetime
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from server import main as app_module

DEFAULT_WORKBOOK = Path(
    r"C:\Users\rahul\OneDrive\Desktop\MouseWithoutBorders\Flight Physics 2026 - Tracker.xlsx"
)

TASK_SHEETS = [
    "Hiflucs",
    "BM Tool",
    "LS Perfo",
    "MBSE (VB)",
    "PyGaso",
    "MBPLE",
    "Probot",
    "Aerodynamic",
    "Automation",
    "AGSAt",
    "Aircraft_performance",
    "AppScript (MBSE)",
]

BILLING_SAMPLE_ROWS = [
    ("Akshitha", "Hiflucs", 42, "Nov 2026"),
    ("Harshit", "Hiflucs", 38, "Nov 2026"),
    ("Adi Seshu", "BM Tool", 45, "Nov 2026"),
    ("Deepthi", "BM Tool", 36, "Nov 2026"),
    ("Deepthi", "LS Perfo", 28, "Nov 2026"),
    ("Swarna", "MBSE (VB)", 30, "Nov 2026"),
    ("Sreekanth Reddy", "PyGaso", 24, "Nov 2026"),
    ("Sreekanth Reddy", "MBPLE", 34, "Nov 2026"),
    ("Suresh", "Probot", 40, "Nov 2026"),
    ("Venkatesh", "Aerodynamic", 44, "Nov 2026"),
    ("Mishal", "Automation", 46, "Nov 2026"),
    ("Santhosh", "Automation", 32, "Nov 2026"),
    ("Sai", "AGSAt", 18, "Nov 2026"),
    ("Dhanush Chintala", "Aircraft_performance", 35, "Nov 2026"),
    ("Rahul", "AppScript (MBSE)", 20, "Nov 2026"),
]


def text(value: object) -> str:
    return str(value).strip() if value is not None else ""


def normalize_header(value: object) -> str:
    return re.sub(r"[^a-z0-9]+", "", text(value).lower())


def cell_value(row: tuple, index: int | None) -> object:
    if index is None or index >= len(row):
        return ""
    return row[index]


def find_header(worksheet) -> tuple[int, tuple]:
    for row_number, row in enumerate(worksheet.iter_rows(values_only=True), 1):
        headers = [normalize_header(value) for value in row]
        if (
            any("taskno" in header for header in headers)
            and "status" in headers
            and "activity" in headers
        ):
            return row_number, row
    raise ValueError(f"No task header found in sheet {worksheet.title!r}")


def header_index(headers: tuple[str, ...], names: tuple[str, ...]) -> int | None:
    normalized = tuple(normalize_header(header) for header in headers)
    for name in names:
        wanted = normalize_header(name)
        for index, header in enumerate(normalized):
            if header == wanted:
                return index
    return None


def find_oqd_index(headers: tuple[str, ...]) -> int | None:
    for index, header in enumerate(headers):
        normalized = normalize_header(header)
        if normalized.startswith("oqd") and ("%" in str(header) or normalized != "oqd"):
            return index
    return header_index(headers, ("OQD",))


def parse_date(value: object) -> str:
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, date):
        return value.isoformat()

    raw = text(value)
    if not raw or raw.upper() in {"NA", "N/A", "-"}:
        return ""
    try:
        return datetime.fromisoformat(raw.replace("Z", "")).strftime("%Y-%m-%d")
    except ValueError:
        pass
    for pattern in ("%d-%m-%Y", "%m/%d/%Y", "%d-%b-%Y", "%d %b %Y"):
        try:
            return datetime.strptime(raw, pattern).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return ""


def parse_positive(value: object) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value > 0

    raw = text(value).lower()
    if raw in {"yes", "y", "true", "done", "complete", "completed"}:
        return True
    try:
        return float(raw) > 0
    except ValueError:
        return False


def map_status(value: object) -> str:
    raw = re.sub(r"\s+", "", text(value).lower())
    if not raw or raw in {"-", "na", "n/a"}:
        return "todo"
    if "not" in raw or "hold" in raw or "pause" in raw or "yet" in raw:
        return "todo"
    if "complete" in raw or "done" in raw:
        return "completed"
    if "deliver" in raw:
        return "pending_delivery"
    if "progress" in raw or "review" in raw:
        return "in_progress"
    return "todo"


def read_tasks(worksheet, project_number: str) -> list[dict]:
    header_row, headers = find_header(worksheet)

    task_number_index = header_index(headers, ("Task No", "Task No."))
    activity_index = header_index(headers, ("Activity",))
    developer_index = header_index(headers, ("Developer",))
    status_index = header_index(headers, ("Status",))
    remarks_index = header_index(headers, ("Remarks",))
    otd_index = header_index(headers, ("OTD",))
    oqd_index = find_oqd_index(headers)
    start_index = header_index(headers, ("Actual Agreed Start Date", "Pre Study Start Date"))
    end_indexes = [
        header_index(headers, ("Actual End Date",)),
        header_index(headers, ("Extended End Date Agreed with Client (OTD)",)),
        header_index(headers, ("Planned End Date (OTD)",)),
    ]

    if None in (task_number_index, activity_index, developer_index, status_index):
        raise ValueError(f"Required task columns missing in sheet {worksheet.title!r}")

    tasks = []
    for row in worksheet.iter_rows(min_row=header_row + 1, values_only=True):
        if not any(text(value) for value in row):
            continue

        title = text(cell_value(row, activity_index))
        if not title:
            # Continuation rows repeat a task number but have no activity.
            continue

        status = map_status(cell_value(row, status_index))
        end_value = ""
        for index in end_indexes:
            candidate = parse_date(cell_value(row, index))
            if candidate:
                end_value = candidate
                break

        tasks.append(
            {
                "title": title,
                "status": status,
                "assignee": text(cell_value(row, developer_index)),
                "project_number": project_number,
                "task_number": text(cell_value(row, task_number_index)),
                "active_blockers": text(cell_value(row, remarks_index)),
                "start_date": parse_date(cell_value(row, start_index)),
                "end_date": end_value,
                "otd": parse_positive(cell_value(row, otd_index))
                if status in {"pending_delivery", "completed"}
                else False,
                "oqd": parse_positive(cell_value(row, oqd_index))
                if status in {"pending_delivery", "completed"}
                else False,
            }
        )
    return tasks


def repopulate(workbook_path: Path) -> None:
    if not workbook_path.exists():
        raise FileNotFoundError(f"Workbook not found: {workbook_path}")

    workbook = openpyxl.load_workbook(workbook_path, read_only=True, data_only=True)
    missing = [name for name in TASK_SHEETS if name not in workbook.sheetnames]
    if missing:
        raise ValueError(f"Workbook is missing task sheets: {', '.join(missing)}")

    projects = []
    for position, sheet_name in enumerate(TASK_SHEETS, 1):
        project_number = f"{position:03d}"
        tasks = read_tasks(workbook[sheet_name], project_number)
        project_status = "Complete" if tasks and all(task["status"] == "completed" for task in tasks) else "Active"
        projects.append(
            {
                "name": sheet_name,
                "status": project_status,
                "project_number": project_number,
                "tasks": tasks,
            }
        )

    with app_module.db_connection() as connection:
        try:
            connection.execute("PRAGMA foreign_keys = ON")
            connection.execute("DELETE FROM billing")
            connection.execute("DELETE FROM tasks")
            connection.execute("DELETE FROM projects")
            connection.execute(
                "DELETE FROM sqlite_sequence WHERE name IN ('projects', 'tasks', 'billing')"
            )

            for project in projects:
                cursor = connection.execute(
                    "INSERT INTO projects (name, status, project_number) VALUES (?, ?, ?)",
                    (project["name"], project["status"], project["project_number"]),
                )
                project_id = cursor.lastrowid

                connection.executemany(
                    """
                    INSERT INTO tasks
                        (project_id, title, status, assignee,
                         project_number, task_number, active_blockers,
                         start_date, end_date, otd, oqd)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    [
                        (
                            project_id,
                            task["title"],
                            task["status"],
                            task["assignee"],
                            task["project_number"],
                            task["task_number"],
                            task["active_blockers"],
                            task["start_date"],
                            task["end_date"],
                            int(task["otd"]),
                            int(task["oqd"]),
                        )
                        for task in project["tasks"]
                    ],
                )

            connection.executemany(
                "INSERT INTO billing (employee, project, units, period) VALUES (?, ?, ?, ?)",
                BILLING_SAMPLE_ROWS,
            )
            connection.commit()
        except Exception:
            connection.rollback()
            raise

    status_counts = Counter(task["status"] for project in projects for task in project["tasks"])
    print(f"Imported {len(projects)} projects from {workbook_path.name}")
    for project in projects:
        print(f"  {project['project_number']} {project['name']}: {len(project['tasks'])} tasks")
    print("Status totals:", dict(status_counts))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", nargs="?", type=Path, default=DEFAULT_WORKBOOK)
    args = parser.parse_args()

    try:
        repopulate(args.workbook)
    except Exception as error:
        print(f"Import failed: {error}", file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
