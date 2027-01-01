"use client";

import { useParams, useSearchParams } from "next/navigation";
import { ReadoutBoard } from "@/components/praxis/workbench/ReadoutBoard";
import { packForRun } from "@/lib/run-pack";

export default function ExecutiveReadoutRunPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const runId = (params.runId as string) ?? "unknown";
  const packId = packForRun(runId, searchParams.get("pack"));
  return <ReadoutBoard packId={packId} runId={runId} />;
}
