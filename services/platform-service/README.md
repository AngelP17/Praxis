# Platform service

A small FastAPI service behind the `/platform` page. It returns **sample** SLO figures, topology, controls and runbook links for the demo. It does not connect to a cluster.

| Route | Returns |
|-------|---------|
| `GET /health` | Service health |
| `GET /metrics` | Prometheus metrics for this process |
| `GET /platform/summary` | Fixed sample summary, marked `"mode": "sample"` |
| `GET /platform/slo` | The same sample SLO figures |
| `GET /platform/incidents`, `/platform/incidents/{id}` | Incident folders if any exist, otherwise one sample incident |
| `GET /platform/runbooks`, `/platform/topology`, `/platform/controls` | Static lists |
| `POST /platform/chaos/degraded`, `/platform/chaos/reset` | A message only. Nothing is degraded |
| `POST /simulate-crash` | Returns a 500, or with `?mode=degraded` makes `/health` fail at random until `?mode=reset` |

`make dev-platform` starts it on port 8080. `make demo` starts it with the rest of the stack.
