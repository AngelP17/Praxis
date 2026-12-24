"""The replay endpoint, the pack lookup behind it, and what errors reveal."""
import pytest
from fastapi.testclient import TestClient

from apps.api_gateway.main import app
from apps.api_gateway.routes import health
from apps.api_gateway.services import solution_pack_service
from apps.api_gateway.services.auth_service import AuthService
from apps.api_gateway.services.proof_service import ProofService
from apps.api_gateway.services.value_case_service import _load_pack_context

PACK_ID = "manufacturing-printer-gpo"


@pytest.fixture
def client():
    return TestClient(app)


def test_replay_rebuilds_the_proof_twice(client):
    body = client.post(f"/api/proofs/{PACK_ID}/replay").json()
    assert body["equal"] is True
    assert body["hash_a"].startswith("sha256:")
    assert body["events"] > 0


@pytest.mark.parametrize("pack_id", ["no-such-pack", "%2e%2e", "%2e%2e%2foutside"])
def test_replay_rejects_ids_that_are_not_installed_packs(client, pack_id):
    response = client.post(f"/api/proofs/{pack_id}/replay")
    assert response.status_code == 404 or response.json()["equal"] is False


def test_pack_ids_cannot_leave_the_packs_directory(tmp_path, monkeypatch):
    packs = tmp_path / "solution-packs"
    (packs / "inside").mkdir(parents=True)
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "sample-events.jsonl").write_text('{"id": "outside"}\n')
    (outside / "customer-context.md").write_text("outside")
    (outside / "scenario.yaml").write_text("name: outside\n")
    monkeypatch.setattr(solution_pack_service, "SOLUTION_PACKS_DIR", packs)

    assert solution_pack_service.find_pack_dir("inside") == packs / "inside"
    for pack_id in ("../outside", str(outside), "..", ".", ""):
        assert solution_pack_service.find_pack_dir(pack_id) is None
        assert ProofService(None)._load_pack_events(pack_id) == []
        assert ProofService(None)._load_customer_context(pack_id) == ""
        assert _load_pack_context(pack_id) == ({}, {})


def test_replay_failure_does_not_reveal_the_exception(client, monkeypatch):
    def fail(*_args, **_kwargs):
        raise RuntimeError("secret detail")

    monkeypatch.setattr("astraea.praxis.PraxisProofBuilder.build", fail)
    response = client.post(f"/api/proofs/{PACK_ID}/replay")
    assert response.json() == {"error": "Replay failed", "equal": False}


def test_floci_health_failure_does_not_reveal_the_exception(client, monkeypatch):
    class Broken:
        def __init__(self, **_kwargs):
            raise RuntimeError("secret detail")

    monkeypatch.setattr(health, "HAS_FLOCI", True)
    monkeypatch.setattr(health, "FlociClient", Broken, raising=False)
    response = client.get("/health/floci")
    assert response.json()["floci"] == "unreachable"
    assert "secret detail" not in response.text


def test_only_bcrypt_password_hashes_are_accepted():
    import hashlib

    service = AuthService()
    assert service._verify_password("pw", service._hash_password("pw"))
    assert not service._verify_password("pw", hashlib.sha256(b"pw").hexdigest())
