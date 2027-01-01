from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
import os
import sqlite3
import sys
import threading

_BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.sentry import init_sentry
from app.routers.analytics import router as analytics_router
from app.routers.billing import router as billing_router

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
DB_PATH = _BACKEND_DIR / "devnest.db"

load_dotenv(ROOT_DIR / ".env")
load_dotenv(_BACKEND_DIR / ".env")

app = FastAPI(title="DevNest API", version="1.0.0")

init_sentry()

app.include_router(analytics_router)
app.include_router(billing_router)


@app.get("/api/agent-test")
async def agent_test():
    user_name = "Barath"
    message = f"Welcome {user_name}"
    return {
        "status": "success",
        "message": message
    }


@app.get("/api/focus-summary")
async def focus_summary():
    sessions = [
        {"label": "Deep work", "minutes": 45},
        {"label": "Code review", "minutes": 30},
    ]
    total_minutes = sum(s["minutes"] for s in sessions)
    avg_minutes = total_minutes / len(sessions)
    # Calculate efficiency relative to the longest session
    max_minutes = max(s["minutes"] for s in sessions)
    efficiency_score = round((avg_minutes / max_minutes) * 100, 1)
    return {
        "status": "success",
        "total_minutes": total_minutes,
        "average_minutes": avg_minutes,
        "efficiency_score": efficiency_score,
    }


raw_origins = os.getenv("CORS_ORIGINS", "*").strip()
if raw_origins == "*":
    allow_origins = ["*"]
    allow_credentials = False
else:
    allow_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

_db_initialized = False
_db_init_lock = threading.Lock()


@contextmanager
def db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def rows_to_dicts(rows):
    return [dict(r) for r in rows]


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def init_db():
    global _db_initialized
    with db() as con:
        con.execute("""
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            stack TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'In progress',
            created_at TEXT NOT NULL
        );
        """)
        con.execute("""
        CREATE TABLE IF NOT EXISTS snippets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            language TEXT NOT NULL DEFAULT 'text',
            code TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        """)
        con.execute("""
        CREATE TABLE IF NOT EXISTS focus_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            label TEXT NOT NULL,
            duration_minutes INTEGER NOT NULL,
            created_at TEXT NOT NULL
        );
        """)
        if con.execute("SELECT COUNT(*) AS count FROM projects").fetchone()["count"] == 0:
            con.executemany(
                "INSERT INTO projects(name, description, stack, status, created_at) VALUES(?, ?, ?, ?, ?)",
                [
                    ("WARROOM", "AI-assisted incident investigation workspace", "FastAPI · React · Sentry", "In progress", now()),
                    ("DevNest", "Personal developer command center", "React · FastAPI · SQLite", "In progress", now()),
                    ("API Monitor", "Track endpoint health and response time", "Python · HTTPX", "Planned", now()),
                ],
            )
        if con.execute("SELECT COUNT(*) AS count FROM snippets").fetchone()["count"] == 0:
            con.executemany(
                "INSERT INTO snippets(title, language, code, created_at) VALUES(?, ?, ?, ?)",
                [
                    ("Fetch JSON", "javascript", 'const res = await fetch("/api/endpoint");\nconst data = await res.json();', now()),
                    ("FastAPI route", "python", '@app.get("/health")\ndef health():\n    return {"status": "ok"}', now()),
                    ("Git quick save", "bash", 'git add . && git commit -m "feat: update" && git push', now()),
                ],
            )
    _db_initialized = True


def ensure_db():
    if _db_initialized:
        return
    with _db_init_lock:
        if _db_initialized:
            return
        try:
            init_db()
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=500,
                detail=f"Database error: {type(exc).__name__}: {exc}",
            ) from exc


class ProjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=300)
    stack: str = Field(default="", max_length=120)
    status: str = Field(default="In progress")


class SnippetIn(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    language: str = Field(default="text", max_length=30)
    code: str = Field(min_length=1, max_length=20000)


class FocusIn(BaseModel):
    label: str = Field(default="Deep work", max_length=100)
    duration_minutes: int = Field(ge=1, le=600)


@app.get("/")
def root():
    return {
        "status": "ok",
        "app": "DevNest API",
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health")
def health():
    try:
        ensure_db()
        return {"status": "ok", "app": "DevNest", "database": "sqlite"}
    except HTTPException as exc:
        return {"status": "degraded", "app": "DevNest", "database": "error", "detail": exc.detail}


@app.get("/api/dashboard")
def dashboard():
    ensure_db()
    with db() as con:
        projects = con.execute("SELECT COUNT(*) AS count FROM projects").fetchone()["count"]
        active = con.execute("SELECT COUNT(*) AS count FROM projects WHERE status = ?", ("In progress",)).fetchone()["count"]
        snippets = con.execute("SELECT COUNT(*) AS count FROM snippets").fetchone()["count"]
        focus = con.execute("SELECT COALESCE(SUM(duration_minutes), 0) AS total FROM focus_sessions").fetchone()["total"]
        recent = rows_to_dicts(con.execute("SELECT id, name, status, created_at FROM projects ORDER BY id DESC LIMIT 4").fetchall())
        sessions = rows_to_dicts(con.execute("SELECT id, label, duration_minutes, created_at FROM focus_sessions ORDER BY id DESC LIMIT 4").fetchall())
    return {
        "projects": projects,
        "active_projects": active,
        "snippets": snippets,
        "focus_minutes": focus,
        "recent_projects": recent,
        "recent_sessions": sessions,
    }


@app.get("/api/projects")
def list_projects():
    ensure_db()
    with db() as con:
        return rows_to_dicts(con.execute("SELECT * FROM projects ORDER BY id DESC").fetchall())


@app.post("/api/projects")
def create_project(item: ProjectIn):
    ensure_db()
    status = (
        item.status
        if item.status in {"In progress", "Planned", "Completed"}
        else "In progress"
    )
    with db() as con:
        cur = con.execute(
            """
            INSERT INTO projects
            (name, description, stack, status, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (item.name.strip(), item.description, item.stack, status, now()),
        )
        row = con.execute("SELECT * FROM projects WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


@app.patch("/api/projects/{project_id}")
def update_project(project_id: int, item: ProjectIn):
    ensure_db()
    status = item.status if item.status in {"In progress", "Planned", "Completed"} else "In progress"
    with db() as con:
        cur = con.execute(
            "UPDATE projects SET name = ?, description = ?, stack = ?, status = ? WHERE id = ?",
            (item.name.strip(), item.description, item.stack, status, project_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(404, "Project not found")
        row = con.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        return dict(row)


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: int):
    ensure_db()
    with db() as con:
        cur = con.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "Project not found")
    return {"deleted": True}


@app.get("/api/snippets")
def list_snippets(q: str = ""):
    ensure_db()
    like = f"%{q}%"
    with db() as con:
        return rows_to_dicts(
            con.execute(
                "SELECT * FROM snippets WHERE title LIKE ? COLLATE NOCASE OR language LIKE ? COLLATE NOCASE ORDER BY id DESC",
                (like, like),
            ).fetchall()
        )


@app.post("/api/snippets")
def create_snippet(item: SnippetIn):
    ensure_db()
    with db() as con:
        cur = con.execute(
            "INSERT INTO snippets(title, language, code, created_at) VALUES(?, ?, ?, ?)",
            (item.title.strip(), item.language.strip().lower(), item.code, now()),
        )
        row = con.execute("SELECT * FROM snippets WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


@app.delete("/api/snippets/{snippet_id}")
def delete_snippet(snippet_id: int):
    ensure_db()
    with db() as con:
        cur = con.execute("DELETE FROM snippets WHERE id = ?", (snippet_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "Snippet not found")
    return {"deleted": True}


@app.post("/api/focus")
def finish_focus(item: FocusIn):
    ensure_db()
    with db() as con:
        cur = con.execute(
            "INSERT INTO focus_sessions(label, duration_minutes, created_at) VALUES(?, ?, ?)",
            (item.label.strip() or "Deep work", item.duration_minutes, now()),
        )
        row = con.execute("SELECT * FROM focus_sessions WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


@app.get("/api/focus")
def list_focus():
    ensure_db()
    with db() as con:
        return rows_to_dicts(con.execute("SELECT * FROM focus_sessions ORDER BY id DESC LIMIT 20").fetchall())
