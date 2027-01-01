"use client";

import { useParams, useSearchParams } from "next/navigation";
import { ConsoleBoard } from "@/components/praxis/workbench/ConsoleBoard";
import { packForRun } from "@/lib/run-pack";

export default function FieldWorkbenchRunPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const runId = (params.runId as string) ?? "unknown";
  const packId = packForRun(runId, searchParams.get("pack"));
  return <ConsoleBoard packId={packId} />;
}
