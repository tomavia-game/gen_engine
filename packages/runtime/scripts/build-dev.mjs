// Bundle the dev harness pages with esbuild. Usage: node scripts/build-dev.mjs [--watch]
import { build, context } from "esbuild";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const entryPoints = { harness: join(root, "dev/harness.ts") };
if (existsSync(join(root, "dev/player.tsx"))) entryPoints.player = join(root, "dev/player.tsx");

const options = {
  entryPoints,
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  sourcemap: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"' },
  // Some engine packages read process.env debug switches; give the browser bundle an empty one.
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("watching dev harness");
} else {
  await build(options);
}
