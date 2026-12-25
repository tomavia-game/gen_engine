import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), ".."), out = process.argv[2] ?? "/tmp/gen-hands.png";
await build({ entryPoints: { hands: join(root, "dev/hands.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser", target: "es2022", define: { "process.env.NODE_ENV": '"development"' }, logLevel: "warning" });
const server = await serve(5196), browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1800, height: 800 } });
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("http://localhost:5196/hands.html");
  await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await page.screenshot({ path: out });
} finally {
  await browser.close();
  server.close();
}
