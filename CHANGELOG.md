# Changelog

All notable changes to Praxis will be documented in this file.

## [Unreleased]

### Security
- Reading tickets and running a scenario require a sign-in when `ENV=production`.
- Pack ids from requests are matched against the installed packs and never joined into a file path.
- The proof replay and Floci health endpoints no longer return exception text. It goes to the log.
- Password checks accept bcrypt hashes only. The unsalted SHA-256 fallback is gone, so an account that still has such a hash needs a password reset. None of the shipped accounts did.
- GitHub Actions and Docker base images are pinned to exact versions, and CI, the images and the release build install Python packages from hash-locked files in `requirements/` (`make lock` regenerates them).
- Workflow tokens are read-only unless a job needs more, and development-only web packages with known vulnerabilities are updated.

### Fixed
- Self-hosted, the web app reads the backend's address when it runs. It was fixed when the image was built, so every API route without a handler of its own failed, Ingest + Evaluate among them. A test checks that each gateway route is reachable through the web app.
- The ticket buttons in the Command Center open the ticket they were pressed for. They opened the newest event's decision or the printer example.
- Files on tickets and comments open, whatever their name. They are fetched with the sign-in, and SVG files are downloaded instead of opened.
- The Admin page loads its data once instead of without end.
- Save buttons say "Save" instead of the icon's name.
- The platform routes call the service at `PLATFORM_SERVICE_URL`, so the Platform page loads on Docker Compose.
- An evaluated decision includes its risk level.
- The Decision Center and Replay pages say that a replay matched only when the backend replayed the decision and both hashes agree. A mismatch, an outage, a decision that was never replayed and demo data each have their own label.
- A decision replay compares the recorded scores, root cause, risk level, review flag and impacted assets with the recomputed ones. The replay hash covers the event only, so before this an edited or no longer reproducible decision still replayed as `determinism: true` and "Hashes match". The response names the fields in `changed_fields`.
- Pages that filled a failed or empty request with sample records now show the failure or an empty state: audit, incidents, assets, reports, platform, event ingestion, ontology, recommendations, value case and proof.
- Demo responses carry `x-praxis-data: sample`, and pages that use one show a "Sample data" banner. Demo answers no longer report a verified proof, a healthy service or a deterministic run.
- `/health/floci` probes the database and each Floci service instead of answering "not configured". `/api/floci/health` no longer returns an invented uptime, and CloudWatch is `not_checked`.
- On Postgres the API could not record any decision, because the 33-character rule version did not fit `decision_records.rule_version` (20). The column holds 64 now, and existing databases are widened when the API starts, with their rows kept.
- Database migrations never ran, because `env.py` defined how to run them and did not call it. They now run on new and existing databases. A downgrade keeps all tables, because the API may have made them before the first migration ran.
- Starting the API switched off every logger that already existed, so errors after startup left no trace.
- The Compose job in CI called the replay route without signing in. The API refused it and the web route returned sample data, so the step passed on a sample. The route now passes the refusal through, and the job checks for it, then signs in and reads the record from the backend.
- The proof pipeline stream reports the steps it runs (load, build, hash, verify) and ends with `failed` when one fails.
- Invented figures are gone from the overview, decision and readout pages: trend lines, signal weights, an "incidents per week" drop, and a hash chain in the command workbench.
- The web replay check reported "Determinism Verified" when the hashes differed or the backend failed. It now shows a mismatch as a failure and an error as unavailable, and in the demo it says that no replay was run.
- The proof signing step passed an option that `sigstore` does not have and had no OIDC permission, so it never produced a signature. A separate job now signs the proof on `main`, verifies the signature and fails when either step does.
- `POST /api/proofs/{pack_id}/replay` looked one folder above the repository and always answered that the pack had no events. It now rebuilds the proof twice and compares the hashes.
- `make demo-validate` and `make demo-seed` use `httpx`, which `make install` provides, instead of the undeclared `requests`. The validation now fails when approval or the audit trail returns 404.
- `make praxis-scenario-benchmark` runs each scenario twice through the decision engine and compares the results. Before, it printed the registry's priority and a fixed `True`.
- `/platform/summary` reports `"mode": "sample"`, and the page says that its figures are examples.
- The overview page no longer shows an invented "+2.4% vs yesterday" or 24 active runs when it has no metrics.

### Removed
- `services/platform-service/requirements.txt`, which nothing used and which pinned an old FastAPI.
- Proof sheets whose hashes were typed by hand and matched no proof. `docs/proofs/README.md` now lists the committed proofs, and a test compares them.
- Demo scripts, a positioning page and a benchmark table with results that the code does not produce.

### Changed
- `scripts/check_floci_runtime.py` takes the endpoint from `--endpoint` or `$FLOCI_URL`, and fails fast with a clear message when the endpoint is unreachable (with a unit test).

## [1.1.0-surface-expansion] - 2026-05-01

### Added
- 6 new operational pages with real API integration:
  - `/platform` — SRE control plane with SLO metrics, topology, controls, chaos testing
  - `/decision-center` — Astraea decisioning with approve/reject and recommendation workflow
  - `/assets` — Infrastructure asset inventory
  - `/audit` — Audit trail viewer with export
  - `/recommendations` — Recommendation acceptance and rejection
  - `/event-ingestion` — Direct event ingestion interface
- Incident detail timeline view (`/incidents/[id]`) with resolve flow
- Shared API client helpers (`client-api.ts`) with timeout and fallback logic
- Route-level motion polish and loading/error/empty state components
- Surface expansion smoke tests
- Dashboard page with dense bento layout and real metrics
- Landing page cinematic redesign with AIDA structure, GSAP animations, gapless bento grid

### Changed
- Expanded system status rail with all new operational routes
- Tightened panel contrast and typography on platform and decision-center pages
- Command center now auto-falls back to demo scenario when live API returns empty
- Frontend state management now uses resilient fetching with 30s auto-refresh

### Fixed
- Command center no longer dead-ends on `/api/tickets?limit=160: 404`
- Demo fallback correctly selects highest-priority case with `INC-4821` handling
- Status labeling avoids false "Live data active" with empty queue
- Panel contrast raised from `opacity-0.08` to readable levels on dark backgrounds

## [1.0.0-flagship] - 2026-04

### Added
- Operational intelligence theory documentation
- Architecture Decision Records (6 ADRs)
- Mermaid architecture diagrams (7 diagrams)
- Demo scripts: seed, validate, reset
- Sample scenarios: Press Vibration Cascade, K8s Pod Failure, ERP Auth Outage
- Final validation report with actual outputs
- GitHub Actions CI: Python tests, Ruff, TypeScript, Next build, pnpm audit, secret scan
- Demo transcript for a narrated walkthrough

### Changed
- Frontend switched to pnpm with overrides for zero audit vulnerabilities
- Removed unused GSAP dependency
- Purged cyan/violet/purple from operational UI
- Command center page reduced to orchestration-only

### Fixed
- Replay page build corruption
- PostgreSQL NOW() incompatibility with SQLite tests
- SQLite datetime string handling in query results

## [0.9.0] - 2026-04

### Added
- Monorepo migration from three independent repositories
- FastAPI gateway with full CRUD for events, decisions, incidents, replay, audit
- Next.js 16 + React 19 + Tailwind CSS v4 frontend
- Phosphor Icons, Geist font, amber-only accent palette
- Framer Motion for purposeful UI transitions
- Deterministic replay hashes with SHA-256
- Feature snapshots per decision record
- 13 passing tests (5 unit + 8 integration)
