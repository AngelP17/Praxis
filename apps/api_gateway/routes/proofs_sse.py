"""SSE streaming endpoint for proof generation.

Provides:
    GET /api/proofs/{pack_id}/stream
    Builds a proof in this process and emits one event as each step finishes:
    events.load -> proof.build -> proof.hash -> proof.verify

Nothing here writes to Floci. The FieldLab run endpoints do that.
"""

from __future__ import annotations

import json
import logging
import sys
import time
from pathlib import Path

from fastapi import APIRouter
from fastapi.concurrency import run_in_threadpool
from sse_starlette.sse import EventSourceResponse

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "packages" / "astraea-core"))

from astraea.praxis import PraxisProofBuilder, PraxisProofVerifier, ProofInputs
from astraea.praxis.proof_hash import proof_hash, sha256_digest

from apps.api_gateway.services.solution_pack_service import find_pack_dir

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/proofs", tags=["proofs-sse"])

STAGE_LABELS: dict[str, str] = {
    "events.load": "Loaded the pack's sample events",
    "proof.build": "Scored the decision and built the proof",
    "proof.hash": "Recomputed the canonical proof hash",
    "proof.verify": "Ran the L0 verifier",
}
STAGES = list(STAGE_LABELS)


def _load_events(pack_id: str) -> list[dict]:
    pack_dir = find_pack_dir(pack_id)
    events_path = pack_dir / "sample-events.jsonl" if pack_dir else None
    if events_path is None or not events_path.is_file():
        return []
    return [json.loads(line) for line in events_path.read_text().splitlines() if line.strip()]


def _event(name: str, payload: dict) -> dict:
    return {"event": name, "data": json.dumps(payload)}


async def generate_proof_events(pack_id: str):
    """Yield one event per finished step; stage_hash is the digest of its output."""
    run_id = f"fieldlab_run_sse_{pack_id}"

    def stage(name: str, stage_hash: str) -> dict:
        index = STAGES.index(name)
        return _event(
            "stage",
            {
                "stage": name,
                "label": STAGE_LABELS[name],
                "index": index,
                "total": len(STAGES),
                "progress": (index + 1) / len(STAGES),
                "run_id": run_id,
                "stage_hash": stage_hash,
                "timestamp": int(time.time() * 1000),
            },
        )

    try:
        events = await run_in_threadpool(_load_events, pack_id)
        if not events:
            yield _event("failed", {"run_id": run_id, "error": "No events for this pack"})
            return
        yield stage("events.load", sha256_digest(events))

        proof = await run_in_threadpool(
            lambda: PraxisProofBuilder().build(
                ProofInputs(solution_pack=pack_id, events=events, run_id=run_id)
            )
        )
        yield stage("proof.build", sha256_digest(proof["decision"]))
        yield stage("proof.hash", await run_in_threadpool(proof_hash, proof))

        result = await run_in_threadpool(PraxisProofVerifier(level="L0").verify, proof)
        if not result.valid:
            yield _event("failed", {"run_id": run_id, "error": "The proof failed L0 verification"})
            return
        yield stage("proof.verify", result.proof_hash)
    except Exception:
        logger.exception("Proof stream failed for %s", pack_id)
        yield _event("failed", {"run_id": run_id, "error": "Proof generation failed"})
        return

    yield _event(
        "completed",
        {
            "run_id": run_id,
            "solution_pack": pack_id,
            "proof_hash": proof["proof_hash"],
            "conformance": result.conformance,
            "events_processed": proof["evidence"]["raw_events"],
            "ontology_objects": proof["ontology"]["objects_created"],
            "priority_score": proof["decision"]["priority_score"],
            "evidence_trust": proof["evidence"]["evidence_trust"],
            "estimated_value": proof["value_case"]["estimated_annual_value"],
            "download_url": f"/api/proofs/{pack_id}",
            "verify_command": "python scripts/verify_praxis_proof.py artifacts/latest/praxis_proof.json --level L0",
        },
    )


@router.get("/{pack_id}/stream")
async def stream_proof(pack_id: str):
    """Stream proof generation events via SSE."""
    return EventSourceResponse(generate_proof_events(pack_id))
