# Status

As of this checkout:

- L0 Praxis proof verification is implemented through JSON Schema validation, canonical hash recomputation, and deterministic replay checks.
- L1 verification is implemented for proof objects that include a valid Ed25519 signature envelope.
- L2 verification is intentionally unsupported and fails closed with `unsupported_attestation_verification`.
- Frontend demo proofs are generated from the Python proof builder and are L0 demo artifacts.
- The public demo path is the frontend-only Next.js build with `NEXT_PUBLIC_DEMO_MODE=1`; it serves fixed sample proof, scenario, health, replay, and pipeline data through `apps/web/src/app/api/`, marked with `x-praxis-data: sample` and a banner on the page. No check runs in this mode.
- The committed screenshot sets under `screenshots/`, `screenshots/praxis/`, `docs/screenshots/`, and `docs/demo/screenshots/` are generated from the production demo build via the `scripts/capture-*.mjs` Playwright scripts.
- The current flagship proof route is `/proof/fieldlab_run_manufacturing_printer_gpo?pack=manufacturing-printer-gpo`.
- Docker Compose is the supported backend deployment path.
- The API applies the database migrations when it starts (`AUTO_INIT_DB=true`), on a new database and on one from an earlier version. CI records a decision on the Compose Postgres, replays it to the same hash, and does it again after an upgrade.
- Refresh token rotation and token revocation are persisted in the database.

Known gaps:

- No production key registry or KMS/Vault integration.
- No real Sigstore/Rekor inclusion verification.
- Outbox production dispatch requires explicit EventBridge-compatible configuration.
- Monitoring is basic Prometheus HTTP metrics; OpenTelemetry is not implemented.
