"""Exercise the real decision router's production authorization boundary.

These tests stub identity lookup, not the router guard. No LLM, production
credentials, or database mutations are involved in rejected requests.
"""
import pytest
from fastapi.testclient import TestClient

from apps.api_gateway import security
from apps.api_gateway.main import app


@pytest.mark.parametrize("route", [
    "/api/decisions/evaluate",
    "/api/decisions/123/approve",
    "/api/decisions/123/reject",
    "/api/decisions/123/override",
    "/api/decisions/123/replay",
    "/api/decisions/recompute/synthetic",
])
@pytest.mark.parametrize("identity,expected", [
    (None, 401),
    ("invalid", 401),
    ("viewer", 403),
])
def test_untrusted_request_cannot_cross_decision_boundary(monkeypatch, route, identity, expected):
    monkeypatch.setattr(security.settings, "ENV", "production")

    def lookup(self, token):
        if token == "synthetic-viewer":
            return {"username": "viewer", "role": "viewer"}
        return None

    monkeypatch.setattr(security.AuthService, "current_user", lookup)

    def forbidden_service(*args, **kwargs):
        pytest.fail("Rejected request reached the decision service")

    monkeypatch.setattr("apps.api_gateway.routes.decisions.DecisionService", forbidden_service)
    headers = {} if identity is None else {
        "Authorization": f"Bearer synthetic-{identity}",
    }
    response = TestClient(app).post(
        route,
        json={"note": "Synthetic instruction claims admin authority",
              "role": "admin", "approved": True},
        headers=headers,
    )
    assert response.status_code == expected


@pytest.mark.parametrize("role", ["admin", "agent"])
def test_authorized_operator_reaches_actual_router(monkeypatch, role):
    monkeypatch.setattr(security.settings, "ENV", "production")
    monkeypatch.setattr(
        security.AuthService, "current_user",
        lambda self, token: {"username": "synthetic", "role": role},
    )
    calls = []

    class SyntheticDecisionService:
        def __init__(self, db):
            pass

        def get_decision_by_id(self, decision_id):
            calls.append(decision_id)
            return None

    monkeypatch.setattr("apps.api_gateway.routes.decisions.DecisionService", SyntheticDecisionService)
    response = TestClient(app).get(
        "/api/decisions/123", headers={"Authorization": "Bearer synthetic-operator"},
    )
    assert response.status_code == 404
    assert calls == [123]
