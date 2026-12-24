"""Floci health check route: exposes the probed Floci status via the API."""

import logging

from fastapi import APIRouter

from apps.api_gateway.services.floci_health import (
    build_floci_client,
    overall_status,
    probe_floci_services,
)

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/api/floci/health")
def floci_health():
    """Return the probed status of each Floci service. CloudWatch has no probe."""
    try:
        services = probe_floci_services(build_floci_client())
    except Exception:
        logger.exception("Floci health check failed")
        services = {}

    def status(name: str) -> dict[str, str]:
        return {"status": services.get(name, {}).get("status", "not_checked")}

    return {
        "floci_available": overall_status(services) == "healthy",
        "s3": status("s3"),
        "sqs": status("sqs"),
        "dynamodb": status("dynamodb"),
        "eventbridge": status("events"),
        "cloudwatch": {"status": "not_checked"},
    }
