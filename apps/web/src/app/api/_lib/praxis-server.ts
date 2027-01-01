import { headers } from "next/headers";

import {
  DEMO_HEALTH,
  DEMO_PACKS,
  getDemoPipelineCompletion,
  getDemoProof,
} from "@/lib/praxis-demo-data";
import { SAMPLE_DATA_HEADER, SAMPLE_DATA_VALUE } from "@/lib/sample-data-header";

export const IS_VERCEL_RUNTIME = process.env.VERCEL === "1";

function resolvedApiBaseUrl() {
  const rawApiBase = process.env.API_INTERNAL_URL || "http://127.0.0.1:8000";
  return rawApiBase.replace(/\/api\/?$/, "");
}

export function buildBackendUrl(pathname: string) {
  return `${resolvedApiBaseUrl()}${pathname}`;
}

/** Demo answers are used only in demo mode or when no backend is configured. */
export function usesDemoFallback() {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "1" || !process.env.API_INTERNAL_URL;
}

/** Mark an answer as sample data, so no page can mistake it for a backend result. */
export function markSample<T extends Response>(response: T): T {
  response.headers.set(SAMPLE_DATA_HEADER, SAMPLE_DATA_VALUE);
  return response;
}

export async function proxyBackend(
  pathname: string,
  init?: RequestInit,
  demoFallback?: () => Response,
) {
  const shouldFailFastToDemo = Boolean(demoFallback && usesDemoFallback());
  const controller = shouldFailFastToDemo ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 1200) : null;
  try {
    // Forward the caller's bearer token so authenticated backend routes work
    // through the proxy; explicit init headers still take precedence.
    let authorization: string | null = null;
    try {
      authorization = (await headers()).get("authorization");
    } catch {
      authorization = null;
    }
    const response = await fetch(buildBackendUrl(pathname), {
      ...init,
      cache: "no-store",
      signal: init?.signal ?? controller?.signal,
      headers: {
        ...(authorization ? { authorization } : {}),
        ...(init?.headers ?? {}),
      },
    });

    if (!response.ok && demoFallback && shouldFailFastToDemo) {
      return markSample(demoFallback());
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } catch {
    if (demoFallback && shouldFailFastToDemo) {
      return markSample(demoFallback());
    }
    return new Response(JSON.stringify({ error: "Backend unavailable" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

/** Headers that belong to one connection, or to a body that fetch encodes or decodes again. */
const CONNECTION_HEADERS = [
  "accept-encoding",
  "connection",
  "content-encoding",
  "content-length",
  "expect",
  "host",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
];

function withoutConnectionHeaders(source: Headers) {
  const copy = new Headers(source);
  CONNECTION_HEADERS.forEach((name) => copy.delete(name));
  return copy;
}

/**
 * Route handler that sends the request to the same path on the backend as it is,
 * and streams the answer back. The hosted demo has no backend, so there it is a 404.
 */
export async function forwardToBackend(request: Request) {
  if (IS_VERCEL_RUNTIME) return Response.json({ detail: "Not Found" }, { status: 404 });
  const { pathname, search } = new URL(request.url);
  const init: RequestInit & { duplex: "half" } = {
    method: request.method,
    headers: withoutConnectionHeaders(request.headers),
    body: request.body,
    duplex: "half",
    cache: "no-store",
    redirect: "manual",
    signal: request.signal,
  };
  try {
    const response = await fetch(buildBackendUrl(`${pathname}${search}`), init);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: withoutConnectionHeaders(response.headers),
    });
  } catch {
    return Response.json({ error: "Backend unavailable" }, { status: 502 });
  }
}

export function sseHeaders() {
  return {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };
}

export function getDemoRoutePayload(packId: string) {
  const proof = getDemoProof(packId);
  return {
    proof,
    completion: getDemoPipelineCompletion(packId, proof.run_id),
    health: DEMO_HEALTH,
    packs: DEMO_PACKS,
  };
}
