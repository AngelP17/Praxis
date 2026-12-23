# Frontend Proof Wiring

The Praxis frontend connects to the proof API to display verifiable, deterministic proof objects.

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/proofs/{pack_id}` | Fetch proof by solution pack |
| POST | `/api/proofs` | Create new proof from events |
| POST | `/api/proofs/verify` | Verify proof integrity |

## Components

### ProofObjectViewer

- Displays the full `praxis_proof.json` with syntax highlighting
- Shows deterministic hash values (no random placeholders)
- Copy-to-clipboard functionality
- Pack-specific data from the generated proofs in demo mode

### DecisionProofCard

- Priority score with visual indicator
- Evidence trust breakdown
- Rationale weights
- Root cause hypothesis

### EvidenceTrustPanel

- 6-dimension trust scoring
- Source coverage visualization
- Corroboration and freshness scores

## Hashes in Demo Mode

Demo proofs come from `apps/web/src/lib/generated/proofs.generated.json`, which `make praxis-sync-frontend-proofs` writes from the Python proof builder. Their `proof_hash` values are the real ones.

Replay hashes in demo mode use `apps/web/src/lib/deterministic-hash.ts`: SHA-256 over JSON with sorted keys, cut to 32 hex characters, the same as `packages/domain/domain/hashing.py`.

## Type Safety

```typescript
export interface ProofVerificationResponse {
  valid: boolean;
  status: string;
  errors: string[];
  proof_hash: string;
}
```

## Verification Flow

```mermaid
sequenceDiagram
    participant UI as Proof Page
    participant API as /api/proofs
    participant Service as ProofService
    participant Engine as PraxisProofBuilder

    UI->>API: GET /proofs/{pack_id}
    API->>Service: build_proof(pack_id)
    Service->>Engine: create(inputs)
    Engine-->>Service: proof_object
    Service-->>API: proof_object
    API-->>UI: display proof

    UI->>API: POST /proofs/verify
    API->>Service: verify(proof)
    Service->>Engine: verify(proof)
    Engine-->>Service: {valid, status, errors}
    Service-->>API: verification_result
    API-->>UI: show status
```