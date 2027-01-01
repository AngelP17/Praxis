"""The platform routes call the service at the configured address."""

import httpx
import pytest
from fastapi.testclient import TestClient

from apps.api_gateway.config import settings
from apps.api_gateway.main import app


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "summary"),
        ("GET", "slo"),
        ("GET", "incidents"),
        ("GET", "incidents/INC-1"),
        ("GET", "runbooks"),
        ("GET", "topology"),
        ("GET", "controls"),
        ("POST", "chaos/degraded"),
        ("POST", "chaos/reset"),
    ],
)
def test_platform_routes_use_the_configured_service(monkeypatch, method, path):
    called = []

    async def send(self, request, **_):
        called.append((request.method, str(request.url)))
        return httpx.Response(200, json={"ok": True}, request=request)

    monkeypatch.setattr(settings, "PLATFORM_SERVICE_URL", "http://platform-service:8080")
    monkeypatch.setattr(httpx.AsyncClient, "send", send)

    response = TestClient(app).request(method, f"/api/platform/{path}")

    assert response.status_code == 200
    assert called == [(method, f"http://platform-service:8080/platform/{path}")]
