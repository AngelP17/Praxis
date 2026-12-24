import type { PraxisProof } from "@/lib/praxis-client";

/** The signal scores recorded in the proof, drawn as they are, with no invented parts. */
export function DecisionSignals({ proof }: { proof: PraxisProof }) {
  const recorded = proof.decision.signals;
  const signals = Object.entries((recorded ?? {}) as Record<string, unknown>).filter(
    (entry): entry is [string, number] => typeof entry[1] === "number",
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--praxis-mute)]">
        Decision signals &middot; recorded in the proof
      </div>
      {signals.length === 0 ? (
        <p className="text-sm text-[var(--praxis-mute)]">This proof records no signal scores.</p>
      ) : (
        <div className="flex flex-col gap-[9px]">
          {signals.map(([name, value]) => (
            <div key={name} className="grid grid-flow-dense grid-cols-[minmax(0,220px)_1fr_44px] items-center gap-3 font-mono text-[11px]">
              <span className="truncate text-[var(--praxis-bone)]">{name.replace(/_/g, " ")}</span>
              <div className="h-[6px] bg-[var(--praxis-line)]">
                <div className="h-full bg-[var(--praxis-plasma)]" style={{ width: `${Math.min(Math.max(value, 0), 1) * 100}%` }} />
              </div>
              <span className="text-right text-[var(--praxis-bone)]">{value.toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
