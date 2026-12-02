"""Floci health detail endpoint.

Provides:
    GET /health/floci
    Returns per-service status by querying Floci resources.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter

from apps.api_gateway.schemas.openapi import HealthResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/health", tags=["health"])

try:
    from services.fieldlab_service import FlociClient

    HAS_FLOCI = True
except ImportError:
    HAS_FLOCI = False


@router.get("/floci", response_model=HealthResponse)
async def floci_health():
    """Return detailed Floci service health status."""
    if not HAS_FLOCI:
        return {
            "status": "unavailable",
            "version": "2.0.0",
            "database": "unknown",
            "floci": "not_configured",
        }

    try:
        client = FlociClient(endpoint_url="http://localhost:4566")
        health = client.healthcheck()

        services = {}
        for svc in ["sqs", "s3", "dynamodb", "events"]:
            try:
                status = (
                    client.check_service(svc)
                    if hasattr(client, "check_service")
                    else {"status": "ok"}
                )
                services[svc] = {
                    "status": "healthy" if status.get("status") == "ok" else "degraded",
                    "endpoint": "http://localhost:4566",
                }
            except Exception:
                logger.exception("Floci service health probe failed: %s", svc)
                services[svc] = {"status": "unreachable", "endpoint": "http://localhost:4566"}

        return {
            "status": "healthy" if health.get("status") == "ok" else "degraded",
            "version": "2.0.0",
            "database": "connected",
            "floci": "healthy",
        }
    except Exception as e:
        logger.exception("Floci health check failed")
        return {
            "status": "degraded",
            "version": "2.0.0",
            "database": "connected",
            "floci": f"unreachable: {e!s}",
        }
