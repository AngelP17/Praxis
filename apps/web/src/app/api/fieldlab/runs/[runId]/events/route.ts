import { NextResponse } from "next/server";
import { forwardToBackend, IS_VERCEL_RUNTIME, markSample, proxyBackend } from "@/app/api/_lib/praxis-server";
import { getDemoTimeline } from "@/lib/praxis-demo-data";
import { packForRun } from "@/lib/run-pack";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ runId: string }> },
) {
  const { runId } = await params;
  const packId = packForRun(runId);

  if (!IS_VERCEL_RUNTIME) {
    return proxyBackend(
      `/api/fieldlab/runs/${runId}/events`,
      undefined,
      () => NextResponse.json(getDemoTimeline(packId, runId)),
    );
  }

  return markSample(NextResponse.json(getDemoTimeline(packId, runId)));
}

export { forwardToBackend as POST };
