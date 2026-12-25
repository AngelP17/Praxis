// A small backend that answers the web app with one known case per record, so the
// live-mode specs can check what each page says about it. GET /__mode?set=down takes
// everything down, set=empty leaves it with no records, and set=up brings it back.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const port = Number(process.env.STUB_PORT ?? 4390);
const proofs = JSON.parse(readFileSync(new URL("../../src/lib/generated/proofs.generated.json", import.meta.url), "utf8"));
const HASH_A = `sha256:${"a".repeat(64)}`;
const HASH_B = `sha256:${"b".repeat(64)}`;

let mode = "up";

const decision = (id) => ({
  id,
  event_id: `evt-live-${id}`,
  priority_score: 0.7,
  confidence_score: 0.8,
  root_cause_hypothesis: `stub_cause_${id}`,
  risk_level: "high",
  decision_ts: "2026-01-01T00:00:00Z",
  replay_hash: HASH_A,
  recommendations: [],
});
const replay = (id, extra) => ({
  status: 200,
  body: { decision: decision(id), original_event: { event_id: `evt-live-${id}`, severity: "high" }, feedback: [], ...extra },
});

// Decision 5 fails and decision 6 does not exist.
const REPLAYS = {
  1: replay(1, { stored_replay_hash: HASH_A, replayed_hash: HASH_A, determinism: true }),
  2: replay(2, { stored_replay_hash: HASH_A, replayed_hash: HASH_B, determinism: false }),
  3: replay(3, { stored_replay_hash: HASH_A, replayed_hash: HASH_B, determinism: true }),
  4: replay(4, { stored_replay_hash: HASH_A }),
  9: replay(9, { sample: true, stored_replay_hash: HASH_A, replayed_hash: HASH_A, determinism: true }),
  10: replay(10, { stored_replay_hash: HASH_A, replayed_hash: HASH_A, determinism: false, changed_fields: ["priority_score"] }),
  8: { status: 401, body: { detail: "Authentication required" } },
  5: { status: 500, body: { detail: "boom" } },
};

const event = (id) => ({
  event_id: `evt-live-${id}`,
  source: "stub",
  event_type: `com.stub.case.${id}`,
  severity: "high",
  site: "Stub site",
  occurred_at: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
});
const EVENTS = [1, 2, 3, 4, 5, 7].map(event);

function answer(method, url) {
  const path = url.pathname;
  let match;
  if ((match = path.match(/^\/api\/decisions\/(\d+)\/replay$/))) return REPLAYS[match[1]] ?? { status: 404, body: { detail: "Decision not found" } };
  if ((match = path.match(/^\/api\/replay\/(tickets|incidents)\/(.+)$/))) {
    return match[2] === "TCK-1" || match[2] === "INC-1"
      ? { status: 200, body: { decisions: [decision(1)], events: [event(1)], operator_feedback: [] } }
      : { status: 404, body: { detail: "not found" } };
  }
  if (path === "/api/events" || path === "/api/audit/events") return { status: 200, body: mode === "empty" ? [] : EVENTS };
  if ((match = path.match(/^\/api\/events\/evt-live-(\d+)\/decision$/))) {
    return match[1] === "7" ? { status: 404, body: { detail: "none" } } : { status: 200, body: decision(Number(match[1])) };
  }
  if ((match = path.match(/^\/api\/events\/evt-live-(\d+)$/))) return { status: 200, body: event(match[1]) };
  if (path === "/health/floci") {
    return { status: 200, body: { status: "degraded", version: "2.0.0", database: "connected", floci: "unreachable", services: { s3: { status: "unreachable" }, sqs: { status: "not_checked" } } } };
  }
  if (path === "/api/proofs/verify") return { status: 200, body: { valid: false, status: "PROOF INVALID", errors: ["stub"], proof_hash: "", level: "L0", conformance: "INVALID" } };
  if ((match = path.match(/^\/api\/proofs\/([\w-]+)$/)) && proofs[match[1]]) return { status: 200, body: proofs[match[1]] };
  if (path === "/api/metrics") return { status: 200, body: { total_open: 0, critical: 0, sla_breach_risk: 0, incident_clusters: 0 } };
  if (["/api/tickets", "/api/incidents", "/api/assets", "/api/solution-packs"].includes(path)) return { status: 200, body: [] };
  return { status: 404, body: { detail: `stub has no ${method} ${path}` } };
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
  const send = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (url.pathname === "/__mode") {
    mode = url.searchParams.get("set") ?? "up";
    return send(200, { mode });
  }
  if (mode === "down") return send(503, { detail: "stub outage" });
  const { status, body } = answer(request.method, url);
  return send(status, body);
}).listen(port, "127.0.0.1", () => console.log(`stub backend on ${port}`));
