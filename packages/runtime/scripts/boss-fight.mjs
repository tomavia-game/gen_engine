// A scripted boss fight in the real player (stream G, deliverable 7): headless Chromium opens the
// dev player page on a stored game bundle (spec, assets and balance), starts the game from the
// title screen, puts the player where the verification bot met the boss (the bot's recorded
// situation, applied through the player's debugging handle `[data-gen-player].__genPlayer`),
// and fights it with keyboard presses through the real input layer at a person's pace:
// an attack press every 0.35 to 0.5 s, moves that take about 0.2 s to start, a reaction of
// about 0.3 s to a warning (back off and jump), no frame-perfect dodging. Each attempt is a
// fresh page (a person retrying from the arena door with full health); a run is up to
// --tries attempts. Times are game seconds (sim ticks / 60), so a slow software renderer
// does not change the fight.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/boss-fight.mjs \
//     --bundle v1=/path/v1.bundle.json --bundle v2=/path/v2.bundle.json \
//     [--boss metastable] [--runs 3] [--tries 3] [--shots DIR] [--out results.json]
// Library art is served from the repo's library/; other CDN files (a game's own sprites) are
// fetched through Node, so run it with NODE_USE_ENV_PROXY=1 behind a proxy.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "../../..");
const args = process.argv.slice(2);
const all = (name) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : []));
const arg = (name, def) => all(name)[0] ?? def;
const bundles = all("bundle").map((s) => ({ label: s.slice(0, s.indexOf("=")), path: s.slice(s.indexOf("=") + 1) }));
const RUNS = Number(arg("runs", 3));
const TRIES = Number(arg("tries", 3));
const shotsDir = arg("shots", "");
const outFile = arg("out", "");
const CAP_S = Number(arg("cap", 180));
const TRACE = args.includes("--trace");
if (!bundles.length) throw new Error("give at least one --bundle label=path");

// The boss and where the bot met it, from the first bundle (the way there does not depend on boss balance).
const first = JSON.parse(await readFile(bundles[0].path, "utf8"));
const boss = arg("boss", [...first.spec.regions].reverse().find((r) => r.boss)?.boss);
const startJson = execFileSync("pnpm", ["--silent", "--filter", "@gen/verify", "exec", "tsx", "scripts/boss-start.ts", bundles[0].path, boss], { cwd: repo, encoding: "utf8" });
const start = JSON.parse(startJson.slice(startJson.indexOf("{")));
console.log(`boss ${boss}: the bot met it after ${start.seconds.toFixed(0)} s, in ${start.at.area}`);

await mkdir(join(here, "../dev/dist/games"), { recursive: true });
for (const b of bundles) await copyFile(b.path, join(here, `../dev/dist/games/bossfight_${b.label}.json`));
await import("./build-dev.mjs");
const PORT = 5183;
const server = await serve(PORT);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
const libDir = join(repo, "library");
await context.route(/^https:\/\/[^/]+\.cloudfront\.net\//, async (route) => {
  const url = new URL(route.request().url());
  if (url.pathname.startsWith("/lib/")) {
    const file = join(libDir, decodeURIComponent(url.pathname.slice(5)));
    if (file.startsWith(libDir) && existsSync(file)) return route.fulfill({ body: await readFile(file), contentType: url.pathname.endsWith(".json") ? "application/json" : "image/webp" });
  }
  try {
    const res = await fetch(url);
    return route.fulfill({ status: res.status, body: Buffer.from(await res.arrayBuffer()), headers: { "content-type": res.headers.get("content-type") ?? "application/octet-stream" } });
  } catch {
    return route.abort();
  }
});

/** Small seeded generator so each run's timing differs a little and the whole script repeats exactly. */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

const read = (page) =>
  page.evaluate((ref) => {
    const c = document.querySelector("[data-gen-player]")?.__genPlayer;
    const st = c?.state;
    if (!st) return null;
    const me = st.entities.find((e) => e.id === st.player.entity);
    const b = st.entities.find((e) => e.kind === "boss" && e.ref === ref) ?? st.entities.find((e) => e.kind === "boss");
    const tells = st.entities.flatMap((e) => (e.kind === "boss" || e.kind === "enemy" ? e.telegraphs.map((t) => ({ x: t.x, y: t.y, r: t.r, shape: t.shape })) : []));
    return {
      tick: st.tick, mode: st.mode, area: st.areaId, deaths: st.stats.deaths,
      hp: st.player.hp, maxHp: st.player.maxHp, x: me?.x ?? 0, y: me?.y ?? 0,
      boss: st.boss ? { hp: st.boss.hp, maxHp: st.boss.maxHp, phase: st.boss.phase } : null,
      shots: st.entities.filter((e) => e.kind === "projectile" || e.kind === "zone" || (e.kind === "enemy")).map((e) => `${e.kind[0]}${e.ref}@${e.x.toFixed(0)},${e.y.toFixed(0)}`).slice(0, 4).join(" "),
      bx: b?.x, by: b?.y, bw: b?.w ?? 1, banim: b?.anim, tells,
    };
  }, boss);

const held = new Set();
async function hold(page, key, down) {
  if (down && !held.has(key)) (held.add(key), await page.keyboard.down(key));
  if (!down && held.has(key)) (held.delete(key), await page.keyboard.up(key));
}
async function releaseAll(page) {
  for (const k of [...held]) await hold(page, k, false);
}

/** One attempt on a fresh page. Returns the outcome in game seconds and health shares. */
async function attempt(label, runIx, tryIx, shoot) {
  const r = rng(1000 * runIx + 17 * tryIx + (label.charCodeAt(1) || 0));
  // A person's pace, varied a little per run.
  const gap = 0.35 + 0.15 * r(); // seconds between attack presses
  const moveDelay = 0.18 + 0.06 * r(); // seconds before a change of direction takes effect
  const react = 0.25 + 0.15 * r(); // seconds to act on a warning
  const reach = 0.9 + 0.4 * r(); // how far from the boss's edge the person stands to hit (the probe reaches about 2 tiles)
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://localhost:${PORT}/player.html?bundle=bossfight_${label}`);
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 180_000 });
  // Title screen, then any intro: confirm until the game is being played.
  for (let i = 0; i < 40; i++) {
    const s = await read(page);
    if (s?.mode === "playing") break;
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
  }
  await page.evaluate((at) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(at), start.at);
  let s = await read(page);
  const t0 = s.tick;
  const deaths0 = s.deaths;
  let sawBoss = false, dir = 0, wantDir = 0, dirAt = 0, nextHit = 0, fleeUntil = 0, tellSeen = -1, jumped = false, shot = false;
  let bossLeft = 1, lastHp = 1e9, lastX = 0, fleeFrom = 0, fleeSide = 0;
  for (;;) {
    s = await read(page);
    if (!s) break;
    const t = (s.tick - t0) / 60;
    if (s.boss) (sawBoss = true, (bossLeft = s.boss.hp / s.boss.maxHp));
    // A win is the game's win screen or the boss's health reaching zero. The boss bar going away alone is
    // not: it also goes when the player falls and wakes up outside the arena.
    if (s.mode === "won" || (s.boss && s.boss.hp <= 0) || (sawBoss && !s.boss && bossLeft < 0.05 && s.deaths === deaths0)) {
      await releaseAll(page);
      if (shoot && shotsDir) {
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(shotsDir, `boss-fight-${label}-won.png`) });
      }
      await page.close();
      return { won: true, seconds: t, hpLeft: Math.max(0, s.hp) / s.maxHp, bossLeft: 0, errors };
    }
    if (s.mode === "dead" || s.mode === "lost" || s.deaths > deaths0 || t > CAP_S) {
      await releaseAll(page);
      if (shoot && shotsDir && !shot) await page.screenshot({ path: join(shotsDir, `boss-fight-${label}-lost.png`) });
      await page.close();
      return { won: false, seconds: t, hpLeft: 0, bossLeft, timedOut: t > CAP_S, errors };
    }
    if (s.mode !== "playing") {
      // A dialogue line or a banner: read it a moment, then go on.
      await releaseAll(page);
      await page.waitForTimeout(300);
      await page.keyboard.press("Enter");
      continue;
    }
    if (shoot && shotsDir && !shot && sawBoss && t > 8) {
      await page.screenshot({ path: join(shotsDir, `boss-fight-${label}.png`) });
      shot = true;
    }
    // The decision a person makes now. Distances are to the boss's near edge, not its middle.
    const dx = (s.bx ?? s.x + 4) - s.x;
    const gapX = Math.abs(dx) - s.bw / 2;
    if (TRACE && s.hp < lastHp) console.log(`  HIT -${lastHp - s.hp} t ${t.toFixed(1)} gap ${gapX.toFixed(1)} y ${s.y.toFixed(1)} anim ${s.banim} tells ${s.tells.map((w) => `${w.shape}r${w.r.toFixed(0)}`).join(",")} near: ${s.shots} flee ${t < fleeUntil}`);
    lastHp = s.hp;
    if (TRACE && s.tick % 60 < 3) console.log(`  t ${t.toFixed(1)} x ${s.x.toFixed(1)} boss ${s.bx?.toFixed(1)} w ${s.bw} anim ${s.banim} hp ${s.hp}/${s.maxHp} boss ${s.boss?.hp}/${s.boss?.maxHp} tells ${s.tells.map((w) => `${w.shape}@${w.x.toFixed(0)}r${w.r.toFixed(1)}`).join(",")}`);
    // What a person does about a warning, after their reaction time: a long line on the floor (a charge)
    // is jumped when the boss comes; anything else (a swing, a slam, a marked area) is backed away from.
    const near = s.tells.find((w) => !((w.shape === "line" || w.shape === "rect") && w.r >= 8) && Math.abs(w.x - s.x) < w.r + 1.5);
    const charge = !near && (s.tells.some((w) => (w.shape === "line" || w.shape === "rect") && w.r >= 8) || s.banim === "dash");
    const warned = charge || !!near;
    if (warned && tellSeen < 0) tellSeen = t;
    if (!warned) (tellSeen = -1, (jumped = false));
    const reacted = warned && t - tellSeen >= react;
    if (charge && reacted && !jumped && s.banim === "dash" && gapX < 1.2 + 1.5 * r()) {
      jumped = true;
      await page.keyboard.press("Space", { delay: 250 });
    }
    if (near && reacted && fleeUntil < t) (fleeUntil = t + 0.6 + 0.3 * r(), (fleeFrom = t), (fleeSide = 0));
    let want;
    if (t < fleeUntil) {
      want = s.x >= (near?.x ?? s.bx ?? s.x) ? 1 : -1;
      // Backed against a wall: go the other way, over the boss.
      if (Math.abs(s.x - lastX) < 0.05 && t - fleeFrom > 0.3 && !fleeSide) {
        fleeSide = -want;
        await page.keyboard.press("Space", { delay: 200 });
      }
      if (fleeSide) want = fleeSide;
    } else if (charge && gapX < 6 && gapX > reach) want = 0; // wait for the charge where you stand
    // Walking up, a person lets go of the key a little early, knowing they take a moment to stop.
    else if (gapX > reach + (dir === Math.sign(dx) ? 2.2 : 0)) want = Math.sign(dx);
    else if (gapX < 0.4) want = -Math.sign(dx) || 1; // too close: step back out of its body
    else want = 0;
    if (want !== wantDir) (wantDir = want, (dirAt = t + moveDelay));
    if (t >= dirAt && dir !== wantDir) {
      dir = wantDir;
      await hold(page, "ArrowLeft", dir < 0);
      await hold(page, "ArrowRight", dir > 0);
    }
    lastX = s.x;
    if (t >= fleeUntil && gapX <= reach + 1.4 && t >= nextHit) {
      // Face the boss with a tap when standing still, then swing.
      if (dir === 0) await page.keyboard.press(dx < 0 ? "ArrowLeft" : "ArrowRight", { delay: 30 });
      await page.keyboard.press("KeyJ", { delay: 60 });
      nextHit = t + gap * (0.85 + 0.3 * r());
    }
    await page.waitForTimeout(30);
  }
  await page.close();
  return { won: false, seconds: 0, hpLeft: 0, bossLeft, errors: ["no state"] };
}

const results = [];
if (shotsDir) await mkdir(shotsDir, { recursive: true });
for (const b of bundles) {
  for (let run = 1; run <= RUNS; run++) {
    const tries = [];
    for (let k = 1; k <= TRIES; k++) {
      const wall = Date.now();
      const a = await attempt(b.label, run, k, run === 1);
      a.wallSeconds = Math.round((Date.now() - wall) / 1000);
      tries.push(a);
      console.log(`${b.label} run ${run} try ${k}: ${a.won ? "won" : a.timedOut ? "timed out" : "lost"} after ${a.seconds.toFixed(1)} s, health left ${Math.round(a.hpLeft * 100)}%, boss left ${Math.round(a.bossLeft * 100)}% (${a.wallSeconds} s wall)${a.errors.length ? ` errors: ${a.errors.slice(0, 2).join(" | ")}` : ""}`);
      if (a.won) break;
    }
    results.push({ label: b.label, run, tries });
  }
}
if (outFile) await writeFile(outFile, JSON.stringify({ boss, start, results }, null, 2));
await browser.close();
server.close();
