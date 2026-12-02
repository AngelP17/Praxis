from typing import Any, Literal

from fastapi import APIRouter, Depends, Query

from apps.api_gateway.deps import get_db
from apps.api_gateway.schemas.proof import (
    ProofCreateRequest,
    ProofResponse,
    ProofVerificationResponse,
)
from apps.api_gateway.services.cache import cache_response
from apps.api_gateway.services.proof_service import ProofService

_GET_DB_DEPENDENCY = Depends(get_db)

router = APIRouter()


@router.post("", response_model=ProofResponse)
def create_proof(body: ProofCreateRequest, db=_GET_DB_DEPENDENCY):
    svc = ProofService(db)
    return svc.build_proof(body.model_dump())


@router.get("/{pack_id}", response_model=ProofResponse)
@cache_response(ttl_seconds=300)
def get_pack_proof(pack_id: str, db=_GET_DB_DEPENDENCY):
    svc = ProofService(db)
    return svc.get_pack_proof(pack_id)


@router.post("/verify", response_model=ProofVerificationResponse)
def verify_proof(
    proof: dict[str, Any],
    level: Literal["L0", "L1", "L2"] = Query(default="L0"),
    db=_GET_DB_DEPENDENCY,
):
    svc = ProofService(db)
    return svc.verify_proof(proof, level=level)
