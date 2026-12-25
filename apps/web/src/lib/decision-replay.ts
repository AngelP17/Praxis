export type ReplayFeedback = {
  feedback_type?: string;
  feedback_note?: string;
  note?: string;
  feedback_ts?: string;
  created_at?: string;
  operator_id?: string;
  actor?: string;
};

export type DecisionReplay = {
  /** Sample record: no replay ran behind it. */
  demo?: boolean;
  decision: {
    id: number;
    event_id?: string;
    priority_score?: number;
    confidence_score?: number;
    root_cause_hypothesis?: string;
    risk_level?: string;
    replay_hash?: string;
    explanation?: import("@/types").DecisionExplanation;
  };
  original_event?: {
    event_id?: string;
    event_type?: string;
    asset_id?: string;
    site?: string;
    severity?: string;
  };
  replayed_decision?: {
    priority_score?: number;
    confidence_score?: number;
    root_cause_hypothesis?: string;
    rationale?: {
      impacted_assets?: Array<{
        asset_name?: string;
        criticality?: string;
        depth?: number;
        relationship?: string;
      }>;
    };
  };
  stored_replay_hash?: string;
  /** Present only when a backend recomputed the hash. */
  replayed_hash?: string;
  /** False when the hash or any recorded outcome field was not reproduced. */
  determinism?: boolean;
  /** Recorded outcome fields that the replay did not reproduce. */
  changed_fields?: string[];
  feedback: ReplayFeedback[];
  replayed_at?: string;
};

export type DecisionReplayResult =
  | { outcome: "loaded"; replay: DecisionReplay }
  | { outcome: "not_found" }
  /** `status` is set when the backend refused the caller (401 or 403). */
  | { outcome: "unavailable"; status?: 401 | 403 };

export type ReplayState = "matched" | "mismatch" | "changed" | "not_replayed" | "unavailable" | "demo";

/**
 * A replay counts as matched only when the backend recomputed the hash, the two
 * hashes really are equal, and the backend reproduced the recorded outcome. The
 * hash covers the event only, so equal hashes with a different outcome is "changed".
 */
export function readReplayState(result: DecisionReplayResult | null): ReplayState {
  if (!result || result.outcome === "unavailable") return "unavailable";
  if (result.outcome === "not_found") return "not_replayed";
  const { demo, determinism, stored_replay_hash: stored, replayed_hash: replayed } = result.replay;
  if (demo) return "demo";
  if (!stored || !replayed || typeof determinism !== "boolean") return "not_replayed";
  if (stored !== replayed) return "mismatch";
  return determinism ? "matched" : "changed";
}

export const REPLAY_STATE_COPY: Record<
  ReplayState,
  { label: string; detail: string; tone: "argon" | "crit" | "default" | "plasma" }
> = {
  matched: {
    label: "Hashes match",
    detail: "The backend scored the event again and got the recorded decision and event hash.",
    tone: "argon",
  },
  mismatch: {
    label: "Hash mismatch",
    detail: "The recomputed replay hash differs from the stored one.",
    tone: "crit",
  },
  changed: {
    label: "Decision changed",
    detail: "The event hash matches, but scoring the event again gives a different decision than the recorded one.",
    tone: "crit",
  },
  not_replayed: {
    label: "Not replayed",
    detail: "No replay was run for this record, so there is nothing to compare.",
    tone: "default",
  },
  unavailable: {
    label: "Replay unavailable",
    detail: "The backend did not return a replay. Nothing was verified.",
    tone: "crit",
  },
  demo: {
    label: "Demo data",
    detail: "Sample record. No replay was run.",
    tone: "plasma",
  },
};

type BackendDecision = {
  id?: number | string;
  decision_id?: number | string;
  event_id?: string;
  priority_score?: number;
  confidence_score?: number;
  root_cause_hypothesis?: string;
  risk_level?: string;
  replay_hash?: string;
  explanation?: DecisionReplay["decision"]["explanation"];
};

type BackendDecisionReplay = Omit<Partial<DecisionReplay>, "decision"> & {
  sample?: boolean;
  decision_id?: number | string;
  decision?: BackendDecision;
  original_decision?: BackendDecision;
};

type BackendRecordBundle = {
  sample?: boolean;
  incident?: { root_cause_hypothesis?: string; confidence?: number; confidence_score?: number };
  events?: Array<{
    event_id?: string;
    event_type?: string;
    asset_id?: string;
    site?: string;
    severity?: string;
  }>;
  decisions?: BackendDecision[];
  latest_decision?: BackendDecision | null;
  operator_feedback?: ReplayFeedback[];
};

const numericId = (value: unknown, fallback: string) =>
  Number(value ?? fallback) || Number(fallback.replace(/\D/g, "")) || 0;

function toDecision(id: string, decision: BackendDecision, storedHash?: string): DecisionReplay["decision"] {
  return {
    id: numericId(decision.id ?? decision.decision_id, id),
    event_id: decision.event_id,
    priority_score: decision.priority_score,
    confidence_score: decision.confidence_score,
    root_cause_hypothesis: decision.root_cause_hypothesis,
    risk_level: decision.risk_level,
    replay_hash: decision.replay_hash ?? storedHash,
    explanation: decision.explanation,
  };
}

function mapDecisionReplay(id: string, payload: BackendDecisionReplay): DecisionReplay {
  const decision = payload.decision ?? payload.original_decision ?? {};
  return {
    demo: payload.sample ? true : undefined,
    decision: toDecision(id, decision, payload.stored_replay_hash),
    original_event: payload.original_event,
    replayed_decision: payload.replayed_decision,
    stored_replay_hash: payload.stored_replay_hash,
    replayed_hash: payload.replayed_hash,
    determinism: payload.determinism,
    changed_fields: payload.changed_fields,
    feedback: payload.feedback ?? [],
    replayed_at: payload.replayed_at,
  };
}

/** Ticket and incident records hold a stored hash only: nothing recomputed it. */
function mapRecordBundle(id: string, payload: BackendRecordBundle): DecisionReplay | null {
  const decision = payload.decisions?.[0] ?? payload.latest_decision;
  if (!decision) return null;
  const event = payload.events?.[0];
  const confidence =
    decision.confidence_score ?? payload.incident?.confidence_score ?? payload.incident?.confidence;
  const rootCause = decision.root_cause_hypothesis ?? payload.incident?.root_cause_hypothesis;
  return {
    demo: payload.sample ? true : undefined,
    decision: {
      ...toDecision(id, decision),
      event_id: decision.event_id ?? event?.event_id,
      confidence_score: confidence,
      root_cause_hypothesis: rootCause,
    },
    original_event: event
      ? {
          event_id: event.event_id,
          event_type: event.event_type,
          asset_id: event.asset_id,
          site: event.site,
          severity: event.severity,
        }
      : undefined,
    replayed_decision: {
      priority_score: decision.priority_score,
      confidence_score: confidence,
      root_cause_hypothesis: rootCause,
    },
    stored_replay_hash: decision.replay_hash,
    feedback: payload.operator_feedback ?? [],
  };
}

/**
 * Load one decision replay from a backend. Numbered decisions are replayed for
 * real; INC ids and ticket ids return the stored record.
 */
export async function loadBackendReplay(
  id: string,
  request: (path: string, init?: RequestInit) => Promise<Response>,
): Promise<DecisionReplayResult> {
  const isDecision = /^\d+$/.test(id);
  const safeId = encodeURIComponent(id);
  const path = isDecision
    ? `/api/decisions/${safeId}/replay`
    : /^INC-/i.test(id)
      ? `/api/replay/incidents/${safeId}`
      : `/api/replay/tickets/${safeId}`;
  try {
    const response = await request(path, { method: isDecision ? "POST" : "GET", cache: "no-store" });
    if (response.status === 404) return { outcome: "not_found" };
    if (response.status === 401 || response.status === 403) {
      return { outcome: "unavailable", status: response.status };
    }
    if (!response.ok) return { outcome: "unavailable" };
    const payload = await response.json();
    if (!payload || typeof payload !== "object") return { outcome: "unavailable" };
    const replay = isDecision ? mapDecisionReplay(id, payload) : mapRecordBundle(id, payload);
    return replay ? { outcome: "loaded", replay } : { outcome: "not_found" };
  } catch {
    return { outcome: "unavailable" };
  }
}
