"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useProof } from "@/lib/hooks/useProof";
import { useSolutionPacks } from "@/lib/hooks/useSolutionPacks";
import { proofStatus } from "@/lib/proof-status";
import { useShowingSampleData } from "@/lib/sample-data";
import { useDashboardData } from "@/lib/hooks/use-dashboard-data";
import { formatCurrency, formatPercent } from "@/lib/praxis-client";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { ErrorState } from "@/components/error-state";
import { WorkbenchShell, TopbarTitle, PrimaryAction, GhostAction } from "./WorkbenchShell";
import { DecisionSignals } from "./DecisionSignals";
import { ProofNarrativeStrip } from "@/components/praxis/ProofNarrativeStrip";
import { ProofJourneyTimeline } from "@/components/praxis/ProofJourneyTimeline";

function MetricCard({ label, value, delta, deltaColor }: { label: string; value: string; delta: string; deltaColor?: string }) {
  return (
    <article className="flex min-h-[124px] flex-col gap-[10px] overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.96),rgba(10,10,20,0.94))] p-[18px]">
      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">{label}</div>
      <div className="font-display text-[38px] font-medium leading-none tracking-[-0.025em]">{value}</div>
      <div className="mt-auto flex items-center justify-between">
        <span className="font-mono text-[10px]" style={{ color: deltaColor ?? "var(--praxis-mute)" }}>{delta}</span>
      </div>
    </article>
  );
}

export function OverviewBoard({
  packId: propPackId,
  runId,
  variant = "overview",
}: {
  packId?: string;
  runId?: string;
  variant?: "overview" | "dashboard";
}) {
  const searchParams = useSearchParams();
  const packId = propPackId ?? searchParams.get("pack") ?? "manufacturing-printer-gpo";
  const { proof, verification, loading, error, reload } = useProof(packId);
  const { packs } = useSolutionPacks();
  const dashboard = useDashboardData();
  const showingSample = useShowingSampleData();
  const activePack = packs.find((p) => p.id === packId);

  if (loading) return <WorkbenchShell topbar={<TopbarTitle title="Operational Overview" subtitle="Loading…" />}><div className="p-8"><LoadingSkeleton /></div></WorkbenchShell>;
  if (error || !proof) return <WorkbenchShell topbar={<TopbarTitle title="Operational Overview" subtitle="Error" />}><div className="p-8"><ErrorState title="Proof unavailable" message={error?.message ?? "Could not load proof"} onRetry={reload} /></div></WorkbenchShell>;

  const evidenceTrust = proof.evidence.evidence_trust;
  const annualValue = formatCurrency(proof.value_case.estimated_annual_value);
  const eventsTotal = proof.evidence.raw_events;
  const ontologyObjects = proof.ontology.objects_created;
  const proofShort = proof.proof_hash.slice(7, 15);
  const packName = activePack?.name ?? packId;
  const runId_ = runId ?? proof.run_id;
  const sites = proof.evidence.sources.length;
  const isDashboard = variant === "dashboard";

  const activeRuns = dashboard.metrics?.incidentCount ?? "n/a";
  const openTickets = dashboard.metrics?.openTickets ?? 0;
  const criticalTickets = dashboard.metrics?.criticalTickets ?? 0;
  const signalQuality = dashboard.metrics && openTickets > 0
    ? Math.max(0, Math.min(1, 1 - criticalTickets / openTickets))
    : null;
  const status = proofStatus(verification);
  const systemStatus = dashboard.metrics?.systemStatus;
  const readiness =
    systemStatus === "healthy"
      ? "metrics nominal"
      : systemStatus === "degraded"
        ? "attention required"
        : systemStatus === "critical"
          ? "critical load"
          : null;
  const readinessDelta = readiness ? `${showingSample ? "sample" : "live"} ${readiness}` : "no live metrics";
  const readinessColor =
    systemStatus === "healthy" && !showingSample
      ? "var(--praxis-argon)"
      : systemStatus === "critical"
        ? "var(--praxis-crit)"
        : "var(--praxis-mute)";

  const topbarRight = (
    <>
      {isDashboard ? (
        <>
          <GhostAction href="/solution-packs">Portfolio · {packs.length} packs</GhostAction>
          <GhostAction href="/field-workbench">{sites} evidence sources</GhostAction>
        </>
      ) : (
        <>
          <GhostAction href="/console">Console</GhostAction>
          <GhostAction href={`/proof/${runId_}`}>{sites} sources</GhostAction>
        </>
      )}
      <PrimaryAction href={isDashboard ? "/field-workbench" : `/executive-readout/${runId_}`}>
        {isDashboard ? "Open proof run" : "Open readout"}
      </PrimaryAction>
    </>
  );

  const title = isDashboard ? "Portfolio Dashboard" : "Operational Overview";
  const subtitle = isDashboard
    ? `Multi-pack posture · ${packs.length} packs · ${sites} evidence sources`
    : `${sites} evidence sources · active runs: ${activeRuns}`;

  return (
    <WorkbenchShell
      runId={runId_}
      packName={packName}
      topbar={<TopbarTitle title={title} subtitle={subtitle} right={topbarRight} />}
    >
      <ProofNarrativeStrip proof={proof} packName={packName} />
      <div className="grid grid-cols-1 grid-flow-dense auto-rows-min gap-[14px] p-[26px] md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Mission Readiness"
          value={formatPercent(evidenceTrust)}
          delta={readinessDelta}
          deltaColor={readinessColor}
        />
        <MetricCard
          label="Active Operations"
          value={String(activeRuns)}
          delta={dashboard.metrics ? `${openTickets} open tickets from ${sites} evidence sources` : "no live metrics"}
        />
        <MetricCard
          label="Signal Quality"
          value={signalQuality === null ? "n/a" : formatPercent(signalQuality)}
          delta={dashboard.metrics ? `${criticalTickets} critical signals` : "no live metrics"}
        />

        <article className="row-span-2 overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.96),rgba(10,10,20,0.94))] p-[18px]">
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">Evidence sources &middot; in this proof</div>
          <div className="mt-2 font-display text-[30px] font-medium">{sites} sources</div>
          <div className="mt-4 flex flex-col gap-[10px]">
            {proof.evidence.sources.map((source) => (
              <Link key={source} href={`/proof/${runId_}`} className="flex items-center gap-3 border border-[var(--praxis-line)] bg-[var(--praxis-obsidian)] px-3 py-[10px] transition-transform duration-700 ease-out hover:translate-x-1">
                <span className="block h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--praxis-plasma)]" />
                <div className="min-w-0 truncate text-[12.5px] font-medium">{source.replace(/_/g, " ")}</div>
              </Link>
            ))}
          </div>
        </article>

        <article className="col-span-1 border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.96),rgba(10,10,20,0.94))] p-[18px] md:col-span-2 lg:col-span-3">
          <DecisionSignals proof={proof} />
        </article>

        <div className="col-span-1 md:col-span-2 lg:col-span-4">
          <ProofJourneyTimeline proof={proof} />
        </div>

        <MetricCard label="Events ingested" value={String(eventsTotal)} delta="recorded in the proof" />
        <MetricCard label="Ontology objects" value={String(ontologyObjects)} delta={`${proof.ontology.links_created} links`} deltaColor="var(--praxis-argon)" />
        <MetricCard label="Annual value" value={annualValue} delta={`conf ${proof.value_case.confidence.toFixed(2)}`} deltaColor="var(--praxis-plasma)" />
        <MetricCard label="Proof hash" value={proofShort} delta={status.label} deltaColor={status.tone === "default" ? undefined : `var(--praxis-${status.tone})`} />
      </div>
    </WorkbenchShell>
  );
}
