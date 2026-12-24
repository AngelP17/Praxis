"""Deterministic replay endpoint.

Provides:
    POST /api/proofs/{pack_id}/replay
    Re-runs the proof pipeline with the same inputs and compares hash_a == hash_b.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter

from apps.api_gateway.services.solution_pack_service import find_pack_dir

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/proofs", tags=["proofs-replay"])


@router.post("/{pack_id}/replay")
async def replay_determinism_check(pack_id: str):
    """Re-run proof generation and compare hashes for determinism verification."""
    import json

    pack_dir = find_pack_dir(pack_id)
    events_path = pack_dir / "sample-events.jsonl" if pack_dir else None

    if events_path is None or not events_path.is_file():
        return {"error": f"No sample events for pack {pack_id}", "equal": False}

    events = [
        json.loads(line) for line in events_path.read_text().strip().splitlines() if line.strip()
    ]

    try:
        from astraea.praxis import PraxisProofBuilder, ProofInputs

        builder = PraxisProofBuilder()
        inputs = ProofInputs(
            solution_pack=pack_id,
            events=events,
            run_id=f"fieldlab_run_replay_{pack_id}",
        )

        proof_a = builder.build(inputs)
        proof_b = builder.build(inputs)

        return {
            "equal": proof_a["proof_hash"] == proof_b["proof_hash"],
            "hash_a": proof_a["proof_hash"],
            "hash_b": proof_b["proof_hash"],
            "pack_id": pack_id,
            "events": len(events),
        }
    except Exception:
        logger.exception("Deterministic replay failed")
        return {"error": "Replay failed", "equal": False}
