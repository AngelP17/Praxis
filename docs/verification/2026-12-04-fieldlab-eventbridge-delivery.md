# FieldLab completion delivery proof

In strict FieldLab, a successful publish response is not sufficient for a passing
run. The demo installs a temporary EventBridge rule and an SQS target before
publishing its actual `FieldLabRunCompleted` event. The rule matches a unique
marker for this execution. A strict run succeeds only after SQS returns the
same event ID, source, detail type, run ID, pack ID, proof hash, and marker. The
probe deletes the message, target, rule and queue. Receipt metadata is in
`runtime-evidence.json` next to the proof. Non-strict demo mode does not claim
delivery.

## Reproduce

Start the local Floci emulator as documented, then run:

```sh
make proof PYTHON=.venv/bin/python
.venv/bin/pytest tests/unit/test_floci_delivery_proof.py
```

For another fixture, substitute its solution-pack name below:

```sh
.venv/bin/python scripts/run_fieldlab_demo.py \
  --solution-pack database-failover-lag --strict-runtime --emit-proof \
  --output-dir artifacts/database-proof
.venv/bin/python scripts/verify_praxis_proof.py artifacts/database-proof/praxis_proof.json
```

## Observed in a fresh cloud checkout

Using the checksum-verified native Linux Floci 2.6.0 emulator on loopback:
`make proof` returned `PASS` and stage `complete`. Strict runtime and
independent L0 verification also passed for all four solution packs
(manufacturing-printer-gpo 12 events, database-failover-lag 12,
identity-onboarding-drift 8, network-edge-failover 8). Each runtime artifact
reported an observed completion on `isolated_sqs`. Unit regressions cover
matching receipt, mismatched contents, acknowledged publish with no receipt, and
target setup failure.

Scope: local AWS emulation, one completion receipt per pack, and no claim of
production AWS/IAM equivalence, exactly-once delivery, or downstream application
processing. Other event types are still checked at publish acknowledgement only.

Compose and the FieldLab CI pre-pull use the same digest-pinned Floci 2.6.0
image. The registry OCI manifest digest was checked against both the 2.6.0 and
then-current latest tags. The local run above used the standalone Linux binary;
the workflow verifies the container configuration separately.
