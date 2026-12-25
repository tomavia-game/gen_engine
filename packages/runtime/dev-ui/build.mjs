import { build, context } from "esbuild";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, "../../../library/manifest.json"), "utf8"));
const cast = Object.fromEntries(Object.values(manifest.assets ?? manifest)
  .filter((a) => a.kind === "character")
  .map((a) => [a.id, { w: a.w, h: a.h, file: a.file, frames: { idle: a.frames.idle } }]));

const options = {
  entryPoints: [join(here, "main.tsx")],
  outfile: join(here, "dist/dev.js"),
  bundle: true,
  format: "iife",
  target: "es2022",
  jsx: "automatic",
  sourcemap: "inline",
  define: { "process.env": "{}", "process.env.NODE_ENV": '"development"', __CAST__: JSON.stringify(cast) },
  logLevel: "info",
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
