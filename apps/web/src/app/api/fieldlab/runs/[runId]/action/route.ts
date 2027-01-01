import { NextResponse } from "next/server";
import { IS_VERCEL_RUNTIME, markSample, proxyBackend } from "@/app/api/_lib/praxis-server";
import { getDemoActionCapture } from "@/lib/praxis-demo-data";
import { packForRun } from "@/lib/run-pack";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ runId: string }> },
) {
  const { runId } = await params;
  const packId = packForRun(runId);

  if (!IS_VERCEL_RUNTIME) {
    const bodyClone = request.clone();
    const body = await request.json().catch(() => ({}));
    const status = body?.status ?? "approved";
    return proxyBackend(`/api/fieldlab/runs/${runId}/action`, {
      method: "POST",
      body: bodyClone.body,
    } as RequestInit, () => NextResponse.json(getDemoActionCapture(runId, packId, status)));
  }

  const body = await request.json().catch(() => ({}));
  const status = body?.status ?? "approved";

  return markSample(NextResponse.json(getDemoActionCapture(runId, packId, status)));
}
