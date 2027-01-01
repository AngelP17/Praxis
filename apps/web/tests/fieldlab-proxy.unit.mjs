import assert from "node:assert/strict";
import { createServer } from "node:http";
import { registerHooks } from "node:module";
import { after, before, test } from "node:test";

const SRC = new URL("../src/", import.meta.url);

// The routes are written for Next's bundler. Resolve "@/" imports, file names
// without an extension and JSON imports the way it does, so the real files run here.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/^next\/[a-z]+$/.test(specifier)) return nextResolve(`${specifier}.js`, context);
    if (!/^(@|\.\.?)\//.test(specifier)) return nextResolve(specifier, context);
    const url = specifier.startsWith("@/")
      ? new URL(specifier.slice(2), SRC)
      : new URL(specifier, context.parentURL);
    if (!url.href.startsWith(SRC.href)) return nextResolve(specifier, context);
    if (url.pathname.endsWith(".json")) {
      return { url: url.href, format: "json", importAttributes: { type: "json" }, shortCircuit: true };
    }
    return nextResolve(url.pathname.endsWith(".ts") ? url.href : `${url.href}.ts`, context);
  },
});

const received = [];
const backend = createServer((request, response) => {
  const chunks = [];
  request.on("data", (chunk) => chunks.push(chunk));
  request.on("end", () => {
    received.push({
      method: request.method,
      url: request.url,
      contentType: request.headers["content-type"],
      body: Buffer.concat(chunks).toString("utf-8"),
    });
    response.writeHead(201, { "Content-Type": "application/json" });
    response.end('{"from":"backend"}');
  });
});

before(async () => {
  await new Promise((resolve) => backend.listen(0, "127.0.0.1", resolve));
  // With a backend configured, a failed request must surface and not fall back to sample data.
  process.env.API_INTERNAL_URL = `http://127.0.0.1:${backend.address().port}`;
  delete process.env.VERCEL;
  delete process.env.NEXT_PUBLIC_DEMO_MODE;
});

after(() => backend.close());

async function postThrough(route, path, payload, params) {
  const { POST } = await import(new URL(`app/api/fieldlab/runs/${route}`, SRC).href);
  const body = JSON.stringify(payload);
  const request = new Request(`http://web.test${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  const response = await POST(request, { params: Promise.resolve(params) });

  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { from: "backend" });
  assert.deepEqual(received.pop(), { method: "POST", url: path, contentType: "application/json", body });
}

test("creating a run reaches the backend with its body", () =>
  postThrough("route.ts", "/api/fieldlab/runs", { solution_pack_id: "network-edge-failover" }, {}));

test("recording an action reaches the backend with its body", () =>
  postThrough(
    "[runId]/action/route.ts",
    "/api/fieldlab/runs/fieldlab_run_0123456789ab/action",
    { action: "approve_remediation", status: "approved", actor: "operator", note: "reviewed" },
    { runId: "fieldlab_run_0123456789ab" },
  ));
