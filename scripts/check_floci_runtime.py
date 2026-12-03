#!/usr/bin/env python3
"""Check if Floci local AWS runtime is healthy and responsive (boto3-based, no aws CLI needed)."""

import argparse
import os
import sys
import urllib.request

DEFAULT_FLOCI_URL = "http://localhost:4566"
# Overridable with the FLOCI_URL environment variable or --endpoint.
FLOCI_URL = os.environ.get("FLOCI_URL", DEFAULT_FLOCI_URL)
REGION = "us-east-1"
DUMMY_CREDS = {"aws_access_key_id": "test", "aws_secret_access_key": "test"}


def check_health(url: str | None = None) -> bool:
    """Return True if Floci responds with HTTP 200 on its health endpoint."""
    base = (url or FLOCI_URL).rstrip("/")
    try:
        req = urllib.request.Request(f"{base}/_floci/health", method="GET")
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status == 200
    except Exception:
        return False


def check_s3(url: str | None = None) -> tuple[bool, str]:
    try:
        import boto3
        s3 = boto3.client("s3", endpoint_url=url or FLOCI_URL, region_name=REGION, **DUMMY_CREDS)
        s3.list_buckets()
        return True, "ok"
    except Exception as exc:
        return False, str(exc)


def check_sqs(url: str | None = None) -> tuple[bool, str]:
    try:
        import boto3
        sqs = boto3.client("sqs", endpoint_url=url or FLOCI_URL, region_name=REGION, **DUMMY_CREDS)
        sqs.list_queues()
        return True, "ok"
    except Exception as exc:
        return False, str(exc)


def check_dynamodb(url: str | None = None) -> tuple[bool, str]:
    try:
        import boto3
        ddb = boto3.client("dynamodb", endpoint_url=url or FLOCI_URL, region_name=REGION, **DUMMY_CREDS)
        ddb.list_tables()
        return True, "ok"
    except Exception as exc:
        return False, str(exc)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--endpoint",
        default=FLOCI_URL,
        help=f"Floci endpoint URL (default: $FLOCI_URL or {DEFAULT_FLOCI_URL})",
    )
    url = parser.parse_args(argv).endpoint

    checks: list[tuple[str, bool, str]] = []

    healthy = check_health(url)
    checks.append((f"Floci health endpoint ({url})", healthy, "" if healthy else "not reachable"))

    if healthy:
        for label, check in (
            ("S3 list buckets", check_s3),
            ("SQS list queues", check_sqs),
            ("DynamoDB list tables", check_dynamodb),
        ):
            ok, msg = check(url)
            checks.append((label, ok, msg if not ok else ""))
    else:
        # Skip the boto3 calls: they would only time out against an endpoint that is down.
        checks.append(("S3, SQS, DynamoDB", False, "skipped, endpoint not reachable"))

    print("=" * 50)
    print("Floci Runtime Check Report")
    print("=" * 50)

    all_pass = True
    for name, result, detail in checks:
        status = "PASS" if result else "FAIL"
        if not result:
            all_pass = False
        suffix = f"  ({detail})" if detail else ""
        print(f"  [{status}] {name}{suffix}")

    print("=" * 50)
    if all_pass:
        print("RESULT: ALL CHECKS PASSED")
        return 0
    print("RESULT: SOME CHECKS FAILED")
    print("Start the local runtime with `make praxis-fieldlab-up`, or point --endpoint / $FLOCI_URL at it.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
