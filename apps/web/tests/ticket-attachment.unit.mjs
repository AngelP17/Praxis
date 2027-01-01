import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

import { SRC } from "./support/src-loader.mjs";

const load = (path) => import(new URL(path, SRC).href);

test("ticket files are fetched with the sign-in, and never linked to directly", async (t) => {
  const { ACCESS_TOKEN_KEY } = await load("lib/auth.ts");
  const { AttachmentLink, AttachmentPreview, fetchFile } = await load("components/ticket-attachment.tsx");
  const attachment = { id: 7, original_name: "photo.png", mime_type: "image/png", url: "/api/attachments/7" };

  globalThis.window = { localStorage: { getItem: (key) => (key === ACCESS_TOKEN_KEY ? "token" : null) } };
  t.after(() => delete globalThis.window);
  const request = t.mock.method(globalThis, "fetch", async () => new Response("file"));
  assert.equal(await (await fetchFile(attachment.url)).text(), "file");
  const [path, init] = request.mock.calls[0].arguments;
  assert.equal(path, attachment.url);
  assert.equal(new Headers(init.headers).get("authorization"), "Bearer token");

  const markup = [AttachmentLink, AttachmentPreview]
    .map((component) => renderToString(createElement(component, { attachment, className: "" })))
    .join("");
  assert.match(markup, /photo\.png/);
  assert.doesNotMatch(markup, /api\/attachments/);
});

test("a refused file is an error, not an empty file", async (t) => {
  const { fetchFile } = await load("components/ticket-attachment.tsx");
  t.mock.method(globalThis, "fetch", async () => new Response("{}", { status: 401 }));
  await assert.rejects(fetchFile("/api/attachments/7"), /401/);
});
