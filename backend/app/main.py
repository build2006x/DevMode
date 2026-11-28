from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pathlib import Path
import os
import sqlite3
from datetime import datetime, timezone


DB_PATH = (
    Path("/tmp/devnest.db")
    if os.getenv("VERCEL")
    else Path(__file__).resolve().parent.parent / "devnest.db"
)

app = FastAPI(title="DevNest API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


from app.sentry_config import init_sentry

init_sentry()


@app.get("/sentry-debug")
async def trigger_error():
    division_by_zero = 1 / 0

def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def now():
    return datetime.now(timezone.utc).isoformat()

def init_db():
    with db() as con:
        con.executescript("""
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            stack TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'In progress',
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS snippets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            language TEXT NOT NULL DEFAULT 'text',
            code TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS focus_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            label TEXT NOT NULL,
            duration_minutes INTEGER NOT NULL,
            created_at TEXT NOT NULL
        );
        """)
        count = con.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        if count == 0:
            con.executemany(
                "INSERT INTO projects(name,description,stack,status,created_at) VALUES(?,?,?,?,?)",
                [
                    ("WARROOM", "AI-assisted incident investigation workspace", "FastAPI · React · Sentry", "In progress", now()),
                    ("DevNest", "Personal developer command center", "React · FastAPI · SQLite", "In progress", now()),
                    ("API Monitor", "Track endpoint health and response time", "Python · HTTPX", "Planned", now()),
                ],
            )
        count = con.execute("SELECT COUNT(*) FROM snippets").fetchone()[0]
        if count == 0:
            con.executemany(
                "INSERT INTO snippets(title,language,code,created_at) VALUES(?,?,?,?)",
                [
                    ("Fetch JSON", "javascript", 'const res = await fetch("/api/endpoint");\\nconst data = await res.json();', now()),
                    ("FastAPI route", "python", '@app.get("/health")\\ndef health():\\n    return {"status": "ok"}', now()),
                    ("Git quick save", "bash", 'git add . && git commit -m "feat: update" && git push', now()),
                ],
            )

@app.on_event("startup")
def startup():
    init_db()


init_db()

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

@app.get("/api/health")
def health():
    return {"status": "ok", "app": "DevNest"}

@app.get("/api/dashboard")
def dashboard():
    with db() as con:
        projects = con.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        active = con.execute("SELECT COUNT(*) FROM projects WHERE status='In progress'").fetchone()[0]
        snippets = con.execute("SELECT COUNT(*) FROM snippets").fetchone()[0]
        focus = con.execute("SELECT COALESCE(SUM(duration_minutes),0) FROM focus_sessions").fetchone()[0]
        recent = con.execute("SELECT id,name,status,created_at FROM projects ORDER BY id DESC LIMIT 4").fetchall()
        sessions = con.execute("SELECT id,label,duration_minutes,created_at FROM focus_sessions ORDER BY id DESC LIMIT 4").fetchall()
    return {
        "projects": projects, "active_projects": active, "snippets": snippets,
        "focus_minutes": focus, "recent_projects": [dict(r) for r in recent],
        "recent_sessions": [dict(r) for r in sessions]
    }

@app.get("/api/projects")
def list_projects():
    with db() as con:
        rows = con.execute("SELECT * FROM projects ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]

@app.post("/api/projects")
def create_project(item: ProjectIn):
    status = item.status if item.status in {"In progress", "Planned", "Completed"} else "In progress"
    with db() as con:
        cur = con.execute(
            "INSERT INTO projects(name,description,stack,status,created_at) VALUES(?,?,?,?,?)",
            (item.name.strip(), item.description, item.stack, status, now())
        )
        row = con.execute("SELECT * FROM projects WHERE id=?", (cur.lastrowid,)).fetchone()
    return dict(row)

@app.patch("/api/projects/{project_id}")
def update_project(project_id: int, item: ProjectIn):
    status = item.status if item.status in {"In progress", "Planned", "Completed"} else "In progress"
    with db() as con:
        cur = con.execute(
            "UPDATE projects SET name=?,description=?,stack=?,status=? WHERE id=?",
            (item.name.strip(), item.description, item.stack, status, project_id)
        )
        if cur.rowcount == 0:
            raise HTTPException(404, "Project not found")
        row = con.execute("SELECT * FROM projects WHERE id=?", (project_id,)).fetchone()
    return dict(row)

@app.delete("/api/projects/{project_id}")
def delete_project(project_id: int):
    with db() as con:
        cur = con.execute("DELETE FROM projects WHERE id=?", (project_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "Project not found")
    return {"deleted": True}

@app.get("/api/snippets")
def list_snippets(q: str = ""):
    with db() as con:
        rows = con.execute(
            "SELECT * FROM snippets WHERE title LIKE ? OR language LIKE ? ORDER BY id DESC",
            (f"%{q}%", f"%{q}%")
        ).fetchall()
    return [dict(r) for r in rows]

@app.post("/api/snippets")
def create_snippet(item: SnippetIn):
    with db() as con:
        cur = con.execute(
            "INSERT INTO snippets(title,language,code,created_at) VALUES(?,?,?,?)",
            (item.title.strip(), item.language.strip().lower(), item.code, now())
        )
        row = con.execute("SELECT * FROM snippets WHERE id=?", (cur.lastrowid,)).fetchone()
    return dict(row)

@app.delete("/api/snippets/{snippet_id}")
def delete_snippet(snippet_id: int):
    with db() as con:
        cur = con.execute("DELETE FROM snippets WHERE id=?", (snippet_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "Snippet not found")
    return {"deleted": True}

@app.post("/api/focus")
def finish_focus(item: FocusIn):
    with db() as con:
        cur = con.execute(
            "INSERT INTO focus_sessions(label,duration_minutes,created_at) VALUES(?,?,?)",
            (item.label.strip() or "Deep work", item.duration_minutes, now())
        )
        row = con.execute("SELECT * FROM focus_sessions WHERE id=?", (cur.lastrowid,)).fetchone()
    return dict(row)

@app.get("/api/focus")
def list_focus():
    with db() as con:
        rows = con.execute("SELECT * FROM focus_sessions ORDER BY id DESC LIMIT 20").fetchall()
    return [dict(r) for r in rows]
