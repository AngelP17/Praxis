export const DEMO_PACK_IDS = [
  "manufacturing-printer-gpo",
  "network-edge-failover",
  "identity-onboarding-drift",
  "database-failover-lag",
] as const;

/**
 * Pack a run belongs to. `queryPack` is the page's `?pack=` value and wins.
 * Demo and proof run ids contain the pack id, with `-` or `_`. Live run ids
 * (`fieldlab_run_<hex>`) do not, so a link to a live run has to pass `?pack=`.
 */
export function packForRun(runId: string, queryPack?: string | null): string {
  const id = runId.replaceAll("_", "-");
  return queryPack || (DEMO_PACK_IDS.find((packId) => id.includes(packId)) ?? DEMO_PACK_IDS[0]);
}
