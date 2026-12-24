"use client";

import { api } from "@/lib/api";
import { IS_DEMO_MODE } from "@/lib/demo-mode";
import {
  DEMO_PACKS,
  getDemoActionCapture,
  getDemoExecuteResponse,
  getDemoProof,
  getDemoRun,
  getDemoTimeline,
} from "@/lib/praxis-demo-data";

export type SolutionPackId = string;

export interface SolutionPack {
  id: string;
  name: string;
  industry: string;
  buyer: string;
  buyer_persona?: string;
  technical_persona?: string;
  technicalPersona: string;
  economic_buyer?: string;
  primary_pain: string;
  systems?: string[];
  signals?: string[];
  business_metrics?: string[];
  target_outcome?: string;
  demo_length_minutes: number;
  scenario?: Record<string, unknown>;
  roi_model?: Record<string, unknown>;
  event_count: number;
  eventCount: number;
  sources: string[];
  score: string;
  annualValue: string;
  status: string;
  rootCause: string;
  recommendedAction: string;
  priorityScore: number;
  evidenceTrust: number;
  valueConfidence: number;
  nextBestQuestions: string[];
  objectsCreated: number;
  linksCreated: number;
  mappingConfidence: number;
  primaryValueDriver: string;
}

export interface PraxisProof {
  proof_id: string;
  run_id: string;
  solution_pack: string;
  customer_context_hash: string;
  evidence: Record<string, unknown> & {
    raw_events: number;
    sources: string[];
    evidence_trust: number;
  };
  ontology: Record<string, unknown> & {
    objects_created: number;
    links_created: number;
    actions_available: number;
    mapping_confidence: number;
  };
  decision: Record<string, unknown> & {
    root_cause_hypothesis: string;
    priority_score: number;
    confidence: number;
    requires_human_review: boolean;
    next_best_questions: string[];
  };
  action: Record<string, unknown> & {
    recommended_action: string;
    mode: string;
    actor: string;
    status: string;
    action_log_hash: string;
  };
  value_case: Record<string, unknown> & {
    estimated_annual_value: number;
    confidence: number;
    primary_value_driver: string;
  };
  expansion: Array<Record<string, unknown> & { name: string; expansion_score: number }>;
  replay: Record<string, unknown> & {
    replay_hash: string;
    deterministic: boolean;
    verified_at: string;
  };
  proof_hash: string;
  generated_at: string;
}

export interface FieldLabRun {
  run_id: string;
  solution_pack_id: string;
  customer_profile: Record<string, unknown>;
  status: string;
  floci_endpoint: string;
  started_at?: string | null;
  completed_at?: string | null;
  summary_json?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface FieldLabExecuteResponse {
  run_id: string;
  status: string;
  proof: PraxisProof;
  decisions_generated: number;
  priority_score: number;
  evidence_trust: number;
  root_cause_hypothesis: string;
  ontology_objects: number;
  actions_captured: number;
  action_mode: string;
  estimated_annual_value: number;
}

export interface FieldLabTimeline {
  run_id: string;
  solution_pack_id: string;
  status: string;
  metadata: Record<string, unknown>;
  events: Array<{
    event_type: string;
    status: string;
    actor: string;
    proof_impact: string | number;
  }>;
}

export interface ProofVerificationResponse {
  /** null when no verifier ran, as with sample data. */
  valid: boolean | null;
  demo?: boolean;
  status: string;
  errors: string[];
  proof_hash: string;
  level?: "L0" | "L1" | "L2";
  conformance?: "L0" | "L1" | "L2" | "INVALID";
}

export interface ActionCaptureResponse {
  run_id: string;
  status: string;
  action: PraxisProof["action"];
  proof_hash: string;
}

/** No verifier runs in the demo, so its answer must not read as a pass. */
export function uncheckedVerification(proof: PraxisProof): ProofVerificationResponse {
  return { demo: true, valid: null, proof_hash: proof.proof_hash || "", status: "not_checked", errors: [] };
}

export const praxisClient = {
  listSolutionPacks: async () => {
    if (IS_DEMO_MODE) return DEMO_PACKS;
    return (await api.get<SolutionPack[]>("/solution-packs")).data;
  },
  getSolutionPack: async (packId: string) => {
    if (IS_DEMO_MODE) return DEMO_PACKS.find((pack) => pack.id === packId) ?? DEMO_PACKS[0];
    return (await api.get<SolutionPack>(`/solution-packs/${packId}`)).data;
  },
  createRun: async (packId: string) => {
    if (IS_DEMO_MODE) return getDemoRun(packId);
    return (await api.post<FieldLabRun>("/fieldlab/runs", { solution_pack_id: packId })).data;
  },
  executeRun: async (runId: string) => {
    if (IS_DEMO_MODE) {
      const packId = runId.replace(/^demo_/, "") || "manufacturing-printer-gpo";
      return getDemoExecuteResponse(packId, runId);
    }
    return (await api.post<FieldLabExecuteResponse>(`/fieldlab/runs/${runId}/execute`)).data;
  },
  getRunTimeline: async (runId: string) => {
    if (IS_DEMO_MODE) {
      const packId = runId.replace(/^demo_/, "") || "manufacturing-printer-gpo";
      return getDemoTimeline(packId, runId);
    }
    return (await api.get<FieldLabTimeline>(`/fieldlab/runs/${runId}/events`)).data;
  },
  captureAction: async (
    runId: string,
    action: { action: string; status: string; actor?: string; note?: string },
  ) => {
    if (IS_DEMO_MODE) {
      const packId = runId.replace(/^demo_/, "") || "manufacturing-printer-gpo";
      return getDemoActionCapture(
        runId,
        packId,
        action.status as "approved" | "rejected" | "request_evidence" | "escalated",
      );
    }
    return (await api.post<ActionCaptureResponse>(`/fieldlab/runs/${runId}/action`, action)).data;
  },
  getProofByPack: async (packId: string) => {
    if (IS_DEMO_MODE) return getDemoProof(packId);
    return (await api.get<PraxisProof>(`/proofs/${packId}`)).data;
  },
  verifyProof: async (proof: PraxisProof) => {
    if (IS_DEMO_MODE) return uncheckedVerification(proof);
    return (await api.post<ProofVerificationResponse>("/proofs/verify", proof)).data;
  },
};

export function formatCurrency(value: number): string {
  if (value >= 1000) return `$${(value / 1000).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function questionText(question: string | Record<string, unknown>): string {
  if (typeof question === "string") return question;
  return String(question.question ?? question.field ?? "Missing field");
}
