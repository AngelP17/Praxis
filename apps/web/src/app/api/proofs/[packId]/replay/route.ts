import { NextResponse } from "next/server";
import { getDemoRoutePayload, IS_VERCEL_RUNTIME, proxyBackend } from "@/app/api/_lib/praxis-server";

// Sample data, marked as such: no replay ran behind this response.
function demoReplayResponse(packId: string) {
  const proof = getDemoRoutePayload(packId).proof;
  return NextResponse.json({
    demo: true,
    equal: true,
    hash_a: proof.proof_hash,
    hash_b: proof.proof_hash,
    pack_id: packId,
  });
}

async function handleReplay(packId: string) {
  if (IS_VERCEL_RUNTIME) return demoReplayResponse(packId);

  // proxyBackend uses the demo response only in demo mode or when no backend is
  // configured. A mismatch or an error from a real backend is passed on as is.
  const proxied = await proxyBackend(
    `/api/proofs/${packId}/replay`,
    { method: "POST" },
    () => demoReplayResponse(packId),
  );
  try {
    return NextResponse.json(await proxied.json(), { status: proxied.status });
  } catch {
    return NextResponse.json({ error: "Invalid backend response" }, { status: 502 });
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ packId: string }> },
) {
  const { packId } = await params;
  return handleReplay(packId);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ packId: string }> },
) {
  const { packId } = await params;
  return handleReplay(packId);
}
