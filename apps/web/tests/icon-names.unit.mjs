import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import { SRC } from "./support/src-loader.mjs";

test("the save icon's name is never shown as text", () => {
  const root = fileURLToPath(SRC);
  const shown = globSync("**/*.tsx", { cwd: root }).flatMap((file) => {
    const source = readFileSync(`${root}/${file}`, "utf-8").replace(/import\s*\{[^}]*\}\s*from "@phosphor-icons\/react";/g, "");
    return source.split("\n").filter((line) => /FloppyDisk/.test(line.replaceAll("<FloppyDisk ", ""))).map((line) => `${file}: ${line.trim()}`);
  });
  assert.deepEqual(shown, []);
});
