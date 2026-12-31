/**
 * Command that checks a pack's committed proof from a fresh clone.
 * `artifacts/latest/` holds only the last local run, so it cannot be used here.
 */
export function verifyCommand(packId: string) {
  return `uvx --from ./packages/cli/praxis_verify praxis-verify benchmarks/results/${packId}/praxis_proof.json --level L0`;
}
