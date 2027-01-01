# Praxis

[![CI](https://github.com/AngelP17/praxis/actions/workflows/ci.yml/badge.svg)](https://github.com/AngelP17/praxis/actions)
[![FieldLab Proof](https://github.com/AngelP17/praxis/actions/workflows/fieldlab-proof.yml/badge.svg)](https://github.com/AngelP17/praxis/actions/workflows/fieldlab-proof.yml)
[![Determinism Gate](https://img.shields.io/badge/determinism-gated-brightgreen)](DETERMINISM.md)
[![PPP v0.1](https://img.shields.io/badge/protocol-ppp_v0.1-715bff)](docs/spec/praxis-proof-protocol.md)

**Rule-based incident decisions that leave a tamper-evident proof you can check offline.**

🔗 **Live Demo:** https://praxis-web-eight.vercel.app

### What each badge proves

| Badge | What it verifies |
|-------|------------------|
| **CI** | TypeScript typecheck, Ruff lint, pytest unit/integration, Next.js build, GPT-taste design gate (0 warnings), dependency audits, secret scan, and a Docker Compose boot that signs in, records a decision on Postgres and replays it through the web app, also after a database upgrade. The Playwright smoke tests run locally only. CodeQL and Scorecard are separate workflows |
| **FieldLab Proof** | Strict Floci-backed fixture consumption (SQS), archival/state readback (S3/DynamoDB), EventBridge publish acknowledgements, L0 proof verification, and cross-process deterministic fixture replay |
| **Determinism Gate** | Bit-identical replay hashes across runs; any tampering changes the SHA-256 proof hash |
| **PPP v0.1** | Links to the Praxis Proof Protocol, the proof format defined in this repo. It is a label, not a check |

Praxis is a public proof demo and local FieldLab verification system, with a backend path that still requires explicit production hardening. The [proof gallery](docs/proofs/README.md) lists the real hash for each pack. The verified paths today are the frontend-only public demo (`NEXT_PUBLIC_DEMO_MODE=1`), the local FieldLab proof (`make praxis-proof`), and a recorded Docker Compose production proof in `docs/verification/2026-05-19-docker-compose-production-proof.md`. The Compose backend is the recommended self-hosted target, but current `main` verification and environment-specific secrets/origins must be checked before public production use.

Praxis turns operational signals (tickets, alerts, telemetry) into a scored decision, waits for a person to approve it, and writes a proof object that binds the evidence, decision, action and replay data under one SHA-256 hash. The proof format is the **Praxis Proof Protocol**, a draft spec written for this project. No other implementation of it exists yet.

### What it is not

- **No trained model.** Scoring is a fixed weighted formula in `packages/astraea-core/astraea/praxis/praxis_decision_engine.py` and `packages/astraea-core/astraea/praxis_decision.py`. The same input gives the same score.
- **No real customer data.** The four solution packs, their events and the approvals are synthetic. Annual values are illustrative results of assumed inputs in each pack's `roi-model.yaml`.
- **No learning from feedback.** Operator feedback is stored and shown in a calibration trace. It does not change later scores.
- **Sample platform figures.** `/platform` shows fixed example SLO numbers, not measurements from a cluster.
- **Not deployed as a production backend.** The public demo is frontend only.

> **Verify an L0 proof from a clean checkout (no PyPI install):**
> ```bash
> uvx --from ./packages/cli/praxis_verify praxis-verify artifacts/latest/praxis_proof.json
> ```

### Reproduce the FieldLab proof

With the [development dependencies](CONTRIBUTING.md) installed, start Floci
with `docker compose -f infrastructure/floci/docker-compose.yml up -d`.
Run `make proof` to verify the strict runtime and the fixture hashes. The
command reports its verdict in `artifacts/latest/fieldlab-verdict.json`.
See the [claims file](docs/CLAIMS.md) for the scope of each check.

### Key Artifacts

| Artifact | Description |
|----------|-------------|
| [PPP Spec v0.1](docs/spec/praxis-proof-protocol.md) | Draft v0.1 of the proof format |
| [Proof Schema](docs/spec/proof-object.schema.json) | JSON Schema for conformant proof objects |
| [Whitepaper](docs/whitepaper/praxis-proof-protocol.md) | Technical whitepaper: threat model, design, limits |
| [DETERMINISM.md](DETERMINISM.md) | Bit-deterministic proof guarantees |
| [Source verifier CLI](packages/cli/praxis_verify/) | Local L0 integrity verification; compare the reported proof hash with an independently trusted value |

## Verified Runtime

The full Floci-backed FieldLab path is verified on every push via `.github/workflows/fieldlab-proof.yml`:

```
Floci start -> health check -> demo run -> proof emit -> L0 verify -> determinism re-run -> Sigstore signing (CI, main only)
```

[View latest CI run](https://github.com/AngelP17/praxis/actions/workflows/fieldlab-proof.yml)

The web app also ships a Next.js `app/api` bridge for frontend stability. In local development it proxies the web UI to the FastAPI gateway; on Vercel it serves fixed sample payloads for proofs, solution packs, Floci health, replay checks, and pipeline streaming so the public demo remains navigable when the backend is not deployed beside the frontend. Every sample response carries the header `x-praxis-data: sample`, and each page that uses one shows a "Sample data" banner. When a backend is configured and fails, the pages show the failure instead of samples.

## Release Modes

Praxis currently has two verified release modes and one functional-enough backend path:

- **Frontend-only public demo**: verified. Deploy the Next.js app with `NEXT_PUBLIC_DEMO_MODE=1` and the flagship surfaces run on labeled sample data. Nothing is replayed, verified or probed in this mode, and the pages say so. This is the recommended public showcase path.
- **Local FieldLab proof**: verified. Run `make praxis-proof` after `make praxis-fieldlab-up` to produce a deterministic, auditable proof artifact. This is the recommended technical credibility path.
- **Docker Compose self-hosted**: functional, with [known gaps](#known-gaps-when-self-hosted). CI boots it, signs in, records a decision on Postgres and replays it to the same hash. An earlier proof is recorded in `docs/verification/2026-05-19-docker-compose-production-proof.md`. The repo ships `docker-compose.yml` + `docker-compose.prod.yml` for running the full backend stack. The API gateway enforces production safety at boot, and `.github/workflows/ci.yml` includes a Compose production-proof job. See [Deployment Guide](docs/architecture/deployment-guide.md) for setup steps, and [Public Launch Checklist](docs/release/public-launch-checklist.md) for remaining hardening items.

Before a real public production launch:

- Replace `SECRET_KEY` with a strong runtime secret
- Set `ALLOWED_ORIGINS` to the real public frontend domains
- Replace or rotate demo credentials in `users.json`
- Validate the chosen backend hosting path

See [docs/release/public-launch-checklist.md](docs/release/public-launch-checklist.md) and [docs/architecture/deployment-guide.md](docs/architecture/deployment-guide.md).

## Prove Praxis Works

The proof path loads the manufacturing solution pack, sends its sample events through the Floci-backed FieldLab, compiles an operational ontology, generates a decision with its proof, records a simulated human approval, and writes an illustrative value case.

```bash
make install
make praxis-fieldlab-up
make praxis-flagship-proof
make praxis-fieldlab-down
```

The proof path emits the `artifacts/latest/praxis_proof.json` proof object and the `artifacts/latest/proof-summary.md` executive summary.

## Operational-Resilience Spine

Praxis now also supports a concrete event-driven resilience slice on the existing API path:

```bash
make praxis-seed-graph
make dev-api
make praxis-printer-slice
```

That path emits a `printer.offline` CloudEvent, stores it in `operational_events`, resolves the asset dependency graph, computes a deterministic Astraea decision, writes `decision_records`, records human feedback through the existing approval endpoints, persists a durable outbox row, and replays the decision by recomputing the canonical hash.

See [docs/praxis/printer-offline-slice.md](docs/praxis/printer-offline-slice.md) for the exact commands and proof steps.

## Deterministic Scenario Benchmarks

`make praxis-scenario-benchmark` evaluates each registered scenario twice and compares the replay hash and the decision. The table is its output after `make praxis-seed-graph`:


The frontend fallback artifact at `apps/web/src/lib/generated/scenarios.generated.json` is generated from the Python registry with `make praxis-sync-frontend-scenarios`.

| Scenario | Event Type | Computed risk | Computed priority | Deterministic | Assumed annual value |
|----------|-----------|------|---:|:---:|-------:|
| Printer GPO Drift | com.praxis.asset.printer.offline | high | 0.6629 | True | $38,400 |
| Network Edge Failover | com.praxis.infra.wan.offline | medium | 0.4729 | True | $47,100 |
| Identity Onboarding Drift | com.praxis.identity.ad.gpo_drift | medium | 0.4729 | True | $64,800 |
| Database Replication Lag | com.praxis.database.replication.lag | medium | 0.4729 | True | $110,000 |

The printer scenario scores higher because the seeded asset graph gives it critical dependents. Without the seeded graph all four score 0.4729, since they share the same severity. The web demo shows different, fixed priorities (85 to 92) from the scenario registry. The annual values are assumptions typed into the registry.

Run a single scenario with `make praxis-run-scenario SCENARIO=printer-offline`, all with `make praxis-run-all-scenarios`, or benchmark all with `make praxis-scenario-benchmark`. Sync scenarios to the frontend artifact with `make praxis-sync-frontend-scenarios`.

---

## Screenshots

The committed screenshots below were refreshed from a local production Next.js build with `NEXT_PUBLIC_DEMO_MODE=1`. Regenerate them with:

```bash
NEXT_PUBLIC_DEMO_MODE=1 pnpm web:build
PORT=3200 NEXT_PUBLIC_DEMO_MODE=1 pnpm --filter praxis-web start --hostname 127.0.0.1 --port 3200
BASE_URL=http://127.0.0.1:3200 NEXT_PUBLIC_DEMO_MODE=1 node scripts/capture-praxis-screenshots.mjs
BASE_URL=http://127.0.0.1:3200 NEXT_PUBLIC_DEMO_MODE=1 node scripts/capture-all-screenshots.mjs
BASE_URL=http://127.0.0.1:3200 NEXT_PUBLIC_DEMO_MODE=1 node scripts/capture-demo-screenshots.mjs
BASE_URL=http://127.0.0.1:3200 NEXT_PUBLIC_DEMO_MODE=1 node scripts/capture-readme-screenshots.mjs
```

| Landing | Field Workbench | Proof Object |
|---------|----------------|--------------|
| ![Landing](screenshots/praxis/01-praxis-landing.png) | ![Field Workbench](screenshots/praxis/02-field-workbench.png) | ![Proof Object](screenshots/praxis/03-proof-object.png) |

| Executive Readout | Solution Packs | Command Center |
|-------------------|----------------|----------------|
| ![Executive Readout](screenshots/praxis/04-executive-readout.png) | ![Solution Packs](screenshots/praxis/05-solution-packs.png) | ![Command Center](screenshots/praxis/08-command-center.png) |

| Ontology | Value Case | Console | Dashboard |
|----------|-----------|---------|-----------|
| ![Ontology](screenshots/praxis/06-ontology.png) | ![Value Case](screenshots/praxis/07-value-case.png) | ![Console](screenshots/praxis/09-console.png) | ![Dashboard](screenshots/praxis/10-dashboard.png) |

---

## Why Praxis Exists

Enterprises do not fail because they lack dashboards.

They fail because operational knowledge, data, decisions, ownership, and actions are fragmented across tickets, spreadsheets, ERP systems, machine telemetry, tribal knowledge, and vendors.

Praxis turns that fragmentation into a deployable decision graph:

```
Customer data -> Operational ontology -> Decision engine -> Human action -> Audit trail -> Value proof -> Expansion roadmap
```

Dashboards show state. **Praxis drives operational decisions.**

---

## What Praxis Does

1. Ingest messy customer signals (tickets, telemetry, alerts, operator notes)
2. Compile an operational ontology (objects, links, actions, metrics)
3. Simulate the customer workflow locally through **Praxis FieldLab** (Floci-backed AWS emulation)
4. Score decisions with fixed, readable rules and hold actions for human approval
5. Produce replayable audit artifacts with a tamper-evident hash
6. Fill in an illustrative value case, deployment plan, and executive readout

---

## Full Stack Architecture Chain

```
User
  ↓
Next.js / React UI (apps/web/src/app/)
  ↓
Next.js API Route Handlers / Typed API Client (apps/web/src/app/api/, apps/web/src/lib/api.ts)
  ↓
FastAPI Gateway (apps/api_gateway/routes/)
  ↓
Decision Service + Platform Service (services/decision-service/, services/platform-service/)
  ↓
PostgreSQL / Event Store / Proof Objects (infrastructure/db/models/)
  ↓
Dashboard + Audit Export (apps/web/src/app/dashboard/, apps/web/src/app/audit/)

CI/CD: GitHub Actions → Typecheck → Lint → Test → Build → Docker Compose Proof
Deployment: Vercel frontend + Docker Compose backend path
```

---

## Full Stack Coverage

Praxis covers a complete full-stack product workflow:

- **Frontend**: Next.js 16, React 19, Tailwind v4, GSAP, Zustand, Recharts: dashboard UI, scenario workbench, proof viewer
- **Backend**: FastAPI API gateway, Python decision service (Astraea), platform service: typed APIs, validation, orchestration
- **Data**: Operational events, decision records, proof objects, deterministic replay artifacts, audit log, persisted via SQLAlchemy/PostgreSQL (Docker Compose) or SQLite (local demo)
- **DevOps**: Docker Compose (prod + local), GitHub Actions CI (typecheck, lint, unit, integration, build, Compose and FieldLab proof), Vercel frontend deploy
- **Product**: Manufacturing operations workflow from raw incident signal → structured event → decision engine → human approval → audit-ready proof → executive value case

---

## Public Demo vs Full Stack Runtime

The public Vercel deployment is optimized as a deterministic showcase (`NEXT_PUBLIC_DEMO_MODE=1`). The full-stack runtime is available locally through Docker Compose and includes the API gateway, decision service, platform service, and proof workflow.

**Frontend-only demo (no backend required):**
```bash
# Deploy to Vercel with:
NEXT_PUBLIC_DEMO_MODE=1
```

**Full stack locally:**
```bash
make install      # Python venv + Node deps
make demo         # Starts API gateway, decision service, platform service, web
make demo-seed    # Seeds flagship scenarios
```

**Self-hosted / cloud backend (recommended for production):** follow [Option 3](#option-3-self-hosted--cloud-backend).

---

## Flagship Demo: Printer GPO Failure to Executive Value Case

```bash
# 1. Install everything
make install

# 2. Start the full stack for the UI/API demo
make demo

# 3. Seed a known scenario
make demo-seed

# 4. Validate the end-to-end path
make demo-validate

# 5. Reset demo state when done
make demo-reset

# Or run the proof-first artifact path
make praxis-fieldlab-up
make praxis-proof
make praxis-fieldlab-down
```

A plant reports repeated printer failures affecting shipping paperwork. Praxis ingests the signal, maps it to the operational ontology, identifies the affected business process, scores the evidence, routes a human-approved action, generates an audit trail, and builds a value case for standardizing printer deployment governance.

This creates a sample incident from raw signal to audit trail that you can inspect in the web UI at `http://localhost:3000`.

The proof path emits `artifacts/latest/praxis_proof.json` and verifies it with deterministic hash integrity.

---

## Architecture

```
Praxis
├── FieldLab (Floci local AWS substrate)
│   ├── SQS event queues
│   ├── S3 audit and evidence archive
│   ├── DynamoDB operational state
│   ├── EventBridge workflow events
│   └── Lambda-style customer adapters
│
├── Ontology Compiler
│   ├── Customer objects, Assets, Events, Incidents
│   ├── Actions, Stakeholders, Value metrics
│   └── Links, confidence scoring
│
├── Decision Engine
│   ├── Priority scoring (weighted multi-factor)
│   ├── Evidence trust scoring
│   ├── Next-question ranking (fixed weights per missing field)
│   ├── Counterfactual replay
│   └── Human review thresholds
│
├── Value case and pack content
│   ├── Solution packs (repeatable demos)
│   ├── ROI model
│   ├── Objection handling
│   ├── Security/compliance answers
│   └── Expansion map
│
└── Field Workbench
    ├── Customer discovery
    ├── Data mapping
    ├── Demo execution
    ├── Implementation plan
    ├── Audit export
    └── Executive readout
```

### Service Architecture

| Service | Responsibility | Tech |
|---------|---------------|------|
| `web` | Landing, command center, dashboard, field workbench, solution packs, ontology, value case, executive readout | Next.js 16, React 19, Tailwind v4, GSAP |
| `api-gateway` | Public API boundary, auth, orchestration, decision explanation, fieldlab, solution packs, ontology | FastAPI |
| `decision-service` | Deterministic scoring, explainability, replay | Python (Praxis core) |
| `platform-service` | SLOs, runbooks, topology, controls, chaos | FastAPI |

---

## Core Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Deterministic scoring** | Same input always produces same output. Auditors can verify. Post-mortems can rerun the same rules on the same input. |
| **Human-in-the-loop** | System recommends. Humans decide. No unilateral automation. Feedback is recorded for audit and does not change later scores. |
| **Replay hashes** | SHA-256 over the canonical inputs. Any change to them changes the hash. This detects tampering only against a hash you already trust. |
| **Provenance-weighted evidence** | Proof priority and confidence include an evidence trust score built from six inputs supplied with the event, with defaults when they are missing. |
| **Counterfactual testing** | The decision explanation recomputes its integrity result with evidence removed or changed, so you can see what it leans on. |
| **FieldLab local simulation** | Reproduce customer workflows locally through Floci before touching production infrastructure. |
| **Solution packs** | Repeatable demo systems with scenarios, ROI models, objection handling, and security reviews. |

---

## Flagship Algorithms

### Operational Ontology Compiler
Turns messy customer inputs into a structured operational model (Objects + Links + Actions + Metrics + Risks). Maps raw data to object types (Site, Asset, Incident, Vendor, Stakeholder, BusinessProcess) with confidence scoring.

### Evidence Trust Score
Grades the quality of evidence behind recommendations using source reliability, freshness, corroboration, completeness, consistency, and auditability.

### Use Case Qualification Score
Scores whether a customer use case is worth pursuing (pain intensity, data readiness, stakeholder urgency, measurable value, deployability, expansion leverage).

### Value-of-Information Ranking
When data is missing, Praxis orders the questions to ask first. Each known field has three hand-set weights (business impact, decision sensitivity, ease of getting it) that are multiplied together. It is a lookup, not a measured confidence gain.

### Intervention Planner
Turns recommendations into field-safe actions with modes: READ_ONLY, HUMAN_APPROVAL, ASSISTED_ACTION, WRITEBACK (simulated only), BLOCKED.

### Expansion Graph
Shows how a pilot expands into a bigger account, scoring adjacent use cases with fixed weights for shared data model, stakeholder overlap, measurable value, and implementation reuse.

---

## Praxis Field Workbench Flow

```
1. Select Solution Pack
2. Load Customer Context
3. Compile Operational Ontology
4. Start FieldLab (Floci)
5. Stream Events through SQS/S3/DynamoDB
6. Generate Decisions
7. Review Recommendations
8. Capture Human Action
9. Produce Replay Artifact
10. Generate Value Case
11. Generate Executive Readout
12. Generate Deployment Plan
```

---

## Frontend Surface

| Route | Purpose | Area |
|-------|---------|-------------|
| `/` | Landing page | All |
| `/login` | Demo authentication (operator/admin/viewer) | All |
| `/dashboard` | System health bento overview | Operator |
| `/command-center` | Primary operator work queue with decision explanations | Operator |
| `/console` | Live pipeline console with Floci health and verifier controls | Operator |
| `/board` | Task board for active work items | Operator |
| `/incidents` | Incident list | Operator |
| `/incidents/[id]` | Incident detail with timeline | Operator |
| `/decision` | Decision summary | Operator |
| `/decision-center` | Decision center with counterfactual deltas | Operator |
| `/recommendations` | Active recommendation queue | Operator |
| `/tickets/new` | New ticket creation | Operator |
| `/tickets/[id]` | Ticket detail with comments and attachments | Operator |
| `/field-workbench` | End-to-end customer workflow from discovery to readout | Field workflow |
| `/field-workbench/[runId]` | Specific FieldLab run | Field workflow |
| `/solution-packs` | Catalog of repeatable demo packs | Value |
| `/fieldlab` | Floci-backed local environment status and event flow | Platform |
| `/ontology` | Operational object graph, links, and actions | Field workflow |
| `/discovery` | Customer signal discovery and pack matching | Field workflow |
| `/value-case` | ROI calculator and assumptions | Value |
| `/executive-readout` | CFO/COO-ready summary | Readout |
| `/executive-readout/[runId]` | Specific run readout | Readout |
| `/proof/[proofId]` | Cinematic proof detail, verifier flow, and diff workflow | Proof |
| `/proof/diff` | Proof comparison and forensic diff | Proof |
| `/expansion-map` | Adjacent use case expansion scoring | Value |
| `/event-ingestion` | Raw event ingestion and normalization view | Platform |
| `/platform` | Sample SLOs, topology and simulated chaos toggles | Platform |
| `/assets` | Infrastructure asset inventory | Operator |
| `/audit` | Audit trail viewer and export | Operator |
| `/replay/[id]` | Point-in-time replay with forensics | Operator |
| `/reports` | Executive and operational reporting | Operator |
| `/readout/[runId]/print` | Print-optimized executive readout | Readout |
| `/why-praxis` | Product positioning and value proposition | All |
| `/admin` | Role-gated admin console | Admin |

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 22+
- pnpm 10.29.3 (pinned in root `package.json`)
- PostgreSQL 15+ (or SQLite for local dev)
- Docker (for FieldLab/Floci)

### Install

```bash
make install                # Full setup: Python venv + editable packages + frontend deps
# or
pnpm install                # Frontend-only, from repo root
```

`make install` is the default setup path for any task that touches Python services, proof flows, validation, or demo seeding. Use root `pnpm install` only when you intentionally need Node dependencies without the Python environment.

### Run tests

```bash
make test
```

### Run the full stack

```bash
make demo
```

Then open `http://localhost:3000` for the command center.

**Demo login credentials:**
| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin` | Administrator |
| `operator` | `operator` | Agent (recommended for demo) |
| `viewer` | `viewer` | Read-only |

### FieldLab (requires Docker)

```bash
make praxis-fieldlab-up     # Start Floci local AWS emulation
make praxis-fieldlab-down   # Stop Floci
```

### Solution Packs

```bash
make praxis-demo            # Run the flagship demo
make praxis-validate-pack   # Validate a solution pack
make praxis-readout RUN_ID=xyz  # Generate executive readout
make praxis-run-scenario SCENARIO=printer-offline  # Run a single scenario
make praxis-run-all-scenarios   # Run all registered scenarios
```

---

## Running Praxis

### Option 1: Frontend demo only (no backend required)

The fastest path. All product surfaces work with sample data, labeled as such on each page.

Deploy to [Vercel](https://vercel.com) with one environment variable:

```
NEXT_PUBLIC_DEMO_MODE=1
```

`vercel.json` at the repo root is already configured for a frontend-only Next.js deploy.

### Option 2: Full stack locally

```bash
make install      # set up Python venv + Node deps
make demo         # start API gateway, decision service, platform service, and web on localhost
make demo-seed    # seed the 4 consolidated flagship scenarios
```

Open `http://localhost:3000`. Login credentials: `operator` / `operator` (agent role).

### Option 3: Self-hosted / cloud backend

The Docker Compose self-hosted path is the recommended backend deployment target. Fly.io and Railway configs also exist as secondary references. All paths require the production hardening steps in [`docs/release/public-launch-checklist.md`](docs/release/public-launch-checklist.md).

| Path | Config file | Status |
|---|---|---|
| **VPS / Docker Compose** (recommended) | [`docker-compose.prod.yml`](docker-compose.prod.yml) | Works for tickets, events, decisions and proofs, with [known gaps](#known-gaps-when-self-hosted). CI boots it on every pull request |
| Fly.io | [`fly.toml`](fly.toml) | Secondary reference |
| Railway | [`railway.toml`](railway.toml) | Secondary reference |

Quick start for the recommended Docker Compose path:

1. Run `cp .env.example .env`, then set `SECRET_KEY`, `POSTGRES_PASSWORD` and `ALLOWED_ORIGINS` in `.env`. `ALLOWED_ORIGINS` needs at least one public address, such as `https://praxis.example.com`.
2. Replace the demo accounts in `users.json`. The gateway refuses to start in production while any of them keeps its demo password. This prints a new `password_hash` for the password you type:

   ```bash
   uvx --with bcrypt python -c 'import bcrypt, getpass; print(bcrypt.hashpw(getpass.getpass().encode(), bcrypt.gensalt()).decode())'
   ```

   Give every account in the file a new hash, or delete the accounts you don't need. The file is copied into the image, so rebuild after each change.
3. Build and start the stack, then check the gateway:

   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait
   docker compose -f docker-compose.yml -f docker-compose.prod.yml exec api-gateway curl -fsS http://localhost:8000/health
   ```

On the server itself, open `http://localhost:3000`. From any other computer, open the server's own address through a reverse proxy with HTTPS, such as Caddy or Nginx, because port 3000 is plain HTTP and your password goes through it. Sign in with one of your accounts. Port 3000 is the only one published. The web app reaches the gateway inside the Docker network, so this path needs no `NEXT_PUBLIC_API_URL`.

Full instructions for all three paths: [docs/architecture/deployment-guide.md](docs/architecture/deployment-guide.md)

#### Known gaps when self-hosted

Signing in, tickets with comments and files, event ingestion, decisions, replays, proof runs, the platform page and the reports download work. CI covers the sign-in, a recorded decision, its replay and a proof run for every scenario on each pull request. The rest was checked by hand on a fresh stack: [what was run](docs/verification/2027-01-01-self-hosted-pass.md).

These parts don't work yet:

- **Accounts:** users and passwords changed on the Admin page are lost when the gateway container is rebuilt, which every update does. Change `users.json` instead.
- **Incidents:** they open, but Resolve, the timeline and the audit export fail.
- **Approvals:** an approved or rejected decision still shows as pending. The approval is stored, and other systems hear of it only if you set up EventBridge.
- **Recommendations page:** Accept and Reject are not recorded.
- **Viewer accounts:** they can read tickets, but most other pages show as unavailable.
- **Live updates:** pages don't refresh by themselves. Press Refresh.
- **Sign-in:** it lasts 30 minutes. After that, saving fails until you sign in again.
- **Times:** comments and files show no time, and other times are in UTC.
- **Proof runs:** they are kept in memory and disappear when the gateway restarts.
- **Phones:** the ticket form is cut off on a narrow screen.

---

## Repo Structure

```text
praxis/
├── apps/
│   ├── api_gateway/       # FastAPI gateway + fieldlab, ontology, solution packs
│   └── web/               # Next.js command center + field workbench
├── services/
│   ├── decision-service/  # Praxis decision wrapper
│   └── platform-service/  # K8s platform API
├── packages/
│   ├── astraea-core/      # Deterministic engine + praxis algorithms
│   ├── domain/            # Domain models
│   └── pipelines/         # Ingestion pipelines + fieldlab adapters
├── solution-packs/        # Repeatable demo systems
│   ├── manufacturing-printer-gpo/
│   ├── network-edge-failover/
│   ├── identity-onboarding-drift/
│   └── database-failover-lag/
├── infrastructure/
│   ├── floci/             # FieldLab: docker-compose, terraform, bootstrap
│   ├── db/                # SQLAlchemy models, migrations
│   ├── k8s/               # Kubernetes manifests (reference only, not deployed or tested in CI)
│   ├── lambda/            # AWS SAM template and notes (reference only, never deployed)
│   └── terraform/         # Infrastructure as code (reference only, never applied to an account)
├── docs/
│   ├── praxis/            # Positioning, fieldlab, ontology, value case, field playbook, security
│   ├── adr/               # Architecture decision records
│   └── research/          # Dossier, claim ledger, benchmarks
├── tests/
│   ├── praxis/            # Ontology compiler, evidence trust, use case score, VOI
│   └── integration/       # FieldLab integration, solution pack e2e
├── scripts/               # Demo, validation, executive readout, screenshot capture
└── .github/               # CI workflows, fieldlab-proof, solution-pack-validation
```

---

## Quality Gates

> Commands below derive from the `Makefile`, root `package.json`, and `apps/web/package.json`. If anything here conflicts with those files, the executable is correct. See `AGENTS.md` for the authoritative agent-entry guide.

| Gate | Command | Notes |
|------|---------|-------|
| Python lint | `make lint` | Runs Ruff over `apps`, `packages`, and `services` |
| Python format | `make format` | Runs Ruff formatter over `apps`, `packages`, and `services` |
| Python tests | `make test` | Runs unit and integration tests configured in the Makefile |
| Praxis algorithm/integration tests | `make praxis-test` | Runs `tests/praxis` and `tests/integration` |
| TypeScript check | `pnpm web:typecheck` | Next.js/React type safety |
| Next.js build | `pnpm web:build` | Production web build |
| GPT-taste lint | `pnpm web:lint:gpt-taste:ci` | Praxis design-quality gate (`--max-warnings=0`). Build its plugin once first: `pnpm --filter eslint-plugin-gpt-taste build` |
| Smoke tests | `pnpm web:test:smoke` | Playwright in demo mode, run locally. No CI job runs it |
| Live status tests | `pnpm --filter praxis-web test:live` | Playwright against a stub backend: match, mismatch, outage, missing and never replayed. Run locally |
| Demo validation | `make demo-validate` | Requires demo services and seeded data |
| Proof generation and verification | `make praxis-proof` | Emits and verifies `artifacts/latest/praxis_proof.json` |
| Benchmark suite | `make praxis-benchmark` | Validates all current solution packs |
| Scenario benchmark | `make praxis-scenario-benchmark` | Benchmarks all registered deterministic scenarios |
| Floci runtime check | `make praxis-floci-verify` | Requires `make praxis-fieldlab-up` |
| Canvas integrity | `make praxis-canvas-verify` | Checks Praxis canvas/source references |
| Proof hash integrity | `make praxis-proof-hashes` | Checks active proof code for fake hashes |
| Full Praxis validation | `make praxis-validate-all` | Chains lint + test + benchmark + floci + canvas + hashes; requires Floci running |

For doc-only work, prefer targeted `rg` checks and only add `make praxis-canvas-verify` or `make praxis-proof-hashes` when the edited docs affect canvas/proof guidance directly.

### Benchmarks

The benchmark suite validates all solution packs end-to-end:

| Pack | Scenario | Events | Proof Valid | Illustrative value |
|------|----------|--------|-------------|------------|
| `manufacturing-printer-gpo` | Printer GPO deployment drift | 12 | **PASS** | $38.5K |
| `network-edge-failover` | Network Edge Failover | 8 | **PASS** | $47.1K |
| `identity-onboarding-drift` | Identity Onboarding Drift | 8 | **PASS** | $64.8K |
| `database-failover-lag` | Database Replication Lag | 12 | **PASS** | $108.3K |

Run benchmarks:

```bash
make praxis-benchmark
```

Values come from each pack's assumed inputs. To add a scenario, add a pack under `solution-packs/` and list it in `scripts/run_benchmarks.py`.

### FieldLab Runtime Verification

Use this when you need a durable local proof that Praxis is exercising the full FieldLab path:

```bash
make praxis-fieldlab-up
make praxis-validate-all
make praxis-fieldlab-down
```

`make praxis-validate-all` chains Python lint, tests, benchmarks, Floci runtime verification, canvas integrity, and proof-hash integrity. If the Floci container is not running or Docker is unavailable, the Floci verification step should fail loudly instead of silently falling back.

---

## License

MIT

## Engineering evidence

See [claim-to-proof matrix](docs/CLAIMS.md) for verification scope, commands, and limitations. CI uses `--strict-runtime` to reject fallback; public demo mode is separate.
