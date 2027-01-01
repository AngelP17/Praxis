import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const SRC = new URL("../../src/", import.meta.url);

// The app is written for Next's bundler. Resolve "@/" imports, file names without
// an extension, JSON and JSX the way it does, so the real files run under Node.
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
    if (/\.tsx?$/.test(url.pathname)) return nextResolve(url.href, context);
    try {
      return nextResolve(`${url.href}.ts`, context);
    } catch {
      return nextResolve(`${url.href}.tsx`, context);
    }
  },
  load(url, context, nextLoad) {
    if (!url.startsWith(SRC.href) || !/\.tsx?$/.test(url)) return nextLoad(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf-8"), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});
