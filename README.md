# DevNest — Developer Command Center

A polished, dynamic developer workspace with a FastAPI + SQLite backend and React + Vite frontend.

## Features
- Dashboard stats and recent activity
- Project board: create, update status, delete projects
- Snippet vault: save, search, copy, and delete code snippets
- Focus sessions: start/finish sessions and view recent focus history
- Persistent SQLite storage (data remains after restarting the backend)
- Responsive dark UI

No external API keys required. This is a local productivity app; project/activity data is stored in your local SQLite database.

## Run locally

### Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Linux/macOS
# Windows: .venv\Scripts\activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```
API docs: http://127.0.0.1:8000/docs

### Frontend (open a second terminal)
```bash
cd frontend
npm install
npm run dev
```
Open the URL Vite prints (usually http://localhost:5173).

## Notes
- Keep the backend running while using the frontend.
- The frontend is configured to call `http://127.0.0.1:8000`.
- SQLite database is created automatically at `backend/devnest.db`.
