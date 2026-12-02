#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python=${PYTHON:-python3}
output=artifacts/latest
mkdir -p "$output"
stage=validate_packs

finish() {
    local status=$? verdict=PASS
    if ((status != 0)); then verdict=FAIL; fi
    printf '{"scope":"strict Floci FieldLab and fixture replay","verdict":"%s","stage":"%s","exit_code":%d}\n' \
        "$verdict" "$stage" "$status" >"$output/fieldlab-verdict.json"
}
trap finish EXIT

"$python" scripts/validate_all_solution_packs.py
stage=fieldlab
"$python" scripts/run_fieldlab_demo.py --solution-pack manufacturing-printer-gpo --emit-proof --strict-runtime
stage=verify
"$python" scripts/verify_praxis_proof.py "$output/praxis_proof.json"
"$python" -c 'import json, sys; e = json.load(open(sys.argv[1])); sys.exit(0 if e["strict_runtime"] and e["mode"] == "floci" else "Expected strict Floci evidence")' "$output/runtime-evidence.json"
stage=determinism
"$python" scripts/verify_cross_process.py
stage=complete
