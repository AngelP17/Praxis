# Security and Compliance

## Design Principles

- **Deterministic**: Same input always produces same output (SHA-256 hashes)
- **Immutable**: Raw events are never modified; decision records are append-only
- **Human-in-the-loop**: No unilateral automation; all production actions require approval
- **Auditable**: Every decision, action, and feedback record is hashed and replayable

## Compliance Mapping

Praxis has no certification and has not been audited. This table lists the controls that a review would look at.

| Standard | Relevant parts of the code |
|----------|----------|
| SOC 2 | Audit trail, role-based access |
| GDPR | The demo uses synthetic data only |

## Action Mode Security

| Mode | Production Safe | Requires Approval | Audit Trail |
|------|----------------|-------------------|-------------|
| READ_ONLY | Yes | No | Yes |
| HUMAN_APPROVAL | Yes | Yes | Yes |
| ASSISTED_ACTION | Yes (simulated) | Yes | Yes |
| WRITEBACK | FieldLab only | Yes | Yes |
| BLOCKED | N/A | N/A | Yes |
