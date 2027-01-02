from fastapi import APIRouter

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _calculate_member_stats(member: dict) -> dict:
    tasks = member.get("tasks") or []
    completed_tasks = [t for t in tasks if t.get("status") == "completed"]
    avg_hours = sum(t["hours"] for t in completed_tasks) / len(completed_tasks)
    return {
        "member": member["name"],
        "completed_count": len(completed_tasks),
        "avg_hours_per_task": round(avg_hours, 1),
    }


@router.get("/team-workload")
async def team_workload():
    team = [
        {
            "name": "Barath",
            "tasks": [
                {"title": "Auth flow", "status": "completed", "hours": 4.5},
                {"title": "Dashboard UI", "status": "completed", "hours": 3.5},
            ],
        },
        {
            "name": "Arun",
            "tasks": [
                {"title": "API docs", "status": "in_progress", "hours": 2.0},
            ],
        },
    ]

    summary = [_calculate_member_stats(member) for member in team]
    return {
        "status": "success",
        "members": summary,
    }
