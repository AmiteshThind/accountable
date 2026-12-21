"""`GET /api/stages`: stages in order with their usual probabilities."""

from fastapi import APIRouter

from backend.domain.stages import stage_list

router = APIRouter(prefix="/api/stages", tags=["stages"])


@router.get("")
def stages() -> list[dict[str, object]]:
    return stage_list()
