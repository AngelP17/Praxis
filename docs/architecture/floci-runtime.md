# FieldLab Runtime Architecture (Floci)

Floci provides a local AWS emulation layer that mirrors production infrastructure without requiring AWS credentials.

```mermaid
flowchart TB
    subgraph External["External Signals"]
        OP["Operator / UI<br/>localhost:3000"]
        API["API Gateway<br/>FastAPI :8000"]
    end

    subgraph Floci["Floci Runtime — localhost:4566"]
        S3["S3<br/>Event archive + proof storage"]
        SQS["SQS<br/>Event ingestion queue"]
        DDB["DynamoDB<br/>Run state + incident state"]
        EB["EventBridge<br/>Workflow event bus"]
        CW["CloudWatch<br/>Metrics + alarms"]
        IAM["IAM<br/>Role enforcement"]
        Lambda["Lambda<br/>Proof compute"]
        DDBStreams["DynamoDB Streams<br/>Change capture"]
    end

    subgraph Compute["Praxis Compute"]
        ProofBuilder["PraxisProofBuilder"]
        DecisionEngine["PraxisDecisionEngine<br/>10-factor scoring"]
        OntologyCompiler["OntologyCompiler"]
        ROI["RoiCalculator"]
    end

    OP --> API
    API --> SQS
    API --> S3
    API --> DDB
    API --> EB
    API --> CW

    SQS --> ProofBuilder
    ProofBuilder --> DecisionEngine
    ProofBuilder --> OntologyCompiler
    ProofBuilder --> ROI

    DecisionEngine --> EB
    EB --> DDBStreams
    DDBStreams --> DDB
```

## Services Used

| Service | Port | Client | Primary Use |
|---------|------|--------|-------------|
| S3 | 4566 | `FlociEventSink` | Raw event archive, proof artifact storage |
| SQS | 4566 | `FlociEventSink` | Event ingestion, batch processing |
| DynamoDB | 4566 | `FlociStateStore` | Run state persistence, incident tracking |
| EventBridge | 4566 | `FlociWorkflowBus` | Workflow events (RunStarted, DecisionGenerated, ActionCaptured, ValueCaseReady) |
| CloudWatch | 4566 | `CloudWatchLogger` | Custom metrics, error tracking |
| Lambda | 4566 | `lambda_handler.py` | Serverless proof computation |
| IAM | 4566 | `IamRoleService` | Role-based access control |

## Quick Start

```bash
# Pull and run Floci
docker run -d --name floci \
  -p 4566:4566 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -u root \
  floci/floci:latest

# Verify health
python scripts/check_floci_runtime.py
```

`--endpoint URL` takes precedence over `$FLOCI_URL`; an unset or blank variable defaults to `http://localhost:4566`. If the health check fails, S3, SQS and DynamoDB are marked `[SKIP]` and the command exits 1. Each SDK probe has five-second connection and read timeouts and no retries.

`make proof` runs this check first and uses the same endpoint for the strict proof. If preflight fails, `artifacts/latest/fieldlab-verdict.json` records `FAIL` with `stage: preflight`; no solution-pack validation or strict proof runs.

## Health Check

`/health/floci` and `/api/floci/health` make one read-only call to each service on every request and report the result. A service that answered is `healthy`, one that failed is `unreachable`, and one that was not probed is `not_checked`. When the first call fails and nothing has answered yet, the rest are `not_checked`, because each would wait for the same timeout. CloudWatch has no probe, so it is always `not_checked`.

`/api/floci/health` with every service up:

```json
{
  "floci_available": true,
  "s3": { "status": "healthy" },
  "sqs": { "status": "healthy" },
  "dynamodb": { "status": "healthy" },
  "eventbridge": { "status": "healthy" },
  "cloudwatch": { "status": "not_checked" }
}
```

## Resilience

When Floci is unavailable, the system degrades gracefully:

- `FieldLabService` caches Floci availability (30s TTL)
- Falls back to in-memory stores (`_MEMORY_STORE`, `_MEMORY_ACTIONS`)
- All CRUD operations continue via memory fallback
- Floci metrics/logging is silently skipped (no request blocking)
