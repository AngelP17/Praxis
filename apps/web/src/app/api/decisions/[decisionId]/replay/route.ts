import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { buildBackendUrl, markSample, usesDemoFallback } from "@/app/api/_lib/praxis-server";
import { loadBackendReplay, type DecisionReplay } from "@/lib/decision-replay";
import { DEMO_EVENT_STREAM, DEMO_TICKETS, getDemoReplay } from "@/lib/demo-scenario";
import { deterministicHash } from "@/lib/deterministic-hash";
import { getScenarioByTicketId } from "@/lib/scenarios";

// Sample record: it carries a stored hash and nothing that claims a replay ran.
async function demoReplay(decisionId: string): Promise<DecisionReplay> {
  const ticket = DEMO_TICKETS.find((t) => t.ticket_id === decisionId) ?? DEMO_TICKETS[0];
  const base = getDemoReplay(ticket.ticket_id);
  const scenario = getScenarioByTicketId(ticket.ticket_id);
  const event = DEMO_EVENT_STREAM.find((e) => e.source === ticket.requester) ?? DEMO_EVENT_STREAM[0];
  const rootCause = ticket.root_cause_hypothesis || "correlated_operational_signal";
  const replayHash = await deterministicHash({
    scenario_id: decisionId,
    source: event.source,
    event_type: event.event_type,
    asset_id: scenario.assetId,
    site: event.site ?? "",
    line: "",
    payload: {
      severity: event.severity || "high",
      raw: { decision_id: decisionId },
    },
  });
  const impactedAssets = scenario.impactedSystems.slice(0, 3).map((name, idx) => ({
    asset_name: name,
    criticality: idx === 0 ? "critical" : "high",
    depth: idx === 0 ? 1 : 2,
    relationship: "supports",
  }));
  return {
    demo: true,
    decision: {
      id: Number(decisionId) || Number(ticket.ticket_id.replace(/\D/g, "")) || 0,
      event_id: event.event_id,
      priority_score: (ticket.priority_score ?? 78) / 100,
      confidence_score: ticket.confidence_score ?? 0.88,
      root_cause_hypothesis: rootCause,
      risk_level: ticket.priority_raw === "Critical" ? "critical" : "high",
      replay_hash: replayHash,
    },
    original_event: {
      ...event,
      asset_id: scenario.assetId,
      site: event.site,
    },
    replayed_decision: {
      priority_score: (ticket.priority_score ?? 78) / 100,
      confidence_score: ticket.confidence_score ?? 0.88,
      root_cause_hypothesis: rootCause,
      rationale: {
        impacted_assets: impactedAssets,
      },
    },
    stored_replay_hash: replayHash,
    feedback: base.operator_feedback,
  };
}

export async function POST(_: Request, { params }: { params: Promise<{ decisionId: string }> }) {
  const { decisionId } = await params;
  const authorization = (await headers()).get("authorization");
  const result = await loadBackendReplay(decisionId, (path, init) =>
    fetch(buildBackendUrl(path), {
      ...init,
      headers: authorization ? { authorization } : undefined,
      signal: AbortSignal.timeout(usesDemoFallback() ? 1200 : 15000),
    }),
  );

  if (result.outcome === "loaded") {
    const response = NextResponse.json(result.replay);
    return result.replay.demo ? markSample(response) : response;
  }
  if (usesDemoFallback()) {
    return markSample(NextResponse.json(await demoReplay(decisionId)));
  }
  if (result.outcome === "not_found") {
    return NextResponse.json({ error: "Decision not found" }, { status: 404 });
  }
  return result.status
    ? NextResponse.json({ error: "Sign-in required" }, { status: result.status })
    : NextResponse.json({ error: "Replay unavailable" }, { status: 502 });
}
