import { NextResponse } from "next/server";
import { getDemoRoutePayload, IS_VERCEL_RUNTIME, markSample, proxyBackend } from "@/app/api/_lib/praxis-server";

export async function GET() {
  if (!IS_VERCEL_RUNTIME) {
    return proxyBackend(
      "/api/solution-packs",
      undefined,
      () => NextResponse.json(getDemoRoutePayload("manufacturing-printer-gpo").packs),
    );
  }

  return markSample(NextResponse.json(getDemoRoutePayload("manufacturing-printer-gpo").packs));
}
