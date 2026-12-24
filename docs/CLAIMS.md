# Claim-to-proof matrix

| Claim | Code / verification | Scope |
|---|---|---|
| Deterministic proof hashes | scripts/verify_cross_process.py; scripts/check_replay_determinism.py | Fixture packs; separate Python processes and hash seeds |
| Proof integrity | tests/praxis/test_protocol_adversarial.py; tests/praxis/test_proof_cli_parity.py | L0 integrity relative to a trusted hash, not signer identity |
| Authenticated proof signer | tests/praxis/test_proof_cli_parity.py; docs/spec/praxis-proof-protocol.md | L1 accepts signatures only with a matching externally configured Ed25519 public key and key ID; offline verifiers, not production identity provisioning |
| Emulated AWS integration | scripts/run_fieldlab_demo.py --strict-runtime | SQS consumption and S3/DynamoDB readback; EventBridge publish acknowledgement; no fallback allowed |
| Decisions are recorded and replayed on Postgres, also after an upgrade | `.github/workflows/ci.yml` (docker-compose-production-proof); tests/integration/test_migrations.py | Compose stack with the printer-offline scenario; the upgrade starts from a 20-character column with no migration history |
| Human approval | tests/integration/test_decision_spine.py | Workflow implementation; demo action is synthetic |
| Web pages show a match, health or a verified proof only when the backend reported one | apps/web/tests/honest-status.live.spec.ts; apps/web/tests/honest-status.smoke.spec.ts; tests/integration/test_honest_status.py | Browser specs run locally, not in CI. The live specs use a stub backend; the Python tests run the real endpoints |

CI publishes proof and cross-process evidence tied to the workflow commit. Strict mode builds the proof from events read from an isolated queue after comparing payload multiplicity and restoring fixture order. EventBridge downstream delivery is not verified; only publish acknowledgements are checked. The workflow signs the proof with Sigstore on pushes to `main` only; L2 attestation verification is unsupported. L0 is not authentication. The `replay.deterministic` and `verified_at` fields inside a proof object are fixed declarations written when it is built, not the result of a check; the replay check is `scripts/check_replay_determinism.py` or `POST /api/proofs/{pack_id}/replay`. No public production deployment is asserted. Run `make proof` with Floci running for a machine-readable verdict in `artifacts/latest/fieldlab-verdict.json`.
