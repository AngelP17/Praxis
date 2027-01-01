import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, useState } from "react";
import { renderToString } from "react-dom/server";

import { SRC } from "./support/src-loader.mjs";

const { NotificationProvider, useToast } = await import(new URL("components/notifications.tsx", SRC).href);

// Pages load their data in effects that depend on the toast, so a new object per
// render makes them load again after every load.
test("useToast returns the same object on every render", () => {
  const seen = [];
  function Page() {
    const [renders, setRenders] = useState(1);
    seen.push(useToast());
    if (renders < 3) setRenders(renders + 1);
    return null;
  }
  renderToString(createElement(NotificationProvider, null, createElement(Page)));
  assert.equal(seen.length, 3);
  assert.equal(new Set(seen).size, 1);
});
