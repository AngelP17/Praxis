# praxis-verify

Standalone verifier for Praxis proof objects (Praxis Proof Protocol, PPP v0.1).

`praxis-verify` checks a `praxis_proof.json` file without access to the system
that generated it. It validates the proof against the bundled JSON Schema,
checks the content rules, and recomputes the SHA-256 proof hash over the
canonical JSON form.

## Install

The package is not on PyPI yet. Install it from a checkout of the
[Praxis repository](https://github.com/AngelP17/Praxis):

```bash
git clone https://github.com/AngelP17/Praxis.git
cd Praxis
pip install ./packages/cli/praxis_verify
```

Or run it without installing, with [uv](https://docs.astral.sh/uv/):

```bash
uvx --from ./packages/cli/praxis_verify praxis-verify artifacts/latest/praxis_proof.json
```

Requires Python 3.11 or newer.

## Usage

```bash
praxis-verify artifacts/latest/praxis_proof.json
```

| Option | Meaning |
|--------|---------|
| `--level L0` | Default. Schema, content rules and proof hash. |
| `--level L1` | L0 plus an Ed25519 signature over the proof hash. Needs `--trusted-signers`. |
| `--level L2` | Not implemented. Always fails (see below). |
| `--trusted-signers FILE` | JSON object mapping signer key IDs to Ed25519 public keys (hex), obtained out of band. |
| `--quiet`, `-q` | No output. Use the exit code only. |

Exit code `0` means the proof passed every check at the requested level.
Exit code `1` means it failed, or the file could not be read.

From Python:

```python
import json
from praxis_verify import verify_proof

proof = json.load(open("praxis_proof.json"))
result = verify_proof(proof, level="L0")
print(result.valid, result.proof_hash, result.errors)
```

## Verification levels

- **L0** checks structure (JSON Schema), content (events, ontology objects and
  links, a root cause hypothesis, deterministic replay) and hash integrity.
  Any edit to a hashed field changes the recomputed hash and fails the check.
- **L1** adds Ed25519 signature verification. The signer's key ID must be in
  the trusted signers file, and the public key there must match the one in the
  proof. A proof cannot vouch for its own key.
- **L2 is not implemented.** L2 means verifying a Sigstore/Rekor transparency
  log inclusion proof. This verifier does not do that. Asking for `--level L2`
  always returns `unsupported_attestation_verification` and exit code `1`, so
  nothing passes L2 by accident.

## Specification

- [Praxis Proof Protocol](https://github.com/AngelP17/Praxis/blob/main/docs/spec/praxis-proof-protocol.md)
- [Proof object JSON Schema](https://github.com/AngelP17/Praxis/blob/main/docs/spec/proof-object.schema.json)

## License

MIT. See [LICENSE](LICENSE).
