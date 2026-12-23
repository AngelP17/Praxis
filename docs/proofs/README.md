# Praxis proof gallery

One proof per solution pack, built from that pack's synthetic sample events. The full objects are in `benchmarks/results/<pack>/praxis_proof.json`.

| Pack | Events | Priority | Evidence trust | Proof hash |
|------|-------:|---------:|---------------:|------------|
| [`database-failover-lag`](../../solution-packs/database-failover-lag/) | 12 | 0.7719 | 0.83 | `sha256:fa0aec54692cd572a618d76171cb32efe2a9893c8e5be72a6b438233d70e38a6` |
| [`identity-onboarding-drift`](../../solution-packs/identity-onboarding-drift/) | 8 | 0.5891 | 0.8 | `sha256:ab35c407ff35f4a879f70354e381cbad1819a2535a6ba9d6839a81369b6382db` |
| [`manufacturing-printer-gpo`](../../solution-packs/manufacturing-printer-gpo/) | 12 | 0.7708 | 0.829 | `sha256:4776e7a55148b3b85779553914748fed84463c33455297d512445d00db24affe` |
| [`network-edge-failover`](../../solution-packs/network-edge-failover/) | 8 | 0.5849 | 0.7667 | `sha256:171f57be71634ae37c1674cac9f5072410a4b27f8d6f0eaf43c23df27d2acda4` |

The human approval in each proof is simulated by the script, and the value case inside it is an illustrative result of assumed inputs.

## Check one yourself

Verify a committed proof:

```bash
uvx --from ./packages/cli/praxis_verify praxis-verify benchmarks/results/network-edge-failover/praxis_proof.json
```

Rebuild all four from the sample events and compare the hashes with this table:

```bash
make praxis-benchmark
git diff --stat benchmarks/results
```

`tests/praxis/test_proof_gallery.py` fails if this table and the committed proofs disagree.
