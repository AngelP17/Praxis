"use client";

import { useState, useCallback } from "react";
import { BracketsCurly, Check, Copy } from "@phosphor-icons/react";
import { PraxisMark } from "./PraxisMark";
import { IS_DEMO_MODE } from "@/lib/demo-mode";
import { authFetch } from "@/lib/api";

type ReplayResult =
  | { state: "verified"; hash: string }
  | { state: "diverged" }
  | { state: "unavailable" }
  | { state: "demo" };

const REPLAY_STYLES: Record<ReplayResult["state"], string> = {
  verified: "border-[var(--praxis-mint)] bg-[rgba(62,255,168,0.04)] text-[var(--praxis-mint)]",
  diverged: "border-[var(--praxis-crit)] bg-[rgba(239,68,68,0.04)] text-[var(--praxis-crit)]",
  unavailable: "border-[var(--praxis-crit)] text-[var(--praxis-crit)]",
  demo: "border-[var(--praxis-violet)] text-[var(--praxis-violet)]",
};

function readReplayResult(data: {
  demo?: boolean;
  equal?: boolean;
  error?: string;
  hash_a?: string;
}): ReplayResult {
  if (data.demo) return { state: "demo" };
  if (data.error || typeof data.equal !== "boolean" || !data.hash_a) return { state: "unavailable" };
  return data.equal ? { state: "verified", hash: data.hash_a } : { state: "diverged" };
}

function replayLabel(result: ReplayResult | null) {
  switch (result?.state) {
    case "verified":
      return `Determinism Verified: ${result.hash.slice(0, 22)}…`;
    case "diverged":
      return "Determinism Failed: Hashes Diverge";
    case "unavailable":
      return "Replay Check Unavailable: Nothing Was Verified";
    case "demo":
      return "Demo Data: No Replay Was Run";
    default:
      return "Check Replay Determinism";
  }
}

interface CurlWidgetProps {
  packId?: string;
  showDeterminism?: boolean;
}

export function CurlWidget({
  packId = "manufacturing-printer-gpo",
  showDeterminism = true,
}: CurlWidgetProps) {
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [replayResult, setReplayResult] = useState<ReplayResult | null>(null);

  const verifyCommand = `uvx --from ./packages/cli/praxis_verify praxis-verify artifacts/latest/${packId}/praxis_proof.json`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(verifyCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDeterminismCheck = useCallback(async () => {
    setChecking(true);
    setReplayResult(null);

    try {
      if (IS_DEMO_MODE) {
        setReplayResult({ state: "demo" });
        return;
      }
      const res = await authFetch(`/api/proofs/${packId}/replay`, { method: "POST" });
      setReplayResult(res.ok ? readReplayResult(await res.json()) : { state: "unavailable" });
    } catch {
      setReplayResult({ state: "unavailable" });
    } finally {
      setChecking(false);
    }
  }, [packId]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 border border-[var(--praxis-line)] bg-[var(--praxis-bg)] px-4 py-3">
        <BracketsCurly className="h-5 w-5 text-[var(--praxis-violet)] shrink-0" />
        <code className="flex-1 overflow-x-auto font-mono text-xs text-[var(--praxis-muted)]">
          {verifyCommand}
        </code>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 border border-[var(--praxis-line)] px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--praxis-muted)] transition-all duration-700 hover:scale-105 hover:text-[var(--praxis-bone)]"
        >
          {copied ? <Check className="h-3 w-3 text-[var(--praxis-mint)]" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      {showDeterminism && (
        <button
          onClick={handleDeterminismCheck}
          disabled={checking}
          className={`flex items-center gap-2 w-full border p-3 font-mono text-[10px] uppercase tracking-[0.1em] transition-all duration-700 ${
            replayResult
              ? REPLAY_STYLES[replayResult.state]
              : "border-[var(--praxis-line)] text-[var(--praxis-muted)] hover:scale-105"
          }`}
        >
          <PraxisMark size={16} />
          {checking ? "Checking replay determinism" : replayLabel(replayResult)}
        </button>
      )}
    </div>
  );
}
