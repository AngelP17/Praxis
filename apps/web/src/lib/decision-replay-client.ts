import { authFetch, usesDirectBackend } from "@/lib/api";
import {
  loadBackendReplay,
  type DecisionReplay,
  type DecisionReplayResult,
} from "@/lib/decision-replay";
import { noteSampleData } from "@/lib/sample-data";

/** Load a replay for the page on screen, through the web route or a direct backend. */
export async function fetchDecisionReplay(id: string): Promise<DecisionReplayResult> {
  let result: DecisionReplayResult;
  if (usesDirectBackend()) {
    result = await loadBackendReplay(id, authFetch);
  } else {
    try {
      const response = await authFetch(`/api/decisions/${encodeURIComponent(id)}/replay`, {
        method: "POST",
        cache: "no-store",
      });
      if (response.status === 404) return { outcome: "not_found" };
      if (!response.ok) return { outcome: "unavailable" };
      result = { outcome: "loaded", replay: (await response.json()) as DecisionReplay };
    } catch {
      return { outcome: "unavailable" };
    }
  }
  if (result.outcome === "loaded" && result.replay.demo) noteSampleData();
  return result;
}
