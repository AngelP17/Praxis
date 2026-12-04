#!/usr/bin/env python3
"""Verify a Praxis proof artifact."""

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "packages" / "astraea-core"))

from astraea.praxis import PraxisProofVerifier


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify a Praxis proof object")
    parser.add_argument("proof_path", help="Path to praxis_proof.json")
    parser.add_argument("--level", choices=("L0", "L1", "L2"), default="L0")
    parser.add_argument(
        "--trusted-signers", type=Path, help="Out-of-band JSON key ID to Ed25519 public key mapping"
    )
    args = parser.parse_args()

    proof_path = Path(args.proof_path)
    if not proof_path.is_file():
        print(f"Proof file not found: {proof_path}")
        return 1

    try:
        proof = json.loads(proof_path.read_text(encoding="utf-8"))
        trusted_signers = (
            json.loads(args.trusted_signers.read_text(encoding="utf-8"))
            if args.trusted_signers is not None
            else {}
        )
    except (OSError, UnicodeError, ValueError) as exc:
        print(f"Could not read proof or trusted signers: {exc}", file=sys.stderr)
        return 1
    if not isinstance(trusted_signers, dict):
        print("Trusted signers must be a JSON object", file=sys.stderr)
        return 1

    result = PraxisProofVerifier(level=args.level, trusted_signers=trusted_signers).verify(proof)
    if not result.valid:
        print(result.status)
        for error in result.errors:
            print(f"  - {error}")
        return 1

    print("Praxis Proof Verification")
    print()
    print(f"Solution Pack: {proof.get('solution_pack')}")
    print(f"Events loaded: {proof.get('evidence', {}).get('raw_events')}")
    print(f"Ontology objects: {proof.get('ontology', {}).get('objects_created')}")
    print(f"Ontology links: {proof.get('ontology', {}).get('links_created')}")
    print(f"Decision replay: {'verified' if proof.get('replay', {}).get('deterministic') else 'failed'}")
    print(f"Evidence trust: {proof.get('evidence', {}).get('evidence_trust')}")
    print(f"Value case: ${proof.get('value_case', {}).get('estimated_annual_value'):,} annualized")
    print(f"Human action: {proof.get('action', {}).get('status')}")
    print(f"Proof hash: {result.proof_hash}")
    print(f"Conformance requested: {result.level}")
    print(f"Conformance result: {result.conformance}")
    print()
    print(f"Status: {result.status}")
    if result.errors:
        print("Errors:")
        for error in result.errors:
            print(f"  - {error}")
    return 0 if result.valid else 1


if __name__ == "__main__":
    raise SystemExit(main())
