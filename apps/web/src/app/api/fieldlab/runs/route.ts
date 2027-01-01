import { NextResponse } from "next/server";
import { IS_VERCEL_RUNTIME, markSample, proxyBackend } from "@/app/api/_lib/praxis-server";
import { getDemoRun } from "@/lib/praxis-demo-data";
import { DEMO_PACK_IDS } from "@/lib/run-pack";

function requestedPack(body: string): string {
  try {
    return JSON.parse(body)?.solution_pack_id ?? "manufacturing-printer-gpo";
  } catch {
    return "manufacturing-printer-gpo";
  }
}

export async function POST(request: Request) {
  const body = await request.text();
  const demoResponse = () => NextResponse.json(getDemoRun(requestedPack(body)));

  if (!IS_VERCEL_RUNTIME) {
    return proxyBackend(
      "/api/fieldlab/runs",
      { method: "POST", body, headers: { "Content-Type": "application/json" } },
      demoResponse,
    );
  }

  return markSample(demoResponse());
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const packId = searchParams.get("pack");
  const demoRuns = packId
    ? [getDemoRun(packId)]
    : DEMO_PACK_IDS.map((id) => getDemoRun(id));

  if (!IS_VERCEL_RUNTIME) {
    return proxyBackend("/api/fieldlab/runs", undefined, () => NextResponse.json({ runs: demoRuns }));
  }

  return markSample(NextResponse.json({ runs: demoRuns }));
}
