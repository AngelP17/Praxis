# FieldLab Floci Proof

Praxis FieldLab uses Floci (a local AWS emulator) to prove the full operational workflow without touching production infrastructure.

## What Floci Provides

| AWS Service | Local Endpoint | Purpose |
|-------------|---------------|---------|
| SQS | `http://localhost:4566` | Event ingestion queues |
| S3 | `http://localhost:4566` | Raw event archive + audit artifacts |
| DynamoDB | `http://localhost:4566` | Operational state + replay index |
| EventBridge | `http://localhost:4566` | Workflow event routing |

## Proof Path

```mermaid
flowchart LR
    A[sample-events.jsonl] --> B[S3 praxis-raw-events]
    B --> C[SQS praxis-incident-events]
    C --> D[DynamoDB PraxisIncidentState]
    D --> E[EventBridge praxis-workflow-events]
    E --> F[S3 praxis-audit-artifacts]
    F --> G[praxis_proof.json]
```

## Commands

```bash
# Start FieldLab
make praxis-fieldlab-up

# Run proof-first demo
make praxis-proof

# Stop FieldLab
make praxis-fieldlab-down
```

## Verification

A valid proof must show:

1. Floci running on `:4566`
2. S3 buckets created
3. SQS queue created
4. DynamoDB state written
5. EventBridge event emitted
6. Proof generated with deterministic hash
7. Proof verified

## Current Status

`make proof` and CI run with `--strict-runtime`: the run fails if Floci is unavailable. Without that flag, `scripts/run_fieldlab_demo.py` falls back to simulated service calls when Docker is not running, and the evidence file says so. EventBridge delivery is not checked, only that the publish call was accepted.