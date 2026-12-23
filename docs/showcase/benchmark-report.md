# Benchmark Report

## Current Suite

The benchmark suite validates all solution packs end-to-end:

| Pack | Scenario | Events | Proof Valid | Illustrative value |
|------|----------|--------|-------------|------------|
| `manufacturing-printer-gpo` | Printer GPO deployment drift | 12 | **PASS** | $38.5K |
| `network-edge-failover` | Network Edge Failover | 8 | **PASS** | $47.1K |
| `identity-onboarding-drift` | Identity Onboarding Drift | 8 | **PASS** | $64.8K |
| `database-failover-lag` | Database Replication Lag | 12 | **PASS** | $108.3K |

## Run Benchmarks

```bash
make praxis-benchmark
```

## Framework

The benchmark framework is extensible. Additional scenarios can be added as new solution packs under `solution-packs/`:

1. Create pack directory with required files
2. Add pack to `scripts/run_benchmarks.py`
3. Run `make praxis-benchmark`

## Future Scenarios

Planned benchmark expansions:

| ID | Scenario | Type |
|----|----------|------|
| B1 | Press Line Vibration Cascade | Manufacturing |
| B2 | IAM Policy Drift | Security |
| B3 | Sensor Calibration Offset | IoT |
| B4 | Contradictory Evidence | Synthetic |
| B5 | Missing Evidence | Synthetic |

## Metrics

Each benchmark validates:

- **Proof integrity**: Deterministic hash verification
- **Evidence trust**: Source coverage and corroboration
- **Value case**: The value computed from the pack's assumed inputs
- **Ontology mapping**: Object and link coverage

## Results

Latest results are stored in:

- `benchmarks/results/latest.json`
- `benchmarks/results/latest.md`