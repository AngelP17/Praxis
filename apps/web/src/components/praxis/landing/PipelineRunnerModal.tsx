"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { ArrowSquareOut, CheckCircle, X } from "@phosphor-icons/react";
import {
  praxisClient,
  type FieldLabExecuteResponse,
  type FieldLabRun,
  type PraxisProof,
  type ProofVerificationResponse,
} from "@/lib/praxis-client";
import { proofStatus } from "@/lib/proof-status";
import { useDemoSessionStore } from "@/lib/demo/demo-session-store";
import { IS_DEMO_MODE } from "@/lib/demo-mode";
import { verifyCommand } from "@/lib/verify-command";
import { ProofDownloadButton } from "@/components/praxis/ProofDownloadButton";

interface PipelineRunnerModalProps {
  open: boolean;
  onClose: () => void;
  packId?: string;
}

const MODAL_STAGES = [
  { id: "signal",   label: "Signal ingestion",     color: "var(--praxis-argon)" },
  { id: "ontology", label: "Ontology compilation",  color: "var(--praxis-plasma)" },
  { id: "decision", label: "Decision scoring",      color: "var(--praxis-bone)" },
  { id: "action",   label: "Action approval",       color: "var(--praxis-argon)" },
  { id: "proof",    label: "Proof sealing",         color: "var(--praxis-plasma)" },
];

type LogEntry = { stage: string; msg: string };

/** The log lines for one proof. Every figure comes from the proof object itself. */
function proofEvents(proof: PraxisProof): LogEntry[] {
  const sources = proof.evidence.sources;
  return [
    { stage: "signal", msg: `${proof.evidence.raw_events} events from ${sources.slice(0, 2).join(" + ")}` },
    { stage: "signal", msg: `evidence trust ${proof.evidence.evidence_trust.toFixed(2)}` },
    { stage: "ontology", msg: `${proof.ontology.objects_created} objects, ${proof.ontology.links_created} links compiled` },
    { stage: "ontology", msg: `mapping confidence ${proof.ontology.mapping_confidence.toFixed(2)}` },
    { stage: "decision", msg: `priority_score ${proof.decision.priority_score.toFixed(2)} / confidence ${proof.decision.confidence.toFixed(2)}` },
    { stage: "decision", msg: `root cause ${proof.decision.root_cause_hypothesis}` },
    { stage: "action", msg: `${proof.action.mode} / action ${proof.action.recommended_action}` },
    { stage: "proof", msg: `proof hash ${proof.proof_hash.slice(0, 22)}...` },
  ];
}

export function PipelineRunnerModal({ open, onClose, packId = "manufacturing-printer-gpo" }: PipelineRunnerModalProps) {
  const runDemoPipeline = useDemoSessionStore((state) => state.runPipeline);
  const [activeStage, setActiveStage] = useState(-1);
  const [events, setEvents] = useState<LogEntry[]>([]);
  const [done, setDone] = useState(false);
  const [run, setRun] = useState<FieldLabRun | null>(null);
  const [result, setResult] = useState<FieldLabExecuteResponse | null>(null);
  const [verification, setVerification] = useState<ProofVerificationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const runStartedRef = useRef(false);
  const runTokenRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);

  const runPipeline = useCallback(() => {
    if (runStartedRef.current) return;
    runStartedRef.current = true;
    const token = runTokenRef.current + 1;
    runTokenRef.current = token;
    setActiveStage(0);
    setEvents([]);
    setDone(false);
    setRun(null);
    setResult(null);
    setVerification(null);
    setError(null);
    const isCurrent = () => runTokenRef.current === token;
    const log = (entry: LogEntry) => {
      if (!isCurrent()) return;
      setActiveStage(MODAL_STAGES.findIndex((stage) => stage.id === entry.stage));
      setEvents((prev) => [...prev, entry]);
    };

    void (async () => {
      try {
        const createdRun = IS_DEMO_MODE ? runDemoPipeline(packId) : await praxisClient.createRun(packId);
        if (!isCurrent()) return;
        setRun(createdRun);
        log({ stage: "signal", msg: `run ${createdRun.run_id} created` });
        const executed = await praxisClient.executeRun(createdRun.run_id);
        if (!isCurrent()) return;
        setResult(executed);

        // The run is finished here; the lines are only paced so they can be read.
        const entries = proofEvents(executed.proof);
        const sealed = entries.pop();
        for (const entry of entries) {
          await new Promise((resolve) => setTimeout(resolve, 260));
          if (!isCurrent()) return;
          log(entry);
        }

        await praxisClient.captureAction(createdRun.run_id, {
          action: executed.proof.action.recommended_action,
          status: "approved",
          actor: "pipeline-runner",
          note: "Recorded automatically by the pipeline runner. No person reviewed it.",
        });
        log({ stage: "action", msg: "action recorded automatically, no person reviewed it" });
        if (sealed) log(sealed);

        const checked = await praxisClient.verifyProof(executed.proof).catch(() => null);
        if (!isCurrent()) return;
        setVerification(checked);
        log({ stage: "proof", msg: `verifier: ${proofStatus(checked).label.toLowerCase()}` });
        setDone(true);
      } catch (err) {
        if (isCurrent()) setError(err instanceof Error ? err.message : "Pipeline request failed");
      }
    })();
  }, [packId, runDemoPipeline]);

  useEffect(() => {
    if (open) runPipeline();
    if (!open) {
      runStartedRef.current = false;
      runTokenRef.current += 1;
    }
  }, [open, runPipeline]);

  useEffect(
    () => () => {
      // Stop a run that is still writing when the modal goes away.
      runTokenRef.current += 1;
      runStartedRef.current = false;
    },
    [],
  );

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [events]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const status = proofStatus(verification);
  const verified = status.tone === "argon";
  const stageProgress = activeStage >= 0 ? ((activeStage + 1) / MODAL_STAGES.length) * 100 : 0;

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: "rgba(10,10,20,0.88)", backdropFilter: "blur(16px)" }}>
      <div
        className="relative w-full max-w-4xl overflow-hidden border"
        style={{ background: "var(--praxis-surface)", borderColor: "var(--praxis-line)" }}
      >
        {/* header */}
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: "var(--praxis-line)" }}>
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--praxis-argon)", boxShadow: "0 0 8px var(--praxis-argon)" }} />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--praxis-muted)" }}>
              Pipeline Runner &middot; {packId}
            </span>
          </div>
          <button onClick={onClose} className="p-1 opacity-60 transition-all duration-200 hover:scale-110 hover:opacity-100">
            <X className="h-4 w-4" style={{ color: "var(--praxis-bone)" }} />
          </button>
        </div>

        {/* stage rail */}
        <div className="border-b px-6 py-4" style={{ borderColor: "var(--praxis-line)" }}>
          <div className="flex items-center gap-3">
            {MODAL_STAGES.map((stage, i) => (
              <div key={stage.id} className="flex items-center gap-3">
                <div
                  className="border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.14em] transition-all duration-500"
                  style={{
                    borderColor: i <= activeStage ? stage.color : "var(--praxis-line)",
                    color: i <= activeStage ? "var(--praxis-bone)" : "var(--praxis-muted)",
                    background: i === activeStage ? `rgba(139,92,255,0.08)` : "transparent",
                  }}
                >
                  {stage.label}
                </div>
                {i < MODAL_STAGES.length - 1 && (
                  <span className="h-px w-5 bg-[var(--praxis-line)]" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
          {/* progress bar */}
          <div className="mt-3 h-[2px] w-full" style={{ background: "var(--praxis-line)" }}>
            <div
              className="h-full transition-all duration-700"
              style={{
                width: `${stageProgress}%`,
                background: "linear-gradient(90deg, var(--praxis-plasma), var(--praxis-argon))",
              }}
            />
          </div>
        </div>

        {/* body: event log + active stage info */}
        <div className="grid grid-flow-dense grid-cols-2" style={{ minHeight: 320 }}>
          {/* event log */}
          <div className="border-r" style={{ borderColor: "var(--praxis-line)" }}>
            <div className="border-b px-4 py-2 font-mono text-[9px] uppercase tracking-[0.2em]" style={{ borderColor: "var(--praxis-line)", color: "var(--praxis-muted)" }}>
              Event log
            </div>
            <div ref={logRef} className="h-64 overflow-auto p-4 font-mono text-[10px]" style={{ color: "var(--praxis-muted)" }}>
              {events.map((ev, i) => {
                const stage = MODAL_STAGES.find((s) => s.id === ev.stage);
                return (
                  <div key={i} className="flex items-start gap-3 py-0.5">
                    <span className="shrink-0 w-16 uppercase" style={{ color: stage?.color }}>{ev.stage}</span>
                    <span>{ev.msg}</span>
                  </div>
                );
              })}
              {!done && !error && activeStage >= 0 && (
                <div className="flex items-center gap-2 py-0.5" style={{ color: "var(--praxis-plasma)" }}>
                  <span className="animate-pulse">&#9618;</span>
                </div>
              )}
            </div>
          </div>

          {/* active stage detail or finale */}
          <div className="flex flex-col items-center justify-center p-6">
            {error ? (
              <div className="text-center" role="alert">
                <div className="font-display text-2xl font-semibold text-[var(--praxis-bone)]">Run failed</div>
                <p className="mt-2 font-mono text-[10px] text-[var(--praxis-muted)]">No proof was sealed or verified.</p>
                <p className="mt-4 border border-[var(--praxis-crit)] px-3 py-2 text-left font-mono text-[10px] text-[var(--praxis-crit)]">{error}</p>
              </div>
            ) : !done ? (
              activeStage >= 0 ? (
                <div className="text-center">
                  <div
                    className="text-4xl font-display font-semibold tracking-tight transition-all duration-500"
                    style={{ color: MODAL_STAGES[activeStage]?.color }}
                  >
                    {MODAL_STAGES[activeStage]?.label}
                  </div>
                  <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--praxis-muted)" }}>
                    running&hellip;
                  </div>
                </div>
              ) : (
                <div className="font-mono text-[10px] uppercase text-center" style={{ color: "var(--praxis-muted)" }}>
                  Initializing&hellip;
                </div>
              )
            ) : (
              <div className="text-center">
                {verified ? <CheckCircle className="mx-auto h-10 w-10" weight="fill" style={{ color: "var(--praxis-argon)" }} /> : null}
                <div className="mt-3 font-display text-2xl font-semibold" style={{ color: "var(--praxis-bone)" }}>
                  {verified ? "Proof built and verified" : status.tone === "plasma" ? "Sample proof" : "Proof built"}
                </div>
                <div className="mt-2 font-mono text-[10px]" style={{ color: "var(--praxis-muted)" }}>
                  {result?.proof.proof_hash.slice(0, 22)}... / {status.label}
                </div>
                <div className="mt-2 font-mono text-[10px]" style={{ color: "var(--praxis-argon)" }}>
                  {run?.run_id ?? `fieldlab_run_${packId}`}
                </div>
                <code className="mt-4 block overflow-x-auto rounded border px-3 py-2 font-mono text-[10px]" style={{ borderColor: "var(--praxis-line)", color: "var(--praxis-muted)", background: "var(--praxis-obsidian)" }}>
                  {verifyCommand(packId)}
                </code>
                <div className="mt-5 grid grid-flow-dense gap-2 sm:grid-cols-2">
                  <Link
                    href={`/field-workbench/${run?.run_id ?? result?.run_id ?? `fieldlab_run_${packId}`}?pack=${packId}`}
                    onClick={onClose}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--praxis-bone)] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-obsidian)] transition-transform duration-300 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    Open run
                    <ArrowSquareOut className="h-4 w-4" />
                  </Link>
                  <ProofDownloadButton
                    packId={packId}
                    label="Download JSON"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--praxis-line)] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-bone)] transition-transform duration-300 hover:scale-[1.02] active:scale-[0.98]"
                  />
                  <Link
                    href="/dashboard"
                    onClick={onClose}
                    className="inline-flex items-center justify-center rounded-full border border-[var(--praxis-line)] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-bone)] transition-transform duration-300 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    Dashboard
                  </Link>
                  <Link
                    href={`/executive-readout/${result?.proof.run_id ?? run?.run_id ?? `fieldlab_run_${packId}`}?pack=${packId}`}
                    onClick={onClose}
                    className="inline-flex items-center justify-center rounded-full border border-[var(--praxis-line)] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-bone)] transition-transform duration-300 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    Readout
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
