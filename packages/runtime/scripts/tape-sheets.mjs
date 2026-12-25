import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name, def) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : def);
const all = (name) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : []));
const FLOOR = { path: 0.2, dimmest: 0.13, edge: 0.05, hero: 0.12 };
const out = arg("out", "/tmp/gen-tape");
const families = arg("families", "storybook,grit,ink,minimal").split(",");
const [W, H] = arg("size", "1280x720").split("x").map(Number);
await mkdir(out, { recursive: true });
await build({
  entryPoints: { tape: join(root, "dev/tape.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser", target: "es2022", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
const port = Number(arg("port", "5194"));
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let bad = 0;
try {
  for (const shot of all("shot")) {
    const [name, bundle, ticks, extra = ""] = shot.split("|");
    for (const family of families) {
      const page = await browser.newPage({ viewport: { width: W, height: H }, reducedMotion: args.includes("--calm") ? "reduce" : "no-preference" });
      const logs = [];
      page.on("console", (m) => (m.type() === "error" ? logs.push(m.text()) : 0));
      page.on("pageerror", (e) => logs.push(e.message));
      await page.goto(`http://localhost:${port}/tape.html?bundle=${bundle}&family=${family}&${extra}`);
      await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 180000 });
      const error = await page.evaluate(() => window.__error);
      if (error) logs.push(error);
      else for (const t of ticks.split(",")) {
        const info = await page.evaluate((n) => window.__to(n), Number(t));
        const png = await page.screenshot({ path: join(out, `${name}_${t}_${family}.png`), timeout: 180000 });
        if (args.includes("--measure")) {
          const m = await page.evaluate((b) => window.__measure(b), png.toString("base64"));
          const low = m.path < FLOOR.path || m.dimmest < FLOOR.dimmest || m.edge < FLOOR.edge || m.hero < FLOOR.hero;
          console.log(`${low ? "LOW " : "ok  "} ${name} ${t} ${family} path ${m.path} dimmest ${m.dimmest} edge ${m.edge} hero ${m.hero} (${m.cells} cells)`);
          if (low && args.includes("--strict")) bad++;
        }
        if (args.includes("--say")) console.log(name, family, JSON.stringify(info));
      }
      if (args.includes("--perf")) console.log(name, family, JSON.stringify(await page.evaluate(() => window.__perf(240))));
      if (logs.length) {
        bad++;
        console.log(`${name} ${family}\n  ${logs.slice(0, 4).join("\n  ").slice(0, 1200)}`);
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(bad ? 1 : 0);
