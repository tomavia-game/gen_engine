// A scripted boss fight in the real player (stream G, deliverable 7): headless Chromium opens the
// dev player page on a stored game bundle (spec, assets and balance), starts the game from the
// title screen, puts the player where the verification bot met the boss (the bot's recorded
// situation, applied through the player's debugging handle `[data-gen-player].__genPlayer`),
// and fights it with keyboard presses through the real input layer at a person's pace. Times
// are game seconds (sim ticks / 60), so a slow software renderer does not change the fight.
//
// The person sees only what is on screen: where the player and the boss are, whether a warning
// shape is showing and roughly where, and the two health bars. Nothing reads the boss's plans,
// and nothing simulates ahead.
//
// Pace (both policies): an attack press every 0.35 to 0.5 s; a change of direction takes 0.18 to
// 0.24 s to start; a warning is acted on 0.25 to 0.4 s after it shows. Walking up to the boss, the
// person lets go of the key a little early, knowing they take a moment to stop.
//
// --policy naive (the first version): walk up to about a tile from the boss's edge and keep
//   swinging; back away from a swing or slam warning, jump a charge, step back when touching it.
// --policy spaced (default): hit and retreat.
//   1. Walk up to weapon reach (about a tile from the boss's edge), never into its body.
//   2. Land two or three hits, 0.35 to 0.5 s apart.
//   3. Step back out of reach (about three tiles from its edge) and stay there about a second.
//   4. A warning: after the reaction time, move out of its shape (away from a cone, circle or
//      short line). A charge (a long line on the floor, then the boss dashing at the player) is
//      jumped from the floor: run at the boss and jump when it is 2 to 4 tiles away (both policies).
//      After a charge, wait out the swing that follows it (about a second) before closing in.
//   5. Low health changes nothing (there are no heals in this fight).
//   If the boss comes into the player's space anyway, step back at once.
//
// --policy steady (fourth round; a separate row, never mixed with the two above): naive's movement and
//   dodging exactly (the same person: reaction, reach and lateness drawn as for naive), with a steady
//   attack rate of about one press a second (0.9 to 1.1 s apart) whenever the boss is in reach. It is
//   the pace of the stream's human profile (about one hit a second) and of the study stream's reacting
//   script, which steps out of a warned shape and keeps attacking from its weapon's reach.
//
// Learning across tries (one run is one person; each try is a fresh page at full health, a person
// retrying from the arena door): from try 2 on, the reaction time shrinks by 20% a try, down to
// 0.2 s; and when the previous try ended with a hit taken while touching the boss with no warning
// showing (contact), the retreat starts one hit earlier (at least one hit a visit).
//
// For the report only (never for decisions): each hit the player takes is labelled, so the losses can
// be explained. Who dealt it is measured: the sim's `player_hurt` event carries `src`, the entity that
// dealt the hit (a projectile's shooter, 0 for the world), resolved here to the boss, a minion (by its
// enemy id), an object or the world (a hazard, a fall, a status tick). How the boss dealt it is partly
// measured: the sim's body contact needs the two collider boxes to overlap with 20% shrink (combat/damage.ts
// `overlap`, before the tall-boss band and width floors narrow it further), so a boss hit with no such
// overlap is measured as not the body; it is a shot or area (a projectile or zone of the boss's within 1.5
// tiles) or the attack pattern under way. A boss hit with the boxes overlapping is the body when the damage
// equals the body's contact damage at that moment (the boss entity's dmg; Bit Bounce's attacks deal a
// different amount), else the pattern under way. Measured, with one caveat: a pattern whose damage equals
// the body's would be counted as the body.
// Labels start "boss:", "minion:", "object:" or "world"; a label starting "guess:" is the old guess from
// what was nearby, used only when the event carries no `src` (an older sim).
//
// Usage (one browser at a time on the build machine):
//   NODE_USE_ENV_PROXY=1 scripts/heavy.sh --browser node packages/runtime/scripts/boss-fight.mjs \
//     --bundle v1=/path/v1.bundle.json --bundle v2=/path/v2.bundle.json \
//     [--policy spaced|naive|steady] [--boss metastable] [--runs 3] [--tries 5] [--shots DIR] [--out results.json] [--trace]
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
const POLICY = arg("policy", "spaced");
if (POLICY !== "spaced" && POLICY !== "naive" && POLICY !== "steady") throw new Error("--policy is spaced, naive or steady");
/** steady moves and dodges exactly as naive; only its attack pace differs. */
const NAIVE_MOVES = POLICY === "naive" || POLICY === "steady";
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

/** Game seconds from a decision to the key reaching the game, measured on jumps (starts at a guess). */
let harnessLag = 0.2;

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

/** Labels the hits the player takes, from the simulation's events (diagnostics for the report only). */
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
        // What was happening at that moment: the fallback guess, and the boss's pattern for a measured boss hit.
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
            // The body deals the boss's contact damage (its entity's dmg); patterns and shots deal the attack's.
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

/** One person: their pace, fixed for a run; what they learn carries from try to try. */
function person(label, runIx) {
  const r = rng(1000 * runIx + (label.charCodeAt(1) || 0) * 7 + (POLICY === "spaced" ? 3 : 0));
  const g = r();
  return {
    // seconds between attack presses; steady draws the same person as naive and presses about once a second
    gap: POLICY === "steady" ? 0.9 + 0.2 * g : 0.35 + 0.15 * g,
    moveDelay: 0.18 + 0.06 * r(), // seconds before a change of direction takes effect
    react0: 0.25 + 0.15 * r(), // seconds to act on a warning, at the first try
    reach: 0.9 + 0.4 * r(), // how far from the boss's edge the person stands to hit (the probe reaches about 2 tiles)
    hits0: 2 + Math.floor(2 * r()), // hits a visit before stepping back (spaced): two or three
    react: 0,
    hits: 0,
    lastEnd: "",
  };
}

/** One attempt on a fresh page. Returns the outcome in game seconds and health shares. */
async function attempt(label, runIx, tryIx, who, shoot) {
  const r = rng(1000 * runIx + 17 * tryIx + (label.charCodeAt(1) || 0));
  // Learning: a faster reaction from try 2 on, and an earlier retreat after a try ended by contact.
  who.react = Math.max(0.2, who.react0 * 0.8 ** (tryIx - 1));
  if (tryIx === 1) who.hits = who.hits0;
  else if (who.lastEnd === "contact") who.hits = Math.max(1, who.hits - 1);
  const { gap, moveDelay, react, reach, hits } = who;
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
  await tapHurts(page);
  let s = await read(page);
  const t0 = s.tick;
  const deaths0 = s.deaths;
  let arenaFloor = -Infinity;
  let sawBoss = false, dir = 0, wantDir = 0, dirAt = 0, nextHit = 0, fleeUntil = 0, tellSeen = -1, jumped = false, shot = false;
  let bossLeft = 1, lastHp = 1e9, lastX = 0, fleeFrom = 0, fleeSide = 0;
  // spaced: hits landed this visit, the end of the current step back, the end of the wait after a charge.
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
    // A win is the game's win screen or the boss's health reaching zero. The boss bar going away alone is
    // not: it also goes when the player falls and wakes up outside the arena.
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
      // A dialogue line or a banner: read it a moment, then go on.
      await releaseAll(page);
      await page.waitForTimeout(300);
      await page.keyboard.press("Enter");
      continue;
    }
    if (shoot && shotsDir && !shot && sawBoss && t > 8) {
      await page.screenshot({ path: join(shotsDir, `boss-fight-${label}-${POLICY}.png`) });
      shot = true;
    }
    // The decision a person makes now. Distances are to the boss's near edge, not its middle.
    const dx = (s.bx ?? s.x + 4) - s.x;
    const gapX = Math.abs(dx) - s.bw / 2;
    // What the person can tell about a hit they took: touching the boss with no warning showing is contact.
    if (s.hp < lastHp && lastHp < 1e9) lastHurtSeen = gapX <= 0.1 && !s.tells.length ? "contact" : "attack";
    if (TRACE && s.hp < lastHp) console.log(`  HIT -${lastHp - s.hp} t ${t.toFixed(1)} gap ${gapX.toFixed(1)} anim ${s.banim} tells ${s.tells.map((w) => `${w.shape}r${w.r.toFixed(0)}`).join(",")} flee ${t < fleeUntil} back ${t < backUntil}`);
    lastHp = s.hp;
    if (TRACE && s.tick % 60 < 3) console.log(`  t ${t.toFixed(1)} x ${s.x.toFixed(1)} boss ${s.bx?.toFixed(1)} anim ${s.banim} hp ${s.hp}/${s.maxHp} boss ${s.boss?.hp}/${s.boss?.maxHp}`);
    // Warnings: a long line on the floor (a charge) is jumped when the boss comes; anything else is moved out of.
    const near = s.tells.find((w) => !((w.shape === "line" || w.shape === "rect") && w.r >= 8) && Math.abs(w.x - s.x) < w.r + 1.5);
    const charge = !near && (s.tells.some((w) => (w.shape === "line" || w.shape === "rect") && w.r >= 8) || s.banim === "dash");
    const warned = charge || !!near;
    if (warned && tellSeen < 0) tellSeen = t;
    if (!warned) (tellSeen = -1, (jumped = false));
    const reacted = warned && t - tellSeen >= react;
    if (TRACE && s.banim === "dash") console.log(`  dash t ${t.toFixed(2)} gap ${gapX.toFixed(1)} vx ${s.bvx.toFixed(1)} y ${s.y.toFixed(1)} tellSeen ${tellSeen.toFixed(2)} charge ${charge}`);
    // A charging boss coming at the player: run at it and jump over it from the floor when it is 2 to 4
    // tiles away (running toward it shortens the time spent over its body, so the jump clears it).
    const coming = s.banim === "dash" && Math.sign(s.bvx) === -Math.sign(dx) && Math.abs(s.bvx) > 1;
    // The harness itself takes a moment from a decision to the key reaching the game (a state read, then
    // the key events, through a renderer slower than real time); that lag is measured on every jump and
    // allowed for, so the take-off happens 2 to 4 tiles away as the person means it to.
    // The arena's floor is the lowest point the player's or the boss's feet are seen at (y grows downward).
    const floor = (arenaFloor = Math.max(arenaFloor, s.y, s.by ?? -Infinity));
    if (jumpT >= 0 && s.y < floorY - 0.15) (harnessLag = 0.5 * harnessLag + 0.5 * (t - jumpT), (jumpT = -1));
    if (charge && reacted && !jumped && coming && gapX < jumpAt + harnessLag * Math.abs(s.bvx)) {
      jumped = true;
      if (s.y > floor - 1) (floorY = s.y), (jumpT = t); // a take-off from the floor (not a platform) is timed
      if (TRACE) console.log(`  JUMP t ${t.toFixed(2)} gap ${gapX.toFixed(1)} boss vx ${s.bvx.toFixed(1)} lag ${harnessLag.toFixed(2)}`);
      await hold(page, "Space", true), (spaceUpAt = t + 0.45); // a full jump: the key is held in game time
      await hold(page, dx < 0 ? "ArrowLeft" : "ArrowRight", true);
      await hold(page, dx < 0 ? "ArrowRight" : "ArrowLeft", false);
      dir = wantDir = Math.sign(dx);
    }
    if (!s.tells.length && s.banim !== "dash") jumpAt = 2 + 2 * r(); // the next charge's jump point
    if (near && reacted && fleeUntil < t) (fleeUntil = t + 0.6 + 0.3 * r(), (fleeFrom = t), (fleeSide = 0));
    if (POLICY === "spaced") {
      if (s.banim === "dash") chargeSeen = true;
      else if (chargeSeen) (chargeSeen = false, (waitUntil = t + 1.0 + 0.3 * r())); // the swing that follows a charge
    }
    let want;
    if (jumped && coming) want = Math.sign(dx);
    else if (t < fleeUntil) {
      want = s.x >= (near?.x ?? s.bx ?? s.x) ? 1 : -1;
      // Backed against a wall: go the other way, over the boss.
      if (Math.abs(s.x - lastX) < 0.05 && t - fleeFrom > 0.3 && !fleeSide) {
        fleeSide = -want;
        await hold(page, "Space", true), (spaceUpAt = t + 0.45);
      }
      if (fleeSide) want = fleeSide;
    } else if (NAIVE_MOVES) {
      if (charge && gapX < 6 && gapX > reach) want = 0; // wait for the charge where you stand
      else if (gapX > reach + (dir === Math.sign(dx) ? 2.2 : 0)) want = Math.sign(dx);
      else if (gapX < 0.4) want = -Math.sign(dx) || 1; // too close: step back out of its body
      else want = 0;
    } else {
      const away = -Math.sign(dx) || 1;
      const out = reach + 2; // out of the boss's reach, about three tiles from its edge
      if (gapX < 0.5) want = away; // never stand in its body
      else if (t < backUntil || t < waitUntil || charge) want = gapX < out ? away : 0;
      else if (gapX > reach + (dir === Math.sign(dx) ? 2.2 : 0)) want = Math.sign(dx);
      else want = 0;
      // A wall behind: stop backing into it (the warning rules above handle jumping over).
      if (want === away && Math.abs(s.x - lastX) < 0.02 && dir === away) want = 0;
    }
    if (want !== wantDir) (wantDir = want, (dirAt = t + moveDelay));
    if (t >= dirAt && dir !== wantDir) {
      dir = wantDir;
      await hold(page, "ArrowLeft", dir < 0);
      await hold(page, "ArrowRight", dir > 0);
    }
    lastX = s.x;
    // Jump height depends on how long Space is held, so the hold is measured in game time: a slow
    // software renderer runs the game slower than the wall clock, and a wall-clock hold cut jumps short.
    if (spaceUpAt && t >= spaceUpAt) (spaceUpAt = 0, await hold(page, "Space", false));
    const mayHit = NAIVE_MOVES ? t >= fleeUntil && gapX <= reach + 1.4 : t >= fleeUntil && t >= backUntil && t >= waitUntil && !warned && gapX <= reach + 1.4 && gapX >= 0.3;
    if (mayHit && t >= nextHit) {
      // Face the boss with a tap when standing still, then swing.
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
