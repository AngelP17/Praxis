"""Health, proof stream and replay answers must report only what really happened."""

import json

import pytest
from botocore.exceptions import EndpointConnectionError
from fastapi.testclient import TestClient

from apps.api_gateway.deps import get_db
from apps.api_gateway.main import app
from apps.api_gateway.routes import floci_health, health, proofs_sse
from apps.api_gateway.services.floci_health import SERVICE_PROBES

PACK_ID = "manufacturing-printer-gpo"


class FakeService:
    """Answers any read, or refuses it like a service that is down."""

    def __init__(self, up: bool, calls: list[str], name: str):
        self.up, self.calls, self.name = up, calls, name

    def __getattr__(self, method):
        def call():
            self.calls.append(f"{self.name}.{method}")
            if not self.up:
                raise EndpointConnectionError(endpoint_url="http://secret detail")
            return {}

        return call


class FakeFloci:
    endpoint_url = "http://floci.test"

    def __init__(self, down: tuple[str, ...] = ()):
        self.calls: list[str] = []
        for name in SERVICE_PROBES:
            setattr(self, name, FakeService(name not in down, self.calls, name))


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def use_floci(monkeypatch, fake):
    monkeypatch.setattr(health, "build_floci_client", lambda: fake)
    monkeypatch.setattr(floci_health, "build_floci_client", lambda: fake)


def test_floci_is_healthy_only_after_every_service_answered(client, monkeypatch):
    fake = FakeFloci()
    use_floci(monkeypatch, fake)
    body = client.get("/health/floci").json()
    assert body["status"] == body["floci"] == "healthy"
    assert body["database"] == "connected"
    assert {name: item["status"] for name, item in body["services"].items()} == dict.fromkeys(
        ("s3", "sqs", "dynamodb", "events"), "healthy"
    )
    assert fake.calls == [
        "s3.list_buckets",
        "sqs.list_queues",
        "dynamodb.list_tables",
        "events.list_event_buses",
    ]


def test_one_failing_service_is_named_and_degrades_the_whole(client, monkeypatch):
    use_floci(monkeypatch, FakeFloci(down=("sqs",)))
    response = client.get("/health/floci")
    body = response.json()
    assert body["status"] == body["floci"] == "degraded"
    assert body["services"]["sqs"]["status"] == "unreachable"
    assert body["services"]["dynamodb"]["status"] == "healthy"
    assert "secret detail" not in response.text

    detail = client.get("/api/floci/health").json()
    assert detail["floci_available"] is False
    assert detail["s3"] == {"status": "healthy"}
    assert detail["sqs"] == {"status": "unreachable"}


def test_floci_down_marks_the_rest_not_checked(client, monkeypatch):
    fake = FakeFloci(down=tuple(SERVICE_PROBES))
    use_floci(monkeypatch, fake)
    body = client.get("/health/floci").json()
    assert (body["status"], body["floci"]) == ("degraded", "unreachable")
    assert [item["status"] for item in body["services"].values()] == [
        "unreachable",
        "not_checked",
        "not_checked",
        "not_checked",
    ]
    assert fake.calls == ["s3.list_buckets"]


def test_detail_endpoint_invents_no_uptime_and_no_cloudwatch_status(client, monkeypatch):
    use_floci(monkeypatch, FakeFloci())
    body = client.get("/api/floci/health").json()
    assert body["floci_available"] is True
    assert body["cloudwatch"] == {"status": "not_checked"}
    assert "uptime" not in json.dumps(body)


def test_a_broken_database_is_not_reported_as_connected(client, monkeypatch):
    class BrokenSession:
        def execute(self, *_args, **_kwargs):
            raise RuntimeError("secret detail")

    use_floci(monkeypatch, FakeFloci())
    app.dependency_overrides[get_db] = BrokenSession
    response = client.get("/health/floci")
    assert response.json()["database"] == "unreachable"
    assert response.json()["status"] == "degraded"
    assert "secret detail" not in response.text


def read_stream(client, pack_id):
    text = client.get(f"/api/proofs/{pack_id}/stream").text.replace("\r\n", "\n")
    events = []
    for block in text.strip().split("\n\n"):
        fields = dict(line.split(": ", 1) for line in block.splitlines() if ": " in line)
        if "event" in fields:
            events.append((fields["event"], json.loads(fields["data"])))
    return events


def test_stream_reports_the_steps_it_ran_and_the_verifier_result(client):
    events = read_stream(client, PACK_ID)
    stages = [data for name, data in events if name == "stage"]
    assert [stage["stage"] for stage in stages] == proofs_sse.STAGES
    name, completed = events[-1]
    assert name == "completed"
    assert completed["conformance"] == "L0"
    assert completed["events_processed"] > 0
    assert stages[-1]["stage_hash"] == completed["proof_hash"]

    again = [data["stage_hash"] for name, data in read_stream(client, PACK_ID) if name == "stage"]
    assert again == [stage["stage_hash"] for stage in stages]


def test_stream_does_not_complete_without_events(client):
    assert [name for name, _ in read_stream(client, "no-such-pack")] == ["failed"]


def test_stream_does_not_complete_when_the_verifier_rejects_the_proof(client, monkeypatch):
    real_build = proofs_sse.PraxisProofBuilder.build

    def tampered(self, inputs, **kwargs):
        proof = real_build(self, inputs, **kwargs)
        proof["decision"]["priority_score"] = 0.01
        return proof

    monkeypatch.setattr(proofs_sse.PraxisProofBuilder, "build", tampered)
    names = [name for name, _ in read_stream(client, PACK_ID)]
    assert names[-1] == "failed"
    assert "completed" not in names


def test_stream_failure_does_not_reveal_the_exception(client, monkeypatch):
    def fail(*_args, **_kwargs):
        raise RuntimeError("secret detail")

    monkeypatch.setattr(proofs_sse.PraxisProofBuilder, "build", fail)
    events = read_stream(client, PACK_ID)
    assert events[-1][0] == "failed"
    assert "secret detail" not in json.dumps(events)


def test_registry_replay_bundle_is_marked_as_sample(client):
    from domain.scenarios import get_scenario_by_external_id

    from apps.api_gateway.services.replay_service import ReplayService

    scenario = get_scenario_by_external_id("INC-4821")
    bundle = ReplayService(None)._build_scenario_replay_bundle(scenario)
    assert bundle["sample"] is True
