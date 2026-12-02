from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class DeploymentPlanModel(BaseModel):
    plan_id: str = Field(..., max_length=120)
    solution_pack_id: str = Field(..., max_length=120)
    value_case_id: str | None = Field(default=None, max_length=120)
    phases: list[dict[str, Any]] = Field(default_factory=list)
    timeline_weeks: int = Field(default=8, ge=1, le=52)
    environment: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime | None = None
