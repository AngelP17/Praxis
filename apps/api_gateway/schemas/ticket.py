from datetime import datetime

from pydantic import BaseModel, Field

from apps.api_gateway.schemas.management import AttachmentResponse, CommentResponse


class TicketResponse(BaseModel):
    ticket_id: str
    title: str
    status: str
    priority_raw: str
    priority_score: float | None = None
    root_cause_hypothesis: str | None = None
    confidence_score: float | None = None
    site: str | None = None
    assignee: str | None = None
    category: str | None = None
    description: str | None = None
    resolution_notes: str | None = None
    requester: str | None = None
    created_at: datetime
    days_open: int
    incident_id: str | None = None

    model_config = {"from_attributes": True}


class TicketDetailResponse(BaseModel):
    ticket: dict
    decision: dict | None = None
    recommendations: list[dict] = Field(default_factory=list)
    similar_cases: list[dict] = Field(default_factory=list)
    events: list[dict] = Field(default_factory=list)
    linked_incident: dict | None = None
    comments: list[CommentResponse] = Field(default_factory=list)
    attachments: list[AttachmentResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}
