#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python=${PYTHON:-python3}
endpoint="${FLOCI_URL:-http://localhost:4566}"
# Keep the preflight and proof on the same endpoint, even for a blank override.
if [[ ! "$endpoint" =~ [^[:space:]] ]]; then endpoint=http://localhost:4566; fi
endpoint="${endpoint#"${endpoint%%[![:space:]]*}"}"
endpoint="${endpoint%"${endpoint##*[![:space:]]}"}"
output=artifacts/latest
mkdir -p "$output"
stage=preflight

finish() {
    local status=$? verdict=PASS
    if ((status != 0)); then verdict=FAIL; fi
    printf '{"scope":"strict Floci FieldLab and fixture replay","verdict":"%s","stage":"%s","exit_code":%d}\n' \
        "$verdict" "$stage" "$status" >"$output/fieldlab-verdict.json"
}
trap finish EXIT

"$python" scripts/check_floci_runtime.py --endpoint "$endpoint"
stage=validate_packs
"$python" scripts/validate_all_solution_packs.py
stage=fieldlab
"$python" scripts/run_fieldlab_demo.py --solution-pack manufacturing-printer-gpo --emit-proof --strict-runtime --floci-endpoint "$endpoint"
stage=verify
"$python" scripts/verify_praxis_proof.py "$output/praxis_proof.json"
"$python" -c 'import json, sys; e = json.load(open(sys.argv[1])); sys.exit(0 if e["strict_runtime"] and e["mode"] == "floci" else "Expected strict Floci evidence")' "$output/runtime-evidence.json"
stage=determinism
"$python" scripts/verify_cross_process.py
stage=complete
