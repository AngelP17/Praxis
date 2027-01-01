import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { packForRun } from "../src/lib/run-pack.ts";

const proofs = JSON.parse(
  readFileSync(new URL("../src/lib/generated/proofs.generated.json", import.meta.url), "utf-8"),
);

test("every shipped scenario's run opens that scenario", () => {
  assert.ok(Object.keys(proofs).length > 0);
  for (const [packId, proof] of Object.entries(proofs)) {
    assert.equal(packForRun(`demo_${packId}`), packId);
    assert.equal(packForRun(proof.run_id), packId);
    assert.equal(packForRun(`fieldlab_run_replay_${packId}`), packId);
    assert.equal(packForRun("fieldlab_run_0123456789ab", packId), packId);
  }
});
