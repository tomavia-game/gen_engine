// #126: in a boss fight the HUD must not cover the player. Opens the real player (dev/player.html)
// on a boss fight and, at a desktop size and a phone held sideways (touch), checks from DOM rects
// and the player's projected collider (`__genPlayer.project`) that:
//   player-clear   no visible HUD box (boss bar, bark caption, tracker, hint, banners, status,
//                  ability slots) covers the player at any of --samples moments of the fight,
//                  with the bark caption up the whole time;
//   no-collisions  with the boss bar, a bark, the region banner, a hint, the wave counter and a
//                  timer up at once, no two of them, the tracker, the status column or the pause
//                  and help buttons (the touch top row) intersect.
// Games: `clockwork` is Tick Tock Climb from the 2026-12-14 study (side view; spec, assets and
// balance in scripts/fixtures/study/clockwork-mouse.bundle.json, the fight loaded from the
// study's saved state states/boss-brass_owl.json, copied beside it); `lanternfox` is the
// top_lanternfox fixture, put at its boss the way the verification bot met it
// (packages/verify/scripts/boss-start.ts). Touch controls themselves are left out of the
// cover test: they are translucent and sit where the thumbs are, by design.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/boss-hud-check.mjs --out DIR
// Options: --games clockwork,lanternfox  --sizes desktop,phone  --samples 8
// Prints one PASS or FAIL line per step and exits non-zero on a FAIL. Screenshots at
// deviceScaleFactor 1 in --out. Software WebGL runs far below real time: waits are on sim ticks.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "../../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-boss-hud");
const games = arg("games", "clockwork,lanternfox").split(",");
const sizes = arg("sizes", "desktop,phone").split(",");
const SAMPLES = Number(arg("samples", "8"));
const port = Number(arg("port", "5191"));
const SIZES = {
  desktop: { width: 1280, height: 800, touch: false },
  phone: { width: 844, height: 390, touch: true },
  // Windows tall or narrow for their text size (review A1: the top-centre column fell to a few pixels there).
  tall: { width: 960, height: 1080, touch: false },
  small: { width: 800, height: 600, touch: false },
  xga: { width: 1024, height: 768, touch: false },
};

await mkdir(out, { recursive: true });
await mkdir(join(here, "../dev/dist/games"), { recursive: true });

/** Each game: the page query, and how to put the player in the fight once the game is playing. */
async function setup(game) {
  if (game === "clockwork") {
    const bundle = JSON.parse(await readFile(join(here, "fixtures/study/clockwork-mouse.bundle.json"), "utf8"));
    // Library art from the repo's library/ (98 of its 100 assets are there); the rest are placeholders.
    bundle.assets.base = "/library/";
    await writeFile(join(here, "../dev/dist/games/study_clockwork.json"), JSON.stringify(bundle));
    const st = JSON.parse(await readFile(join(here, "fixtures/study/clockwork-mouse.boss-brass_owl.json"), "utf8"));
    return { query: "bundle=study_clockwork", boss: "brass_owl", load: { sim: st.sim } };
  }
  if (game === "lanternfox") {
    const spec = execFileSync("pnpm", ["--silent", "--filter", "@gen/runtime", "exec", "tsx", "-e",
      "import { FIXTURES } from '@gen/spec/fixtures'; process.stdout.write(JSON.stringify({ spec: FIXTURES.top_lanternfox }))"], { cwd: repo, encoding: "utf8" });
    const file = join(out, "lanternfox.bundle.json");
    await writeFile(file, spec.slice(spec.indexOf("{")));
    const boss = [...JSON.parse(spec.slice(spec.indexOf("{"))).spec.regions].reverse().find((r) => r.boss)?.boss;
    const res = execFileSync("pnpm", ["--silent", "--filter", "@gen/verify", "exec", "tsx", "scripts/boss-start.ts", file, boss], { cwd: repo, encoding: "utf8" });
    const start = JSON.parse(res.slice(res.indexOf("{")));
    return { query: "game=top_lanternfox", boss, load: { inject: start.at } };
  }
  throw new Error(`unknown game ${game}`);
}

await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failed = 0;
const lines = [];
const say = (ok, step, detail) => {
  if (!ok) failed++;
  const l = `${ok ? "PASS" : "FAIL"} ${step}: ${detail}`;
  lines.push(l);
  console.log(l);
};

/** The boxes the player could be hidden behind, and those that must not meet each other. */
const COVER = [".gx-boss", ".gx-bark", ".gx-tc>*", ".gx-bc>*", ".gx-center>*", ".gx-tl>*", ".gx-tr>*", ".gx-br>*"];
const MEET = [".gx-boss", ".gx-bark", ".gx-wave", ".gx-timer", ".gx-hint", ".gx-center>*", ".gx-quests", ".gx-trbtns", ".gx-tl>*", ".gx-interact"];

async function run(game, sizeName) {
  const sz = SIZES[sizeName];
  const g = await setup(game);
  const tag = `${game}_${sizeName}`;
  const page = await browser.newPage({ viewport: { width: sz.width, height: sz.height }, deviceScaleFactor: 1, ...(sz.touch ? { hasTouch: true, isMobile: true } : {}) });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/^https:\/\//, (r) => r.abort());
  await page.goto(`http://localhost:${port}/player.html?${g.query}&renderer=2d`);
  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 600000 });
  const ctl = (fn, a) => page.evaluate(fn, a);
  const S = () => ctl(() => {
    const s = document.querySelector("[data-gen-player]").__genPlayer.state;
    return { mode: s.mode, tick: s.tick, boss: s.boss?.ref ?? "" };
  });
  const waitTicks = async (n) => {
    const t0 = (await S()).tick;
    await page.waitForFunction((t) => document.querySelector("[data-gen-player]").__genPlayer.state.tick >= t, t0 + n, { timeout: 600000, polling: 200 });
  };
  for (let i = 0; i < 40; i++) {
    const s = await S();
    if (s.mode === "playing") break;
    await page.keyboard.press(s.mode === "intro" ? "Escape" : "Enter");
    await page.waitForTimeout(500);
  }
  await page.keyboard.press("Enter"); // the goal card
  await ctl((load) => {
    const p = document.querySelector("[data-gen-player]").__genPlayer;
    if (load.sim) {
      p.sim.load(load.sim);
      p.loaded();
    }
    if (load.inject) p.sim.inject(load.inject);
    p.sim.inject({ godMode: true });
  }, g.load);
  await page.waitForFunction(() => !!document.querySelector("[data-gen-player]").__genPlayer.state.boss, null, { timeout: 600000, polling: 200 });
  // A phone is played by touch: one tap on the play field switches the HUD to its touch layout.
  if (sz.touch) await page.touchscreen.tap(sz.width * 0.5, sz.height * 0.3);
  await waitTicks(90);
  const kind = await ctl(() => document.querySelector(".gx-ui")?.getAttribute("data-kind"));
  // The phone run must be reading the touch layout, or its boxes say nothing about a phone.
  if (sz.touch) {
    const touchUp = await ctl(() => !!document.querySelector(".gx-touch"));
    say(kind === "touch" && touchUp, `${tag} touch-layout`, kind === "touch" && touchUp ? "the HUD is in its touch layout and the touch controls are present" : `data-kind is ${kind}, touch controls ${touchUp ? "present" : "absent"}`);
  }

  const bossName = await ctl((ref) => document.querySelector("[data-gen-player]").__genPlayer.spec.bosses.find((b) => b.id === ref)?.name ?? ref, g.boss);
  const publish = (events) => ctl((ev) => {
    const p = document.querySelector("[data-gen-player]").__genPlayer;
    p.store.publish(p.sim.state, ev, false);
  }, events);
  const bark = { t: "boss", ref: g.boss, state: "phase", phase: 1, bark: "Then my shield falls and you can hit me!" };
  // The HUD's notices (caption, banner, hint) expire on wall time, and a software-rendered frame
  // can take seconds: the HUD's clock is held still while the check measures, so what it put up
  // stays up. The sim steps on animation-frame time, which this does not touch.
  const freeze = (on) => ctl((f) => {
    const perf = window.performance;
    if (f && !perf.__now) {
      const t = perf.now();
      perf.__now = perf.now;
      perf.now = () => t;
    } else if (!f && perf.__now) {
      perf.now = perf.__now;
      delete perf.__now;
    }
  }, on);
  await freeze(true);

  // ---- player-clear: the player stands at SAMPLES places across the boss room (the camera's
  // bounds), on its floor in side view (dropped from where it stands now) and along its lower
  // half in top view, with the caption up.
  const spots = await ctl((n) => {
    const p = document.querySelector("[data-gen-player]").__genPlayer;
    const s = p.state;
    const b = s.camera.bounds;
    const pe = s.entities.find((e) => e.id === s.player.entity);
    if (!b) return [];
    const side = p.spec.meta.view === "side";
    const out = [];
    for (let i = 0; i < n; i++) {
      const x = b.x + 1.5 + ((b.w - 3) * i) / Math.max(1, n - 1);
      const ys = side ? [pe.y - 0.6] : [b.y + b.h * 0.8, b.y + b.h * 0.65, b.y + b.h * 0.5];
      const y = ys.find((yy) => !p.sim.solidAt(x, yy) && !p.sim.solidAt(x, yy - 0.5));
      if (y !== undefined) out.push({ x, y });
      // Top view (review A8): also the lowest row the player can stand on, where the bottom stack is nearest.
      if (!side) {
        for (let yy = b.y + b.h - 0.5; yy > b.y + b.h * 0.8; yy -= 0.5) {
          if (!p.sim.solidAt(x, yy) && !p.sim.solidAt(x, yy - 0.5)) {
            out.push({ x, y: yy, lowest: true });
            break;
          }
        }
      }
    }
    return out;
  }, SAMPLES);
  const covered = [];
  for (let i = 0; i < spots.length; i++) {
    await ctl((pos) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject({ pos }), spots[i]);
    await waitTicks(45);
    await publish([bark]);
    // The caption is drawn on the HUD's next frame, which software rendering can delay: wait for it, then assert it below.
    await page.waitForSelector(".gx-bark", { timeout: 20000 }).catch(() => null);
    await page.waitForTimeout(150);
    const r = await ctl((sel) => {
      const p = document.querySelector("[data-gen-player]").__genPlayer;
      const s = p.state;
      const pe = s.entities.find((e) => e.id === s.player.entity);
      const side = p.spec.meta.view === "side";
      const a = p.project(pe.x - pe.w / 2, side ? pe.y - pe.h : pe.y - pe.h / 2);
      const b = p.project(pe.x + pe.w / 2, side ? pe.y : pe.y + pe.h / 2);
      const root = document.querySelector(".gx-root").getBoundingClientRect();
      const pr = { left: root.left + Math.min(a.x, b.x), top: root.top + Math.min(a.y, b.y), right: root.left + Math.max(a.x, b.x), bottom: root.top + Math.max(a.y, b.y) };
      const faded = (e) => {
        for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
          const cs = getComputedStyle(n);
          if (Number(cs.opacity) < 0.05 || cs.visibility === "hidden" || cs.display === "none") return true;
        }
        return false;
      };
      const seen = new Set();
      const hits = [];
      for (const q of sel) for (const e of document.querySelectorAll(q)) {
        if (seen.has(e)) continue;
        seen.add(e);
        const rr = e.getBoundingClientRect();
        if (rr.width < 2 || rr.height < 2 || faded(e)) continue;
        const w = Math.min(rr.right, pr.right) - Math.max(rr.left, pr.left);
        const h = Math.min(rr.bottom, pr.bottom) - Math.max(rr.top, pr.top);
        if (w > 1 && h > 1) hits.push(`${e.className || e.tagName} (${Math.round(w)}x${Math.round(h)})`);
      }
      const cap = document.querySelector(".gx-bark");
      const capUp = !!cap && !faded(cap) && cap.getBoundingClientRect().height > 2;
      return { capUp, tick: s.tick, player: [Math.round(pr.left), Math.round(pr.top), Math.round(pr.right), Math.round(pr.bottom)], onScreen: a.visible || b.visible, hits };
    }, COVER);
    if (!r.capUp) covered.push(`at x ${spots[i].x.toFixed(1)} the bark caption was not up when the boxes were read`);
    if (r.hits.length) covered.push(`at x ${spots[i].x.toFixed(1)} player ${r.player.join(",")} under ${r.hits.join(", ")}`);
    else if (!r.onScreen) covered.push(`at x ${spots[i].x.toFixed(1)} player off screen`);
    await page.screenshot({ path: join(out, `${tag}_fight${i}.png`) });
  }
  const ok = !covered.length && spots.length >= Math.min(3, SAMPLES);
  say(ok, `${tag} player-clear (${kind})`, covered.length
    ? `${covered.length} of ${spots.length} places: ${covered.slice(0, 3).join("; ")}`
    : `the player is clear of every HUD box at ${spots.length} places across the ${bossName} room${spots.some((p) => p.lowest) ? ` (${spots.filter((p) => p.lowest).length} on the lowest walkable row)` : ""}`);

  // ---- no-collisions: everything the fight can show at once, the sim held still.
  await ctl(() => {
    const p = document.querySelector("[data-gen-player]").__genPlayer;
    const real = p.sim;
    p.__realSim = real;
    p.hidden = true;
    p.sim = new Proxy(real, {
      get(t, k) {
        if (k === "state") return { ...t.state, wave: { n: 2, of: 3, remaining: 4, nextIn: 0, ids: [] }, timeLeft: 95 };
        const v = t[k];
        return typeof v === "function" ? v.bind(t) : v;
      },
    });
  });
  const region = await ctl(() => {
    const s = document.querySelector("[data-gen-player]").__genPlayer;
    const r = s.spec.regions.find((x) => x.id === s.state.areaId || x.boss);
    return { name: r?.name ?? "Boss room", sub: r?.banner ?? "" };
  });
  const banner = { t: "banner", text: region.name, sub: region.sub || "Defeat the boss to open the door." };
  await publish([banner, { t: "hint", text: "Land on an enemy's head to hurt it and bounce off.", about: "stomp" }, bark]);
  await page.waitForSelector(".gx-wave", { timeout: 60000 });
  for (const sel of [".gx-bark", ".gx-hint", ".gx-banner"]) await page.waitForSelector(sel, { timeout: 30000 }).catch(() => null);
  await page.waitForTimeout(600);
  const hits = await ctl((sel) => {
    const faded = (e) => {
      for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (Number(cs.opacity) < 0.05 || cs.visibility === "hidden" || cs.display === "none") return true;
      }
      return false;
    };
    const els = [];
    for (const q of sel) for (const e of document.querySelectorAll(q)) {
      if (els.some((x) => x.e === e)) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || faded(e)) continue;
      els.push({ q, e, r });
    }
    const out = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 1 && h > 1) out.push(`${a.q} x ${b.q} (${Math.round(w)}x${Math.round(h)})`);
    }
    const shown = ["gx-boss", "gx-bark", "gx-wave", "gx-hint", "gx-banner"].filter((c) => !els.some((x) => x.e.classList.contains(c)));
    return { out, missing: shown, n: els.length };
  }, MEET);
  // ---- column: the top-centre column and the boss bar in it keep a readable width at every size.
  const col = await ctl(() => {
    const em = parseFloat(getComputedStyle(document.querySelector(".gx-ui")).fontSize);
    const root = document.querySelector(".gx-root").getBoundingClientRect();
    const box = (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? [Math.round(r.left - root.left), Math.round(r.top - root.top), Math.round(r.width), Math.round(r.height)] : null; };
    const name = document.querySelector(".gx-boss-name");
    return { em, root: [Math.round(root.width), Math.round(root.height)], tc: box(".gx-tc"), boss: box(".gx-boss"), tl: box(".gx-tl"), quests: box(".gx-quests"), nameCut: !!name && name.scrollWidth > name.clientWidth + 1 };
  });
  const colOk = !!col.tc && !!col.boss && col.tc[2] >= 12 * col.em && col.boss[2] >= 12 * col.em && col.boss[0] >= 0 && col.boss[0] + col.boss[2] <= col.root[0] && !col.nameCut;
  say(colOk, `${tag} column (${kind})`, `em ${col.em.toFixed(1)} px; column [x,y,w,h] ${JSON.stringify(col.tc)}, boss bar ${JSON.stringify(col.boss)}, status ${JSON.stringify(col.tl)}, tracker ${JSON.stringify(col.quests)}${col.nameCut ? "; the boss's name is cut" : ""}`);
  await page.screenshot({ path: join(out, `${tag}_all.png`) });
  say(!hits.out.length && !hits.missing.length, `${tag} no-collisions (${kind})`,
    hits.out.length ? hits.out.join("; ") : hits.missing.length ? `not shown: ${hits.missing.join(", ")}` : `${hits.n} boxes up at once, none intersect`);
  await ctl(() => {
    const p = document.querySelector("[data-gen-player]").__genPlayer;
    p.sim = p.__realSim;
    p.hidden = false;
  });
  await freeze(false);
  if (errors.length) say(false, `${tag} page errors`, errors.slice(0, 3).join(" | "));
  await page.close();
}

try {
  for (const g of games) for (const s of sizes) {
    try {
      await run(g, s);
    } catch (e) {
      say(false, `${g}_${s}`, e.message.split("\n")[0]);
    }
  }
} finally {
  await writeFile(join(out, "report.txt"), lines.join("\n") + "\n");
  await browser.close();
  server.close();
}
console.log(failed ? `${failed} step(s) failed` : "all steps passed");
process.exit(failed ? 1 : 0);
