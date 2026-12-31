"""The published proof table must match the committed proof objects."""

import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
PROOFS = sorted((ROOT / "benchmarks" / "results").glob("*/praxis_proof.json"))
GALLERY = (ROOT / "docs" / "proofs" / "README.md").read_text(encoding="utf-8")


def test_every_pack_has_a_committed_proof():
    packs = {path.parent.name for path in (ROOT / "solution-packs").glob("*/scenario.yaml")}
    assert packs == {path.parent.name for path in PROOFS}


@pytest.mark.parametrize("path", PROOFS, ids=lambda path: path.parent.name)
def test_gallery_row_matches_the_proof(path):
    proof = json.loads(path.read_text(encoding="utf-8"))
    row = next(line for line in GALLERY.splitlines() if f"`{proof['solution_pack']}`" in line)
    for value in (
        proof["evidence"]["raw_events"],
        proof["decision"]["priority_score"],
        proof["evidence"]["evidence_trust"],
        f"`{proof['proof_hash']}`",
    ):
        assert f"| {value} |" in row


def test_demo_verify_command_checks_the_proof_on_screen():
    """The command is pasted into a fresh clone, so its file must be committed."""
    source = (ROOT / "apps/web/src/lib/verify-command.ts").read_text(encoding="utf-8")
    template = re.search(r"praxis-verify (\S+\$\{packId\}\S+)", source).group(1)
    shown = json.loads(
        (ROOT / "apps/web/src/lib/generated/proofs.generated.json").read_text(encoding="utf-8")
    )
    assert shown
    for pack_id, proof in shown.items():
        path = template.replace("${packId}", pack_id)
        tracked = subprocess.run(
            ["git", "ls-files", "--error-unmatch", path], cwd=ROOT, capture_output=True, check=False
        )
        assert tracked.returncode == 0, f"{path} is not committed"
        assert json.loads((ROOT / path).read_text(encoding="utf-8"))["proof_hash"] == proof["proof_hash"]


def test_no_invented_hashes_in_proof_pages():
    result = subprocess.run(
        [sys.executable, "scripts/check_no_fake_proof_hashes.py"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stdout
