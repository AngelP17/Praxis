import type { ProofVerificationResponse } from "@/lib/praxis-client";

export type ProofStatus = { label: string; short: string; tone: "argon" | "crit" | "default" | "plasma" };

/** Say "verified" only when a verifier ran on this proof and passed it. */
export function proofStatus(verification: ProofVerificationResponse | null): ProofStatus {
  if (!verification) return { label: "Not checked", short: "not checked", tone: "default" };
  if (verification.demo || verification.valid === null) {
    return { label: "Sample, not checked", short: "sample", tone: "plasma" };
  }
  return verification.valid
    ? { label: `${verification.level} verified`, short: `${verification.level} verified`, tone: "argon" }
    : { label: "Verification failed", short: "failed", tone: "crit" };
}
