import json
import sys
from pathlib import Path

import pytest

from astraea.praxis import (
    PraxisProofBuilder,
    PraxisProofVerifier,
    ProofInputs,
    generate_signing_key,
    sign_proof,
)

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "packages" / "cli" / "praxis_verify"))

from praxis_verify.cli import main, verify_proof  # noqa: E402


def test_core_and_independent_cli_agree_on_l0_proof():
    events_path = ROOT / "solution-packs" / "manufacturing-printer-gpo" / "sample-events.jsonl"
    events = [json.loads(line) for line in events_path.read_text().splitlines() if line.strip()]
    proof = PraxisProofBuilder().build(
        ProofInputs(solution_pack="manufacturing-printer-gpo", events=events)
    )

    core = PraxisProofVerifier(level="L0").verify(proof)
    cli = verify_proof(proof, level="L0")

    assert cli.valid == core.valid
    assert cli.conformance == core.conformance
    assert cli.proof_hash == core.proof_hash


@pytest.fixture
def signed_fixture():
    proof_path = ROOT / "solution-packs/manufacturing-printer-gpo/expected-output/proof.json"
    proof = json.loads(proof_path.read_text(encoding="utf-8"))
    signer = generate_signing_key("test-signer")
    return sign_proof(proof, signer), signer


@pytest.mark.parametrize("trust_case", ["matching", "absent", "different-id", "different-key"])
def test_l1_requires_out_of_band_signer_match(signed_fixture, trust_case):
    proof, signer = signed_fixture
    trust = {
        "matching": {signer.kid: signer.public_hex},
        "absent": {},
        "different-id": {"another-signer": signer.public_hex},
        "different-key": {signer.kid: generate_signing_key().public_hex},
    }[trust_case]

    core = PraxisProofVerifier(level="L1", trusted_signers=trust).verify(proof)
    cli = verify_proof(proof, level="L1", trusted_signers=trust)

    assert cli.valid == core.valid == (trust_case == "matching")
    assert cli.conformance == core.conformance
    assert cli.proof_hash == core.proof_hash == proof["proof_hash"]


def test_cli_uses_explicit_trust_file(tmp_path, monkeypatch, signed_fixture):
    proof, signer = signed_fixture
    proof_file = tmp_path / "proof.json"
    trust_file = tmp_path / "trusted-signers.json"
    proof_file.write_text(json.dumps(proof), encoding="utf-8")
    trust_file.write_text(json.dumps({signer.kid: signer.public_hex}), encoding="utf-8")
    base = ["praxis-verify", str(proof_file), "--level", "L1", "--quiet"]

    monkeypatch.setattr(sys, "argv", base)
    assert main() == 1

    monkeypatch.setattr(sys, "argv", [*base, "--trusted-signers", str(trust_file)])
    assert main() == 0

    trust_file.write_text("[]", encoding="utf-8")
    assert main() == 1


def test_malformed_proof_is_invalid_not_an_exception():
    proof = {"evidence": None}

    assert not PraxisProofVerifier().verify(proof).valid
    assert not verify_proof(proof).valid
