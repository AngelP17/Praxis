"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/error-state";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { fetchDecisionReplay } from "@/lib/decision-replay-client";
import { REPLAY_STATE_COPY, type DecisionReplayResult } from "@/lib/decision-replay";
import { PraxisReplayWorkbench } from "./replay-workbench";
import { TopbarTitle, WorkbenchShell } from "./WorkbenchShell";

// Loaded in the browser because the sign-in token lives there, not on the server.
export function ReplayLoader({ id }: { id: string }) {
  const [result, setResult] = useState<DecisionReplayResult | null>(null);

  const load = useCallback(async () => {
    setResult(null);
    setResult(await fetchDecisionReplay(id));
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (result?.outcome === "loaded") return <PraxisReplayWorkbench id={id} payload={result.replay} />;

  const missing = result?.outcome === "not_found";
  return (
    <WorkbenchShell runId={id} topbar={<TopbarTitle title="Replay Forensics" subtitle="Event trail, decision drift, and operator review" />}>
      <div className="p-4 sm:p-6 lg:p-8">
        {result ? (
          <ErrorState
            title={missing ? "Nothing to replay" : REPLAY_STATE_COPY.unavailable.label}
            message={missing ? `The backend has no decision recorded for ${id}.` : REPLAY_STATE_COPY.unavailable.detail}
            onRetry={load}
          />
        ) : (
          <LoadingSkeleton />
        )}
      </div>
    </WorkbenchShell>
  );
}
