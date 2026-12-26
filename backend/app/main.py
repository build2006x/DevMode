from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote, unquote
import os
import sys
import threading

_BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.sentry import init_sentry

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import psycopg
from psycopg.rows import dict_row

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT_DIR / ".env")
load_dotenv(ROOT_DIR / "backend" / ".env")

app = FastAPI(title="DevNest API", version="1.0.0")

init_sentry()


@app.get("/api/agent-test")
async def agent_test():
    user_name = "Barath"
    message = f"Welcome {user_nam}"
    return {
        "status": "success",
        "message": message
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


def get_database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip().strip('"').strip("'")
    if not url:
        raise HTTPException(
            status_code=500,
            detail="DATABASE_URL is not configured. Set your Supabase PostgreSQL connection string.",
        )
    if "://" in url and "@" in url:
        scheme, rest = url.split("://", 1)
        userinfo, hostpart = rest.rsplit("@", 1)
        if ":" in userinfo:
            user, password = userinfo.split(":", 1)
            if password.startswith("[") and password.endswith("]"):
                password = password[1:-1]
            password = quote(unquote(password), safe="")
            url = f"{scheme}://{user}:{password}@{hostpart}"
    return url


@contextmanager
def db():
    conn = psycopg.connect(
        get_database_url(),
        row_factory=dict_row,
        prepare_threshold=None,
        sslmode="require",
        gssencmode="disable",
        connect_timeout=20,
        keepalives=1,
        keepalives_idle=30,
        keepalives_interval=10,
        keepalives_count=5,
    )
    try:
        yield conn
        if not conn.closed:
            conn.commit()
    except Exception:
        if not conn.closed:
            try:
                conn.rollback()
            except Exception:
                pass
        raise
    finally:
        if not conn.closed:
            try:
                conn.close()
            except Exception:
                pass


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def init_db():
    global _db_initialized
    with db() as con:
        with con.cursor() as cur:
            cur.execute("SELECT pg_advisory_xact_lock(73829104)")
            cur.execute("""
            CREATE TABLE IF NOT EXISTS projects (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                stack TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'In progress',
                created_at TEXT NOT NULL
            );
            """)
            cur.execute("""
            CREATE TABLE IF NOT EXISTS snippets (
                id SERIAL PRIMARY KEY,
                title TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'text',
                code TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """)
            cur.execute("""
            CREATE TABLE IF NOT EXISTS focus_sessions (
                id SERIAL PRIMARY KEY,
                label TEXT NOT NULL,
                duration_minutes INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );
            """)
            cur.execute("SELECT COUNT(*) AS count FROM projects")
            if cur.fetchone()["count"] == 0:
                cur.executemany(
                    "INSERT INTO projects(name, description, stack, status, created_at) VALUES(%s, %s, %s, %s, %s)",
                    [
                        ("WARROOM", "AI-assisted incident investigation workspace", "FastAPI · React · Sentry", "In progress", now()),
                        ("DevNest", "Personal developer command center", "React · FastAPI · Supabase", "In progress", now()),
                        ("API Monitor", "Track endpoint health and response time", "Python · HTTPX", "Planned", now()),
                    ],
                )
            cur.execute("SELECT COUNT(*) AS count FROM snippets")
            if cur.fetchone()["count"] == 0:
                cur.executemany(
                    "INSERT INTO snippets(title, language, code, created_at) VALUES(%s, %s, %s, %s)",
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
                detail=f"Database connection failed: {type(exc).__name__}: {exc}",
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
    if not os.getenv("DATABASE_URL", "").strip():
        return {"status": "ok", "app": "DevNest", "database": "missing"}
    try:
        ensure_db()
        return {"status": "ok", "app": "DevNest", "database": "connected"}
    except HTTPException as exc:
        return {"status": "degraded", "app": "DevNest", "database": "error", "detail": exc.detail}


@app.get("/api/dashboard")
def dashboard():
    ensure_db()
    with db() as con:
        with con.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS count FROM projects")
            projects = cur.fetchone()["count"]
            cur.execute("SELECT COUNT(*) AS count FROM projects WHERE status = %s", ("In progress",))
            active = cur.fetchone()["count"]
            cur.execute("SELECT COUNT(*) AS count FROM snippets")
            snippets = cur.fetchone()["count"]
            cur.execute("SELECT COALESCE(SUM(duration_minutes), 0) AS total FROM focus_sessions")
            focus = cur.fetchone()["total"]
            cur.execute("SELECT id, name, status, created_at FROM projects ORDER BY id DESC LIMIT 4")
            recent = cur.fetchall()
            cur.execute("SELECT id, label, duration_minutes, created_at FROM focus_sessions ORDER BY id DESC LIMIT 4")
            sessions = cur.fetchall()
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
        with con.cursor() as cur:
            cur.execute("SELECT * FROM projects ORDER BY id DESC")
            return cur.fetchall()


@app.post("/api/projects")
def create_project(item: ProjectIn):
    ensure_db()
    status = (
        item.status
        if item.status in {"In progress", "Planned", "Completed"}
        else "In progress"
    )

    with db() as con:
        with con.cursor() as cur:
            cur.execute(
                """
                INSERT INTO projects
                (name, description, stack, status, created_at)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING *
                """,
                (item.name.strip(), item.description, item.stack, status, now()),
            )
            return cur.fetchone()


@app.patch("/api/projects/{project_id}")
def update_project(project_id: int, item: ProjectIn):
    ensure_db()
    status = item.status if item.status in {"In progress", "Planned", "Completed"} else "In progress"
    with db() as con:
        with con.cursor() as cur:
            cur.execute(
                "UPDATE projects SET name = %s, description = %s, stack = %s, status = %s WHERE id = %s RETURNING *",
                (item.name.strip(), item.description, item.stack, status, project_id),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(404, "Project not found")
            return row


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: int):
    ensure_db()
    with db() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM projects WHERE id = %s", (project_id,))
            if cur.rowcount == 0:
                raise HTTPException(404, "Project not found")
    return {"deleted": True}


@app.get("/api/snippets")
def list_snippets(q: str = ""):
    ensure_db()
    with db() as con:
        with con.cursor() as cur:
            cur.execute(
                "SELECT * FROM snippets WHERE title ILIKE %s OR language ILIKE %s ORDER BY id DESC",
                (f"%{q}%", f"%{q}%"),
            )
            return cur.fetchall()


@app.post("/api/snippets")
def create_snippet(item: SnippetIn):
    ensure_db()
    with db() as con:
        with con.cursor() as cur:
            cur.execute(
                "INSERT INTO snippets(title, language, code, created_at) VALUES(%s, %s, %s, %s) RETURNING *",
                (item.title.strip(), item.language.strip().lower(), item.code, now()),
            )
            return cur.fetchone()


@app.delete("/api/snippets/{snippet_id}")
def delete_snippet(snippet_id: int):
    ensure_db()
    with db() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM snippets WHERE id = %s", (snippet_id,))
            if cur.rowcount == 0:
                raise HTTPException(404, "Snippet not found")
    return {"deleted": True}


@app.post("/api/focus")
def finish_focus(item: FocusIn):
    ensure_db()
    with db() as con:
        with con.cursor() as cur:
            cur.execute(
                "INSERT INTO focus_sessions(label, duration_minutes, created_at) VALUES(%s, %s, %s) RETURNING *",
                (item.label.strip() or "Deep work", item.duration_minutes, now()),
            )
            return cur.fetchone()


@app.get("/api/focus")
def list_focus():
    ensure_db()
    with db() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM focus_sessions ORDER BY id DESC LIMIT 20")
            return cur.fetchall()
