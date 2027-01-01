import { NextResponse } from "next/server";
import { IS_VERCEL_RUNTIME, markSample, proxyBackend } from "@/app/api/_lib/praxis-server";
import { getDemoActionCapture } from "@/lib/praxis-demo-data";
import { packForRun } from "@/lib/run-pack";

function requestedStatus(body: string) {
  try {
    return JSON.parse(body)?.status ?? "approved";
  } catch {
    return "approved";
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ runId: string }> },
) {
  const { runId } = await params;
  const body = await request.text();
  const demoResponse = () =>
    NextResponse.json(getDemoActionCapture(runId, packForRun(runId), requestedStatus(body)));

  if (!IS_VERCEL_RUNTIME) {
    return proxyBackend(
      `/api/fieldlab/runs/${runId}/action`,
      { method: "POST", body, headers: { "Content-Type": "application/json" } },
      demoResponse,
    );
  }

  return markSample(demoResponse());
}
