"""Floci workflow bus — EventBridge routing for FieldLab workflow events."""

import json
from datetime import UTC, datetime

from .floci_client import FlociClient


class FlociWorkflowBus:
    """Route workflow events through EventBridge for downstream consumers."""

    def __init__(self, client: FlociClient | None = None):
        self.client = client or FlociClient()
        self.event_bus = "praxis-workflow-events"

    def emit(self, detail_type: str, detail: dict) -> dict:
        response = self.client.events.put_events(
            Entries=[
                {
                    "Source": "praxis.fieldlab",
                    "DetailType": detail_type,
                    "Detail": json.dumps(detail),
                    "EventBusName": self.event_bus,
                }
            ]
        )
        if (
            response.get("FailedEntryCount")
            or len(response.get("Entries", [])) != 1
            or not response["Entries"][0].get("EventId")
        ):
            raise RuntimeError(f"EventBridge rejected event: {response}")
        return {
            "detail_type": detail_type,
            "entries": len(response.get("Entries", [])),
            "status": "published",
            "event_id": response["Entries"][0]["EventId"],
        }

    def run_started(self, run_id: str, pack_id: str) -> dict:
        return self.emit(
            "FieldLabRunStarted",
            {
                "run_id": run_id,
                "pack_id": pack_id,
                "timestamp": datetime.now(UTC).isoformat(),
            },
        )

    def run_completed(
        self, run_id: str, pack_id: str, proof_hash: str, *, delivery_proof_id: str | None = None
    ) -> dict:
        detail = {
            "run_id": run_id,
            "pack_id": pack_id,
            "proof_hash": proof_hash,
            "timestamp": datetime.now(UTC).isoformat(),
        }
        if delivery_proof_id is not None:
            detail["delivery_proof_id"] = delivery_proof_id
        return self.emit("FieldLabRunCompleted", detail)

    def decision_generated(self, run_id: str, decision_id: str, priority_score: float) -> dict:
        return self.emit(
            "DecisionGenerated",
            {
                "run_id": run_id,
                "decision_id": decision_id,
                "priority_score": priority_score,
                "timestamp": datetime.now(UTC).isoformat(),
            },
        )

    def action_captured(self, run_id: str, action: str, mode: str, actor: str) -> dict:
        return self.emit(
            "ActionCaptured",
            {
                "run_id": run_id,
                "action": action,
                "mode": mode,
                "actor": actor,
                "timestamp": datetime.now(UTC).isoformat(),
            },
        )

    def value_case_ready(self, run_id: str, pack_id: str, annual_value: float) -> dict:
        return self.emit(
            "ValueCaseReady",
            {
                "run_id": run_id,
                "pack_id": pack_id,
                "annual_value": annual_value,
                "timestamp": datetime.now(UTC).isoformat(),
            },
        )
