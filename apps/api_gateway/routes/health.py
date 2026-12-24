"""Floci health detail endpoint.

Provides:
    GET /health/floci
    Probes the database and each Floci service, and reports what answered.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from apps.api_gateway.deps import get_db
from apps.api_gateway.schemas.openapi import HealthResponse
from apps.api_gateway.services.floci_health import (
    build_floci_client,
    overall_status,
    probe_floci_services,
)

logger = logging.getLogger(__name__)

_GET_DB_DEPENDENCY = Depends(get_db)

router = APIRouter(prefix="/health", tags=["health"])


def _database_status(db: Session) -> str:
    try:
        db.execute(text("SELECT 1"))
        return "connected"
    except Exception:
        logger.exception("Database health probe failed")
        return "unreachable"


@router.get("/floci", response_model=HealthResponse)
def floci_health(db: Session = _GET_DB_DEPENDENCY):
    """Return the measured status of the database and of each Floci service."""
    services: dict[str, dict[str, str]] = {}
    try:
        services = probe_floci_services(build_floci_client())
        floci = overall_status(services)
    except Exception:
        logger.exception("Floci health check failed")
        floci = "unreachable"

    database = _database_status(db)
    return {
        "status": "healthy" if floci == "healthy" and database == "connected" else "degraded",
        "version": "2.0.0",
        "database": database,
        "floci": floci,
        "services": services,
    }
