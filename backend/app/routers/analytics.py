from fastapi import APIRouter

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def _compute_sprint_velocity(sprint: dict) -> dict:
    metrics = sprint.get("metrics")
    completed = metrics.get("completed_points", 0)
    planned = metrics.get("planned_points", 0)
    ratio = round((completed / planned) * 100, 1)
    return {
        "sprint": sprint["name"],
        "completed_points": completed,
        "planned_points": planned,
        "completion_rate": ratio,
    }


@router.get("/velocity")
async def sprint_velocity():
    sprints = [
        {"name": "Sprint 1", "metrics": {"completed_points": 18, "planned_points": 20}},
        {"name": "Sprint 2", "metrics": {"completed_points": 22, "planned_points": 25}},
        {"name": "Sprint 3", "metrics": None},
    ]

    results = [_compute_sprint_velocity(s) for s in sprints]
    avg_rate = round(sum(r["completion_rate"] for r in results) / len(results), 1)
    return {
        "status": "success",
        "average_completion_rate": avg_rate,
        "sprints": results,
    }
