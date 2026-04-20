import { context } from "esbuild";
import { rm } from "node:fs/promises";

const watch = process.argv.includes("--watch");

await rm("dist", { recursive: true, force: true });

const extensionContext = await context({
  entryPoints: ["src/extension/extension.ts"],
  outfile: "dist/extension.js",
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "node20",
  external: ["vscode"],
  sourcemap: true,
  logLevel: "info",
});

const webviewContext = await context({
  entryPoints: ["src/webview/main.ts"],
  outdir: "dist/webview",
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  sourcemap: true,
  loader: {
    ".css": "css",
  },
  entryNames: "[name]",
  assetNames: "assets/[name]",
  logLevel: "info",
});

if (watch) {
  await Promise.all([extensionContext.watch(), webviewContext.watch()]);
  console.log("Watching extension and webview bundles...");
} else {
  await Promise.all([extensionContext.rebuild(), webviewContext.rebuild()]);
  await Promise.all([extensionContext.dispose(), webviewContext.dispose()]);
}
