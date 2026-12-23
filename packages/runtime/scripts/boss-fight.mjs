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
const POLICY = arg("policy", "spaced");
if (POLICY !== "spaced" && POLICY !== "naive" && POLICY !== "steady") throw new Error("--policy is spaced, naive or steady");
const NAIVE_MOVES = POLICY === "naive" || POLICY === "steady";
if (!bundles.length) throw new Error("give at least one --bundle label=path");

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

let harnessLag = 0.2;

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
      bx: b?.x, by: b?.y, bvx: b?.vx ?? 0, bw: b?.w ?? 1, banim: b?.anim, tells,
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

const tapHurts = (page) =>
  page.evaluate((ref) => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const sim = c.sim;
    window.__hurts = [];
    const drain = sim.drainEvents.bind(sim);
    sim.drainEvents = () => {
      const evs = drain();
      for (const e of evs) {
        if (e.t !== "player_hurt") continue;
        const ents = sim.d?.state?.entities ?? [];
        const me = ents.find((x) => x.id === sim.state.player.entity);
        const bossE = ents.find((x) => x.kind === "boss");
        const touching = me && bossE && Math.abs(me.x - bossE.x) < (me.w + bossE.w) / 2 + 0.05 && Math.abs(me.y - bossE.y) < (me.h + bossE.h) / 2 + 0.05;
        const b = bossE?.boss;
        const def = bossE && sim.spec.bosses.find((x) => x.id === bossE.ref);
        const pattern = b && b.st === "attack" && b.atk >= 0 ? def?.phases[b.phase]?.attacks[b.atk]?.pattern : "";
        const shotNear = ents.some((x) => (x.kind === "projectile" || x.kind === "zone") && me && Math.abs(x.x - me.x) < 1.5 && Math.abs(x.y - me.y) < 1.5);
        const minionNear = ents.some((x) => x.kind === "enemy" && me && Math.abs(x.x - me.x) < 1.5 && Math.abs(x.y - me.y) < 1.5);
        const box = (a, b, k) => Math.abs(a.x - b.x) <= (a.w + b.w) * (1 - k) * 0.5 && Math.abs(a.y - a.h / 2 - (b.y - b.h / 2)) <= (a.h + b.h) * (1 - k) * 0.5;
        if (typeof e.src === "number") {
          const who = e.src === 0 ? null : ents.find((x) => x.id === e.src);
          let label;
          if (e.src === 0) label = "world (hazard, fall or status)";
          else if (!who) label = "gone (dealer no longer in the game)";
          else if (who.kind === "enemy") label = `minion: ${who.ref}`;
          else if (who.kind === "object") label = `object: ${who.ref}`;
          else if (who.kind === "boss") {
            const own = ents.some((x) => (x.kind === "projectile" || x.kind === "zone") && x.owner === who.id && Math.abs(x.x - e.x) < 1.5 && Math.abs(x.y - e.y) < 1.5);
            const body = me && box(me, who, 0.2);
            const bodyDmg = who.dmg > 0 && e.dmg === who.dmg;
            label = body ? (bodyDmg ? (pattern ? `boss: body (during ${pattern})` : "boss: body") : `boss: ${pattern || "attack"} (touching)`) : own ? `boss: shot or area${pattern ? ` (${pattern})` : ""}` : pattern ? `boss: ${pattern}` : "boss: not the body, no attack under way";
          } else label = `${who.kind}: ${who.ref}`;
          window.__hurts.push({ label, dmg: e.dmg });
          continue;
        }
        const label = "guess: " + (shotNear ? `projectile${pattern ? ` (${pattern})` : ""}` : minionNear ? "minion" : pattern ? (touching ? `${pattern} (touching)` : pattern) : touching ? "contact" : "other");
        window.__hurts.push({ label, dmg: e.dmg });
      }
      return evs;
    };
  }, boss);

function person(label, runIx) {
  const r = rng(1000 * runIx + (label.charCodeAt(1) || 0) * 7 + (POLICY === "spaced" ? 3 : 0));
  const g = r();
  return {
    gap: POLICY === "steady" ? 0.9 + 0.2 * g : 0.35 + 0.15 * g,
    moveDelay: 0.18 + 0.06 * r(),
    react0: 0.25 + 0.15 * r(),
    reach: 0.9 + 0.4 * r(),
    hits0: 2 + Math.floor(2 * r()),
    react: 0,
    hits: 0,
    lastEnd: "",
  };
}

async function attempt(label, runIx, tryIx, who, shoot) {
  const r = rng(1000 * runIx + 17 * tryIx + (label.charCodeAt(1) || 0));
  who.react = Math.max(0.2, who.react0 * 0.8 ** (tryIx - 1));
  if (tryIx === 1) who.hits = who.hits0;
  else if (who.lastEnd === "contact") who.hits = Math.max(1, who.hits - 1);
  const { gap, moveDelay, react, reach, hits } = who;
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://localhost:${PORT}/player.html?bundle=bossfight_${label}`);
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 180_000 });
  for (let i = 0; i < 40; i++) {
    const s = await read(page);
    if (s?.mode === "playing") break;
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
  }
  await page.evaluate((at) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(at), start.at);
  await tapHurts(page);
  let s = await read(page);
  const t0 = s.tick;
  const deaths0 = s.deaths;
  let arenaFloor = -Infinity;
  let sawBoss = false, dir = 0, wantDir = 0, dirAt = 0, nextHit = 0, fleeUntil = 0, tellSeen = -1, jumped = false, shot = false;
  let bossLeft = 1, lastHp = 1e9, lastX = 0, fleeFrom = 0, fleeSide = 0;
  let spaceUpAt = 0, jumpAt = 3, jumpT = -1, floorY = -Infinity, presses = 0, visitHits = 0, backUntil = 0, chargeSeen = false, waitUntil = 0, lastHurtSeen = "";
  const done = async (res) => {
    const hurts = await page.evaluate(() => window.__hurts ?? []).catch(() => []);
    await page.close();
    const byKind = {};
    for (const h of hurts) byKind[h.label] = (byKind[h.label] ?? 0) + h.dmg;
    who.lastEnd = res.won ? "" : lastHurtSeen;
    return { ...res, presses, hurts: byKind, lastHurt: hurts.at(-1)?.label ?? "", react, hits: POLICY === "spaced" ? hits : undefined, errors };
  };
  for (;;) {
    s = await read(page);
    if (!s) break;
    const t = (s.tick - t0) / 60;
    if (s.boss) (sawBoss = true, (bossLeft = s.boss.hp / s.boss.maxHp));
    if (s.mode === "won" || (s.boss && s.boss.hp <= 0) || (sawBoss && !s.boss && bossLeft < 0.05 && s.deaths === deaths0)) {
      await releaseAll(page);
      if (shotsDir) {
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(shotsDir, `boss-fight-${label}-${POLICY}-won.png`) });
      }
      return done({ won: true, seconds: t, hpLeft: Math.max(0, s.hp) / s.maxHp, bossLeft: 0 });
    }
    if (s.mode === "dead" || s.mode === "lost" || s.deaths > deaths0 || t > CAP_S) {
      await releaseAll(page);
      return done({ won: false, seconds: t, hpLeft: 0, bossLeft, timedOut: t > CAP_S });
    }
    if (s.mode !== "playing") {
      await releaseAll(page);
      await page.waitForTimeout(300);
      await page.keyboard.press("Enter");
      continue;
    }
    if (shoot && shotsDir && !shot && sawBoss && t > 8) {
      await page.screenshot({ path: join(shotsDir, `boss-fight-${label}-${POLICY}.png`) });
      shot = true;
    }
    const dx = (s.bx ?? s.x + 4) - s.x;
    const gapX = Math.abs(dx) - s.bw / 2;
    if (s.hp < lastHp && lastHp < 1e9) lastHurtSeen = gapX <= 0.1 && !s.tells.length ? "contact" : "attack";
    if (TRACE && s.hp < lastHp) console.log(`  HIT -${lastHp - s.hp} t ${t.toFixed(1)} gap ${gapX.toFixed(1)} anim ${s.banim} tells ${s.tells.map((w) => `${w.shape}r${w.r.toFixed(0)}`).join(",")} flee ${t < fleeUntil} back ${t < backUntil}`);
    lastHp = s.hp;
    if (TRACE && s.tick % 60 < 3) console.log(`  t ${t.toFixed(1)} x ${s.x.toFixed(1)} boss ${s.bx?.toFixed(1)} anim ${s.banim} hp ${s.hp}/${s.maxHp} boss ${s.boss?.hp}/${s.boss?.maxHp}`);
    const near = s.tells.find((w) => !((w.shape === "line" || w.shape === "rect") && w.r >= 8) && Math.abs(w.x - s.x) < w.r + 1.5);
    const charge = !near && (s.tells.some((w) => (w.shape === "line" || w.shape === "rect") && w.r >= 8) || s.banim === "dash");
    const warned = charge || !!near;
    if (warned && tellSeen < 0) tellSeen = t;
    if (!warned) (tellSeen = -1, (jumped = false));
    const reacted = warned && t - tellSeen >= react;
    if (TRACE && s.banim === "dash") console.log(`  dash t ${t.toFixed(2)} gap ${gapX.toFixed(1)} vx ${s.bvx.toFixed(1)} y ${s.y.toFixed(1)} tellSeen ${tellSeen.toFixed(2)} charge ${charge}`);
    const coming = s.banim === "dash" && Math.sign(s.bvx) === -Math.sign(dx) && Math.abs(s.bvx) > 1;
    const floor = (arenaFloor = Math.max(arenaFloor, s.y, s.by ?? -Infinity));
    if (jumpT >= 0 && s.y < floorY - 0.15) (harnessLag = 0.5 * harnessLag + 0.5 * (t - jumpT), (jumpT = -1));
    if (charge && reacted && !jumped && coming && gapX < jumpAt + harnessLag * Math.abs(s.bvx)) {
      jumped = true;
      if (s.y > floor - 1) (floorY = s.y), (jumpT = t);
      if (TRACE) console.log(`  JUMP t ${t.toFixed(2)} gap ${gapX.toFixed(1)} boss vx ${s.bvx.toFixed(1)} lag ${harnessLag.toFixed(2)}`);
      await hold(page, "Space", true), (spaceUpAt = t + 0.45);
      await hold(page, dx < 0 ? "ArrowLeft" : "ArrowRight", true);
      await hold(page, dx < 0 ? "ArrowRight" : "ArrowLeft", false);
      dir = wantDir = Math.sign(dx);
    }
    if (!s.tells.length && s.banim !== "dash") jumpAt = 2 + 2 * r();
    if (near && reacted && fleeUntil < t) (fleeUntil = t + 0.6 + 0.3 * r(), (fleeFrom = t), (fleeSide = 0));
    if (POLICY === "spaced") {
      if (s.banim === "dash") chargeSeen = true;
      else if (chargeSeen) (chargeSeen = false, (waitUntil = t + 1.0 + 0.3 * r()));
    }
    let want;
    if (jumped && coming) want = Math.sign(dx);
    else if (t < fleeUntil) {
      want = s.x >= (near?.x ?? s.bx ?? s.x) ? 1 : -1;
      if (Math.abs(s.x - lastX) < 0.05 && t - fleeFrom > 0.3 && !fleeSide) {
        fleeSide = -want;
        await hold(page, "Space", true), (spaceUpAt = t + 0.45);
      }
      if (fleeSide) want = fleeSide;
    } else if (NAIVE_MOVES) {
      if (charge && gapX < 6 && gapX > reach) want = 0;
      else if (gapX > reach + (dir === Math.sign(dx) ? 2.2 : 0)) want = Math.sign(dx);
      else if (gapX < 0.4) want = -Math.sign(dx) || 1;
      else want = 0;
    } else {
      const away = -Math.sign(dx) || 1;
      const out = reach + 2;
      if (gapX < 0.5) want = away;
      else if (t < backUntil || t < waitUntil || charge) want = gapX < out ? away : 0;
      else if (gapX > reach + (dir === Math.sign(dx) ? 2.2 : 0)) want = Math.sign(dx);
      else want = 0;
      if (want === away && Math.abs(s.x - lastX) < 0.02 && dir === away) want = 0;
    }
    if (want !== wantDir) (wantDir = want, (dirAt = t + moveDelay));
    if (t >= dirAt && dir !== wantDir) {
      dir = wantDir;
      await hold(page, "ArrowLeft", dir < 0);
      await hold(page, "ArrowRight", dir > 0);
    }
    lastX = s.x;
    if (spaceUpAt && t >= spaceUpAt) (spaceUpAt = 0, await hold(page, "Space", false));
    const mayHit = NAIVE_MOVES ? t >= fleeUntil && gapX <= reach + 1.4 : t >= fleeUntil && t >= backUntil && t >= waitUntil && !warned && gapX <= reach + 1.4 && gapX >= 0.3;
    if (mayHit && t >= nextHit) {
      if (dir === 0) await page.keyboard.press(dx < 0 ? "ArrowLeft" : "ArrowRight", { delay: 30 });
      await page.keyboard.press("KeyJ", { delay: 60 });
      presses++;
      if (TRACE) console.log(`  press t ${t.toFixed(1)} gap ${gapX.toFixed(1)} boss ${s.boss?.hp}`);
      nextHit = t + gap * (0.85 + 0.3 * r());
      if (POLICY === "spaced" && ++visitHits >= hits) (visitHits = 0, (backUntil = t + 1.0 + 0.3 * r()));
    }
    await page.waitForTimeout(30);
  }
  return done({ won: false, seconds: 0, hpLeft: 0, bossLeft, noState: true });
}

const results = [];
if (shotsDir) await mkdir(shotsDir, { recursive: true });
for (const b of bundles) {
  for (let run = 1; run <= RUNS; run++) {
    const tries = [];
    const who = person(b.label, run);
    for (let k = 1; k <= TRIES; k++) {
      const wall = Date.now();
      const a = await attempt(b.label, run, k, who, run === 1);
      a.wallSeconds = Math.round((Date.now() - wall) / 1000);
      tries.push(a);
      console.log(`${b.label} run ${run} try ${k}: ${a.won ? "won" : a.timedOut ? "timed out" : "lost"} after ${a.seconds.toFixed(1)} s, health left ${Math.round(a.hpLeft * 100)}%, boss left ${Math.round(a.bossLeft * 100)}% (${a.wallSeconds} s wall, ${a.presses} attack presses) [${POLICY}, reaction ${a.react.toFixed(2)}${a.hits ? `, ${a.hits} hits a visit` : ""}] damage taken: ${Object.entries(a.hurts).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}${a.errors.length ? ` errors: ${a.errors.slice(0, 2).join(" | ")}` : ""}`);
      if (a.won) break;
    }
    results.push({ label: b.label, policy: POLICY, run, tries });
  }
}
if (outFile) await writeFile(outFile, JSON.stringify({ boss, start, results }, null, 2));
await browser.close();
server.close();
