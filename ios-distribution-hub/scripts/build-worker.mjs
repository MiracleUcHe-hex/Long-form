import { build } from "esbuild";

// Self-contained bundles: the sandbox process may read nothing but its own script and the IPA.
await build({
  entryPoints: { worker: "src/worker/main.ts", "ipa-sandbox": "src/ipa/sandbox-entry.ts" },
  outdir: "dist",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: "warning",
});
