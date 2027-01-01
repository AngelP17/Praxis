import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

import { SRC } from "./support/src-loader.mjs";

const received = [];
const backend = createServer((request, response) => {
  const chunks = [];
  request.on("data", (chunk) => chunks.push(chunk));
  request.on("end", () => {
    received.push({
      method: request.method,
      url: request.url,
      authorization: request.headers.authorization,
      contentType: request.headers["content-type"],
      body: Buffer.concat(chunks).toString("utf-8"),
    });
    if (request.url === "/api/decisions/stream") {
      // Stays open, as the live stream does.
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      response.write("event: decision_evaluated\n\n");
      request.on("close", () => backend.emit("stream-closed"));
      return;
    }
    response.writeHead(request.url.includes("missing") ? 404 : 200, { "Content-Type": "application/json" });
    response.end('{"from":"backend"}');
  });
});

let route;

before(async () => {
  await new Promise((resolve) => backend.listen(0, "127.0.0.1", resolve));
  delete process.env.VERCEL;
  delete process.env.NEXT_PUBLIC_DEMO_MODE;
  delete process.env.API_INTERNAL_URL;
  route = await import(new URL("app/api/[...path]/route.ts", SRC).href);
  // Set after the module loads: an image built without the address has to pick it up when it runs.
  process.env.API_INTERNAL_URL = `http://127.0.0.1:${backend.address().port}`;
});

after(() => {
  backend.closeAllConnections();
  backend.close();
});

function call(method, path, body, signal) {
  return route[method](
    new Request(`http://web.test${path}`, {
      method,
      signal,
      headers: { authorization: "Bearer token", ...(body ? { "Content-Type": "application/json" } : {}) },
      body,
    }),
  );
}

test("the build bakes no backend address into its rewrites", async () => {
  const config = createRequire(import.meta.url)("../next.config.js");
  process.env.API_INTERNAL_URL = `http://127.0.0.1:${backend.address().port}`;
  assert.doesNotMatch(JSON.stringify(await config.rewrites()), /https?:/);
});

test("routes without a handler reach the backend with method, query, sign-in and body", async () => {
  for (const [method, path, body] of [
    ["POST", "/api/decisions/evaluate", '{"source":"test"}'],
    ["PUT", "/api/tickets/IT-20270001/move", '{"status":"Closed"}'],
    ["PATCH", "/api/deployment-plans/a%2Fb?force=1", '{"status":"done"}'],
    ["GET", "/api/replay/tickets/IT-20270001?limit=2", undefined],
    ["DELETE", "/api/deployment-plans/plan-1", undefined],
  ]) {
    const response = await call(method, path, body);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { from: "backend" });
    assert.deepEqual(received.pop(), {
      method,
      url: path,
      authorization: "Bearer token",
      contentType: body ? "application/json" : undefined,
      body: body ?? "",
    });
  }
});

test("the backend's own error is passed on", async () => {
  assert.equal((await call("GET", "/api/assets/missing")).status, 404);
});

test("a live stream arrives while it is open and closes with the caller", async () => {
  const caller = new AbortController();
  const closed = new Promise((resolve) => backend.once("stream-closed", resolve));
  const response = await call("GET", "/api/decisions/stream", undefined, caller.signal);
  assert.equal(response.headers.get("content-type"), "text/event-stream");
  const { value } = await response.body.getReader().read();
  assert.match(new TextDecoder().decode(value), /decision_evaluated/);
  caller.abort();
  await closed;
});

test("an unreachable backend is a 502, not sample data", async () => {
  process.env.API_INTERNAL_URL = "http://127.0.0.1:1";
  const response = await call("GET", "/api/decisions/7");
  assert.equal(response.status, 502);
  assert.equal(response.headers.get("x-praxis-data"), null);
});
