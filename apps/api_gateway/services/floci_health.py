"""Probe each Floci service with a real read, so health is measured, not assumed."""

from __future__ import annotations

import logging
from collections.abc import Callable
from typing import Any

from botocore.exceptions import BotoCoreError, ClientError
from pipelines.fieldlab.floci_client import FlociClient

from apps.api_gateway.config import settings

logger = logging.getLogger(__name__)

# One read-only call per service that FieldLab uses.
SERVICE_PROBES: dict[str, Callable[[Any], Any]] = {
    "s3": lambda client: client.s3.list_buckets(),
    "sqs": lambda client: client.sqs.list_queues(),
    "dynamodb": lambda client: client.dynamodb.list_tables(),
    "events": lambda client: client.events.list_event_buses(),
}


def build_floci_client() -> FlociClient:
    return FlociClient(
        endpoint_url=settings.FLOCI_ENDPOINT,
        region=settings.AWS_REGION,
        access_key_id=settings.AWS_ACCESS_KEY_ID,
        secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
    )


def probe_floci_services(client: Any) -> dict[str, dict[str, str]]:
    """Return each service's status: healthy, unreachable, or not_checked.

    When the first probe fails the rest are not_checked, because every call
    would wait for the same connection timeout.
    """
    services: dict[str, dict[str, str]] = {}
    failed = False
    for name, probe in SERVICE_PROBES.items():
        if failed and not any(item["status"] == "healthy" for item in services.values()):
            services[name] = {"status": "not_checked", "endpoint": client.endpoint_url}
            continue
        try:
            probe(client)
            status = "healthy"
        except (BotoCoreError, ClientError) as exc:
            logger.warning("Floci probe failed: %s (%s)", name, type(exc).__name__)
            status = "unreachable"
            failed = True
        services[name] = {"status": status, "endpoint": client.endpoint_url}
    return services


def overall_status(services: dict[str, dict[str, str]]) -> str:
    """healthy when every probe passed, unreachable when none did, else degraded."""
    healthy = sum(item["status"] == "healthy" for item in services.values())
    if services and healthy == len(services):
        return "healthy"
    return "degraded" if healthy else "unreachable"
