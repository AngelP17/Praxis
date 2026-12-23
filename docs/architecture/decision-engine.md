# Praxis Decision Engine

The `PraxisDecisionEngine` performs deterministic 10-factor priority scoring backed by evidence trust grading.

The engine is `packages/astraea-core/astraea/praxis/praxis_decision_engine.py`. It is a fixed weighted sum with no trained model:

| Input | Weight | Where it comes from |
|-------|-------:|---------------------|
| Operational severity | 0.16 | Event features |
| Business process criticality | 0.14 | Event features |
| Customer-visible impact | 0.13 | Event features |
| Recurrence risk | 0.12 | Event features |
| Dependency centrality | 0.10 | Constant 0.5 today, because no edges are loaded into the graph |
| SLA exposure | 0.10 | Event features |
| Stakeholder urgency | 0.08 | Customer context |
| Actionability | 0.07 | Event features |
| Expansion relevance | 0.05 | Use-case score |
| Evidence trust | 0.05 | Evidence trust score, below |

The uncertainty penalty subtracts up to 0.10. An input missing from the event falls back to a default, usually 0.5.

## Evidence Trust (6 Dimensions)

| Dimension | Weight |
|-----------|-------:|
| Source reliability | 0.25 |
| Freshness | 0.20 |
| Corroboration | 0.20 |
| Completeness | 0.15 |
| Consistency | 0.10 |
| Auditability | 0.10 |

## Human-in-the-Loop

The engine never auto-remediates. It flags `requires_human_review: true` when priority is above 0.70 or evidence trust is below 0.65, and it lists the next questions to ask in a fixed order.

## Test Coverage

```bash
.venv/bin/pytest tests/praxis/test_evidence_trust.py -v
# test_perfect_evidence
# test_low_evidence
# test_score_from_dict
# test_requires_human_review
# test_trust_level
```
