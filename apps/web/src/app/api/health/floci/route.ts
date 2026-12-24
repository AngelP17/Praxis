import { NextResponse } from "next/server";
import { getDemoRoutePayload, IS_VERCEL_RUNTIME, markSample, proxyBackend } from "@/app/api/_lib/praxis-server";

function demoHealthResponse() {
  return markSample(NextResponse.json(getDemoRoutePayload("manufacturing-printer-gpo").health));
}

export async function GET() {
  if (IS_VERCEL_RUNTIME) return demoHealthResponse();
  // An unhealthy or unreachable backend is passed on as it is.
  return proxyBackend("/health/floci", undefined, demoHealthResponse);
}
