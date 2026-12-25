"use client";

import Link from "next/link";
import { ArrowsClockwise, ArrowSquareOut, Hash, Pulse, ShieldCheck, TrendUp } from "@phosphor-icons/react";
import { DecisionExplanationPanel } from "@/components/decision-explanation-panel";
import { REPLAY_STATE_COPY, readReplayState, type DecisionReplay } from "@/lib/decision-replay";
import { GhostAction, Pill, PrimaryAction, TopbarTitle, WorkbenchShell } from "./WorkbenchShell";

function fmtTs(value: string) {
  try {
    return new Date(value).toISOString().replace("T", " ").slice(0, 19) + "Z";
  } catch {
    return value;
  }
}

function ReplayStat({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "plasma" | "argon" | "crit" }) {
  const color = tone === "default" ? "var(--praxis-bone)" : `var(--praxis-${tone})`;
  return (
    <div className="overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.9),rgba(10,10,20,0.82))] p-4">
      <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--praxis-mute)]">{label}</div>
      <div className="mt-3 font-display text-[26px] font-semibold tracking-[-0.03em]" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

export function PraxisReplayWorkbench({
  id,
  payload,
}: {
  id: string;
  payload: DecisionReplay;
}) {
  const mode = payload.demo ? "demo" : "live";
  const state = readReplayState({ outcome: "loaded", replay: payload });
  const replayCopy = REPLAY_STATE_COPY[state];
  const compared = state === "matched" || state === "mismatch" || state === "changed";
  const hashesMatch = state === "matched" || state === "changed";
  const changedFields = payload.changed_fields ?? [];
  const explanation = payload.decision.explanation;
  const latest = payload.replayed_decision ?? payload.decision;
  const proofHash = payload.replayed_hash || payload.stored_replay_hash || payload.decision.replay_hash || "no replay hash recorded";
  const impactedAssets = payload.replayed_decision?.rationale?.impacted_assets ?? [];
  const topbarRight = (
    <>
      <Pill tone={mode === "live" ? "argon" : "plasma"}>{mode === "live" ? "Backend Record" : "Demo Snapshot"}</Pill>
      <Pill>{impactedAssets.length} impacted assets</Pill>
      <PrimaryAction href={`/incidents/${id}`}>View Incident</PrimaryAction>
      <GhostAction href="/audit">Audit Bundle</GhostAction>
    </>
  );

  return (
    <WorkbenchShell
      runId={id}
      packName={payload.original_event?.event_id || String(payload.decision.id)}
      topbar={<TopbarTitle title="Replay Forensics" subtitle="Event trail, decision drift, and operator review" right={topbarRight} />}
    >
      <div className="relative overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(circle_at_top,rgba(139,92,255,0.14),transparent_66%)]" />
        <div className="mx-auto flex max-w-[1520px] flex-col gap-6">
          <section className="overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(135deg,rgba(19,18,31,0.96),rgba(10,10,20,0.92))] px-6 py-20 sm:px-8 md:py-24">
            <div className="grid grid-cols-1 grid-flow-dense gap-6 xl:grid-cols-[1.35fr_0.65fr] xl:items-end">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <Pill tone="plasma"><Hash size={12} /> Replay Trace</Pill>
                  <Pill tone={mode === "live" ? "argon" : "default"}><Pulse size={12} /> {mode === "live" ? "Backend record" : "Sample"}</Pill>
                  <Pill tone={replayCopy.tone}><ArrowsClockwise size={12} /> {replayCopy.label}</Pill>
                </div>
                <h1 className="mt-5 max-w-5xl font-display text-[clamp(2.5rem,5vw,5rem)] font-semibold leading-[0.95] tracking-[-0.04em] text-[var(--praxis-bone)]">
                  Replay every signal, operator touch, and decision edge without leaving the proof surface.
                </h1>
                <div className="mt-5 max-w-3xl text-[15px] leading-7 text-[var(--praxis-muted)]">
                  {latest?.root_cause_hypothesis?.replace(/[_-]+/g, " ") ?? "Correlated operational signal"} drove the latest posture. The full replay trail stays readable, reviewable, and visually aligned with the rest of Praxis.
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--praxis-mute)]">
                  <span>{proofHash}</span>
                  <span className="text-[var(--praxis-line)]">/</span>
                  <span>{payload.original_event?.event_type?.replace(/[_-]+/g, " ") ?? "decision replay"}</span>
                  <span className="text-[var(--praxis-line)]">/</span>
                  <span>{payload.feedback.length} operator calibrations</span>
                </div>
              </div>

              <div className="grid grid-cols-2 grid-flow-dense gap-3">
                <ReplayStat label="Latest Priority" value={latest?.priority_score?.toString() ?? "n/a"} tone="plasma" />
                <ReplayStat
                  label="Confidence"
                  value={latest?.confidence_score != null ? (latest.confidence_score > 1 ? latest.confidence_score / 100 : latest.confidence_score).toFixed(2) : "n/a"}
                  tone="argon"
                />
                <ReplayStat label="Determinism" value={state === "matched" ? "Matched" : compared ? "Failed" : "Not checked"} tone={compared ? (state === "matched" ? "argon" : "crit") : "default"} />
                <ReplayStat label="Impacted Assets" value={impactedAssets.length.toString()} />
              </div>
            </div>
            <div role="status" data-testid="replay-state" data-state={state} className="mt-5 inline-flex items-center gap-2 border px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-bone)]" style={{ borderColor: replayCopy.tone === "default" ? "var(--praxis-line)" : `var(--praxis-${replayCopy.tone})` }}>
              <ShieldCheck size={12} />
              {replayCopy.detail}
              {state === "changed" && changedFields.length > 0 ? ` Changed: ${changedFields.join(", ")}.` : null}
            </div>
          </section>

          <section className="grid grid-cols-12 grid-flow-dense gap-5 py-20 md:py-24">
            <div className="col-span-12 md:col-span-6 xl:col-span-3">
              <ReplayStat label="Record Source" value={mode === "live" ? "Backend" : "Demo"} tone={mode === "live" ? "argon" : "plasma"} />
            </div>
            <div className="col-span-12 md:col-span-6 xl:col-span-3">
              <ReplayStat label="Asset" value={payload.original_event?.asset_id || "n/a"} />
            </div>
            <div className="col-span-12 md:col-span-6 xl:col-span-3">
              <ReplayStat label="Site" value={payload.original_event?.site || "n/a"} />
            </div>
            <div className="col-span-12 md:col-span-6 xl:col-span-3">
              <ReplayStat label="Replay Status" value={replayCopy.label} tone={replayCopy.tone} />
            </div>
          </section>

          <section className="grid grid-cols-12 grid-flow-dense gap-5 py-20 md:py-24">
            <div className="col-span-12 xl:col-span-7">
              <div className="overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.92),rgba(10,10,20,0.86))] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--praxis-mute)]">Replay Proof</div>
                    <div className="mt-2 font-display text-[24px] tracking-[-0.03em] text-[var(--praxis-bone)]">Stored and replayed hashes, side by side.</div>
                  </div>
                  <Pill tone={replayCopy.tone}>{replayCopy.label}</Pill>
                </div>
                <div className="mt-5 flex flex-col gap-3">
                  <div className="grid grid-cols-1 grid-flow-dense gap-3 border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-4 md:grid-cols-[150px_110px_minmax(0,1fr)] md:items-center">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">Stored Hash</div>
                    <Pill tone="plasma">{payload.demo ? "sample" : payload.stored_replay_hash ? "recorded" : "missing"}</Pill>
                    <div className="mono-data min-w-0 break-all text-[13px] leading-6 text-[var(--praxis-bone)]">{payload.stored_replay_hash || "Unavailable"}</div>
                  </div>
                  <div className="grid grid-cols-1 grid-flow-dense gap-3 border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-4 md:grid-cols-[150px_110px_minmax(0,1fr)] md:items-center">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">Replayed Hash</div>
                    <Pill tone={hashesMatch ? "argon" : compared ? replayCopy.tone : "default"}>{hashesMatch ? "matched" : compared ? "drift" : "not run"}</Pill>
                    <div className="mono-data min-w-0 break-all text-[13px] leading-6 text-[var(--praxis-bone)]">{payload.replayed_hash || "No replay was run"}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-span-12 xl:col-span-5">
              <div className="overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.92),rgba(10,10,20,0.86))] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--praxis-mute)]">Event Context</div>
                    <div className="mt-2 font-display text-[24px] tracking-[-0.03em] text-[var(--praxis-bone)]">The original event stays visible beside the record.</div>
                  </div>
                  <Pill tone="argon"><TrendUp size={12} /> {payload.original_event?.severity || "unknown"}</Pill>
                </div>
                <div className="mt-5 flex flex-col gap-3">
                  <div className="grid grid-cols-1 grid-flow-dense gap-3 border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-4 md:grid-cols-[130px_110px_minmax(0,1fr)] md:items-center">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">{payload.original_event?.site || "Unknown"}</div>
                    <Pill tone="plasma">{payload.original_event?.asset_id || "Unresolved asset"}</Pill>
                    <div className="text-[14px] leading-6 text-[var(--praxis-bone)]">{payload.original_event?.event_type?.replace(/[_-]+/g, " ") || "No event context"}</div>
                  </div>
                  <div className="grid grid-cols-1 grid-flow-dense gap-3 border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-4 md:grid-cols-[130px_minmax(0,1fr)] md:items-center">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">Replayed At</div>
                    <div className="text-[14px] leading-6 text-[var(--praxis-bone)]">{payload.replayed_at ? fmtTs(payload.replayed_at) : "Unavailable"}</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-12 grid-flow-dense gap-5 py-20 md:py-24">
            <div className="col-span-12 xl:col-span-5">
              <div className="overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.92),rgba(10,10,20,0.86))] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--praxis-mute)]">Operator Calibration</div>
                    <div className="mt-2 font-display text-[24px] tracking-[-0.03em] text-[var(--praxis-bone)]">Human review remains in the replay loop.</div>
                  </div>
                  <Pill>{payload.feedback.length} notes</Pill>
                </div>
                <div className="mt-5 flex flex-col gap-3">
                  {payload.feedback.length === 0 ? (
                    <div className="border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-5 text-sm text-[var(--praxis-muted)]">No feedback yet.</div>
                  ) : (
                    payload.feedback.map((feedback, index) => {
                      const positive = feedback.feedback_type === "approve" || feedback.feedback_type === "ack";
                      return (
                        <div key={`${feedback.feedback_ts || feedback.created_at}-${index}`} className="border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">{feedback.operator_id ?? feedback.actor ?? "operator"}</div>
                            <Pill tone={positive ? "argon" : "plasma"}>{feedback.feedback_type}</Pill>
                          </div>
                          {feedback.feedback_note || feedback.note ? <div className="mt-3 text-[14px] leading-6 text-[var(--praxis-bone)]">{feedback.feedback_note ?? feedback.note}</div> : null}
                          <div className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-muted)]">{fmtTs(feedback.feedback_ts || feedback.created_at || "")}</div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="col-span-12 xl:col-span-7">
              {explanation ? (
                <DecisionExplanationPanel explanation={explanation} />
              ) : (
                <div className="border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-5 text-sm text-[var(--praxis-muted)]">
                  No decision explanation is recorded for this replay.
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.92),rgba(10,10,20,0.86))] px-5 py-20 md:py-24">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--praxis-mute)]">Impacted Dependencies</div>
                    <div className="mt-2 font-display text-[24px] tracking-[-0.03em] text-[var(--praxis-bone)]">The downstream footprint stays attached to the replay artifact.</div>
                </div>
                <Link href="/audit" className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)] transition-transform duration-700 hover:translate-x-1 hover:text-[var(--praxis-bone)]">
                  Explore audit stream
                  <ArrowSquareOut size={12} />
                </Link>
              </div>
              <div className="mt-5 grid grid-cols-1 grid-flow-dense gap-3 lg:grid-cols-3">
              {impactedAssets.length === 0 ? (
                <div className="border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-5 text-sm text-[var(--praxis-muted)]">No impacted dependencies.</div>
              ) : (
                impactedAssets.map((asset, index) => (
                  <div
                    key={`${asset.asset_name}-${index}`}
                    className="overflow-hidden border border-[var(--praxis-line)] bg-[rgba(10,10,20,0.54)] px-4 py-4"
                  >
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">{asset.relationship || "supports"} · depth {asset.depth ?? "?"}</div>
                    <div className="mt-2 text-[15px] leading-6 text-[var(--praxis-bone)]">{asset.asset_name || "Unknown asset"}</div>
                    <div className="mt-4">
                      <Pill>{asset.criticality || "unknown"}</Pill>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </WorkbenchShell>
  );
}
