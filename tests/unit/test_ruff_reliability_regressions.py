"""Regression coverage for Python lint and reliability remediation."""

import hashlib
import logging
from datetime import datetime
from unittest.mock import Mock

from fastapi import FastAPI
from fastapi.testclient import TestClient

from apps.api_gateway.routes import catalog
from apps.api_gateway.services import fieldlab_service
from pipelines.adapters.csv_ticket_adapter import CSVTicketAdapter
from pipelines.fieldlab.floci_state_store import FlociStateStore
from pipelines.fieldlab.replay_export import ReplayExporter


def test_catalog_dependency_overrides_preserve_injection(monkeypatch):
    app = FastAPI()
    app.include_router(catalog.router)
    db = object()
    service = Mock()
    service.list_categories.return_value = [{"id": 1, "name": "Example"}]
    factory = Mock(return_value=service)
    monkeypatch.setattr(catalog, "CatalogService", factory)
    app.dependency_overrides[catalog.get_db] = lambda: db
    app.dependency_overrides[catalog.get_current_user] = lambda: {"sub": "tester"}

    with TestClient(app) as client:
        response = client.get("/categories")
        assert response.status_code == 200
        assert response.json() == [{"id": 1, "name": "Example"}]
        assert "/categories" in client.get("/openapi.json").json()["paths"]

    factory.assert_called_once_with(db)
    service.list_categories.assert_called_once_with(active_only=True)


def test_fieldlab_persistence_failure_is_logged_and_memory_fallback_retained(
    monkeypatch, caplog
):
    monkeypatch.setattr(fieldlab_service, "_MEMORY_STORE", {})
    service = fieldlab_service.FieldLabService.__new__(fieldlab_service.FieldLabService)
    service._floci_available = True
    service.floci_endpoint = "http://localhost:4566"
    service.ensure_resources = Mock()
    service.store = Mock()
    service.store.write_run_state.side_effect = RuntimeError("persistence unavailable")
    service.bus = Mock()

    with caplog.at_level(logging.ERROR, logger=fieldlab_service.__name__):
        result = service.create_run({"solution_pack_id": "test-pack"})

    assert result["status"] == "created"
    assert fieldlab_service._MEMORY_STORE[result["run_id"]]["pack_id"] == "test-pack"
    service.bus.run_started.assert_not_called()
    assert any(
        "persist newly created run" in record.getMessage() and record.exc_info
        for record in caplog.records
    )


def test_state_listener_failure_does_not_block_other_listeners(caplog):
    store = FlociStateStore.__new__(FlociStateStore)
    broken = Mock(side_effect=RuntimeError("listener unavailable"))
    healthy = Mock()
    store._listeners = [broken, healthy]

    with caplog.at_level(logging.ERROR):
        store._notify_listeners("run-1", "created", {"source": "test"})

    healthy.assert_called_once_with("run-1", "created", {"source": "test"})
    assert any(
        "DynamoDB state listener failed" in record.getMessage() and record.exc_info
        for record in caplog.records
    )


def test_adapter_profile_does_not_expose_shared_mutable_metadata():
    adapter = CSVTicketAdapter()
    profile = adapter.get_profile()
    profile["supported_formats"].append("unexpected")
    assert adapter.get_profile()["supported_formats"] == ["text/csv", "csv"]


def test_replay_hash_and_legacy_timestamp_shape_are_unchanged():
    exporter = ReplayExporter()
    result = exporter.export("run-1", [{"id": 1}], [{"action": "review"}])
    expected = hashlib.sha256(b'[{"id":1}][{"action":"review"}]').hexdigest()[:32]

    assert result["replay_hash"] == f"sha256:{expected}"
    assert exporter.verify(result)
    assert datetime.fromisoformat(result["exported_at"]).tzinfo is None
    assert exporter.export("run-2", result["events"], result["decisions"])[
        "replay_hash"
    ] == result["replay_hash"]
