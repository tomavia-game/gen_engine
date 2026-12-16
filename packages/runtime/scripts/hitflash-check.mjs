// #142's pixel proof: a large pale boss's hit flash never hides the player standing under it. On the real
// 2D renderer with Straw Sentinel's own art (the study bundle; the boss's sprite from the game's CDN, the
// rest from the repo's library), the boss stands half a tile below the player (drawn in front, its body
// over the player) with a ring warning at its feet and a circle under the player, and takes hits at the
// dart weapon's rate (0.28 s: speed tier 4) and at twice it (darts with the sickle orbit).
//
//   scripts/heavy.sh --browser node packages/runtime/scripts/hitflash-check.mjs [--out DIR] [--bundle PATH]
//     [--label after] (names the pictures)  [--report] (print the numbers and exit 0: for a "before" run)
//
// Checks, every frame of each barrage (one PASS or FAIL line each):
//  - saturated white (every channel 240 or more) covers under WHITE_MAX of the boss's box;
//  - the player's sprite region under the boss stays at least FROM_WHITE_MIN (mean channel, 0..255)
//    from a pure-white fill, and the player shows: that region differs from the same instant without
//    the player by at least SHOWS_MIN;
//  - the warnings' region under the boss stays at least FROM_WHITE_MIN from white;
// and hurt differs from calm inside the boss's silhouette by more than the regional flow's margin
// (NOISE_MARGIN times the larger noise floor, scripts/state-regional-flow.mjs).
// Run with NODE_USE_ENV_PROXY=1 behind a proxy: the game's own sprites are fetched through Node and cached in --out.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", join(process.env.TMPDIR || tmpdir(), "gen-flows/hitflash"));
const bundlePath = arg("bundle", join(repo, "docs/study/2026-12-14/data/pumpkin-watch/bundle.json"));
const label = arg("label", "after");
const reportOnly = process.argv.includes("--report");
const W = 960, H = 540;

const WHITE_MAX = 0.1;
// Two fifths of the channel range from white, and a figure that changes its region by a sixth of it:
// the old white flash measured 79 and 70 from white and 21 shown through (it fails both), the new 164, 110 and 64.
const FROM_WHITE_MIN = 100;
const SHOWS_MIN = 40;
const NOISE_MARGIN = 2;
const RATES = [{ name: "darts", period: 17 }, { name: "darts and orbit", period: 8 }];

let failed = 0;
const result = (ok, step, detail) => {
  if (!ok && !reportOnly) failed++;
  console.log(`${reportOnly ? "INFO" : ok ? "PASS" : "FAIL"} ${step}: ${detail}`);
};
const f2 = (n) => n.toFixed(2);
const pct = (n) => `${(n * 100).toFixed(1)}%`;

await mkdir(out, { recursive: true });
const cache = join(out, "cdn");
await mkdir(cache, { recursive: true });
execFileSync("pnpm", ["exec", "tsx", "scripts/study-bundle.ts", bundlePath, "hitflash_game"], { cwd: root, stdio: ["ignore", "inherit", "inherit"] });
await build({
  entryPoints: { hitFlash: join(root, "dev/hitFlash.ts") },
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
});

const server = await serve(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const numbers = { bundle: bundlePath, label, bounds: { WHITE_MAX, FROM_WHITE_MIN, SHOWS_MIN, NOISE_MARGIN } };
const t0 = Date.now();
try {
  const context = await browser.newContext({ viewport: { width: W, height: H } });
  // Library art from the repo; a game's own sprites fetched once through Node and cached.
  const libDir = join(repo, "library");
  await context.route(/^https:\/\/[^/]+\.cloudfront\.net\//, async (route) => {
    const url = new URL(route.request().url());
    const type = url.pathname.endsWith(".json") ? "application/json" : url.pathname.endsWith(".png") ? "image/png" : "image/webp";
    try {
      if (url.pathname.startsWith("/lib/")) {
        const file = join(libDir, url.pathname.slice(5));
        if (file.startsWith(libDir) && existsSync(file)) return route.fulfill({ body: await readFile(file), contentType: type });
      }
      const file = join(cache, createHash("sha1").update(url.href).digest("hex").slice(0, 16));
      if (!existsSync(file)) {
        const res = await fetch(url);
        if (!res.ok) return route.fulfill({ status: res.status, body: "" });
        await writeFile(file, Buffer.from(await res.arrayBuffer()));
      }
      return route.fulfill({ body: await readFile(file), contentType: type });
    } catch {
      return route.abort();
    }
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  await page.goto(`http://localhost:${port}/hitFlash.html?game=hitflash_game&quality=${arg("quality", "high")}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 300000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  const E = (fn, a) => page.evaluate(fn, a);
  const shot = async (file, look) => {
    const url = await E(([w, l]) => window.__hf.snap(w, l), [W, look]);
    await writeFile(join(out, file), Buffer.from(url.split(",")[1], "base64"));
  };
  numbers.drawn = await E(() => window.__hf.info());
  console.log(`   boss ${numbers.drawn.boss} at scale ${numbers.drawn.scale}, art ${numbers.drawn.placeholder ? "placeholder" : "loaded"}, share of view ${numbers.drawn.share}, art luminance ${numbers.drawn.luma}`);
  await shot(`${label}_calm.png`, { hurtT: -1 });
  await shot(`${label}_hit.png`, { hurtT: 0 });
  await shot(`${label}_hit_3.png`, { hurtT: 3 });
  for (const rate of RATES) {
    const m = await E((o) => window.__hf.measure(o), { period: rate.period, frames: rate.period * 6, avg: 6 });
    numbers[rate.name] = m;
    const b = m.barrage;
    result(b.whiteShareMax < WHITE_MAX, `${rate.name}: white mass`, `saturated white at most ${pct(b.whiteShareMax)} of the boss's box (${m.bossBox.w}x${m.bossBox.h} px), mean ${pct(b.whiteShareMean)}; needs under ${pct(WHITE_MAX)}; flash strength at most ${f2(b.flashMax)}, mean ${f2(b.flashMean)}, outline at most ${f2(b.rimMax)}`);
    result(m.px.playerUnderBoss > 50 && b.playerFromWhiteMin >= FROM_WHITE_MIN && b.playerShowsMin >= SHOWS_MIN, `${rate.name}: player under the boss`,
      `${m.px.playerUnderBoss} of the player's ${m.px.player} px are under the boss; at worst ${f2(b.playerFromWhiteMin)} from pure white (needs ${FROM_WHITE_MIN}), and it shows through by ${f2(b.playerShowsMin)} (mean ${f2(b.playerShowsMean)}; needs ${SHOWS_MIN})`);
    result(m.px.teleUnderBoss > 50 && b.teleFromWhiteMin >= FROM_WHITE_MIN, `${rate.name}: warnings under the boss`,
      `${m.px.teleUnderBoss} of the warnings' ${m.px.tele} px are under the boss; at worst ${f2(b.teleFromWhiteMin)} from pure white (needs ${FROM_WHITE_MIN}); shown over it by at least ${f2(b.teleShowsMin)}`);
    const h = m.hurtVsCalm;
    result(h.x > NOISE_MARGIN, `${rate.name}: hurt differs from calm`,
      `inside the boss (${m.px.boss} px) by ${f2(h.diff)}, noise floor calm ${f2(h.noiseCalm)}, hurt ${f2(h.noiseHurt)}: ${f2(h.x)} x, needs ${NOISE_MARGIN} x; drawn flash ${h.drawn.flash} (${h.drawn.blend}, tint ${h.drawn.flashTint}), outline ${h.drawn.rim}`);
  }
} catch (e) {
  failed++;
  console.log(`FAIL harness: ${String(e?.stack ?? e).slice(0, 400)}`);
} finally {
  await browser.close();
  server.close();
}
numbers.seconds = Math.round((Date.now() - t0) / 1000);
await writeFile(join(out, `hitflash-${label}.json`), JSON.stringify(numbers, null, 1));
console.log(`${failed ? "FAIL" : "PASS"} hit flash over the player: ${failed} failed, ${numbers.seconds} s (numbers and pictures in ${out})`);
process.exit(failed ? 1 : 0);
