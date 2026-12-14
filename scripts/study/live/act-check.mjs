// Node checks of the live player's decisions (live/act.mjs) on made-up states, no browser:
//   node scripts/study/live/act-check.mjs
// Deaths: only the sim's own death event counts; a respawn without one is a hazard touch.
import { Player, escapeFrom } from "./act.mjs";
import { routeTop } from "./nav.mjs";
import { pickRide, steerPlan, needsFeet, dismountNow, Approach } from "./travel.mjs";
import { writeReport } from "./report.mjs";
import { survivalStep, craftsFor, pickRecipe, placeCells, needAction, carriedLight, approachPoint, PLACE_REACH } from "./survive.mjs";
import { footSteer, footSteerOld, turnMs } from "./travel.mjs";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const fakeH = () => {
  const run = { deaths: [], renderers: [] };
  const shots = [];
  return { run, shots, h: { run, log() {}, shot: async (n) => shots.push(n), record() {}, simSec: (s) => s.tick / 60, opts: {} } };
};
const base = { mode: "playing", area: "a", x: 5, y: 5, hp: 80, maxHp: 100, near: [], quests: [], guide: null, kind: "2d", o: null, boss: null };

{
  const { run, h } = fakeH();
  const P = new Player(h);
  P.seen.help = P.seen.pause = true;
  P.prev = { ...base, tick: 0 };
  await P.observe({ ...base, tick: 100, hp: 70 }, [{ t: "respawn", tick: 100, x: 3, y: 3 }]);
  await P.observe({ ...base, tick: 200, hp: 60 }, [{ t: "respawn", tick: 200, x: 3, y: 3 }]);
  await P.observe({ ...base, tick: 300, hp: 0, mode: "dead", deathText: "The Stag knocked you down" }, [{ t: "death", kind: "player", tick: 300, x: 1, y: 1 }]);
  await P.observe({ ...base, tick: 400, hp: 100 }, [{ t: "respawn", tick: 400, x: 2, y: 2 }]);
  await P.observe({ ...base, tick: 1200, hp: 0 }, [{ t: "death", kind: "player", tick: 1200 }]);
  await P.observe({ ...base, tick: 1210, hp: 0, mode: "dead", deathText: "Fell" }, []);
  check(run.deaths.length === 2 && run.deaths[0].text === "The Stag knocked you down" && run.deaths[1].text === "Fell", `two hazard touches and two deaths count two deaths (got ${run.deaths.length})`);
  check(run.hazards?.length === 2, `the two touches are listed as hazards (got ${run.hazards?.length})`);
}

// Walking: a marker behind a wall is reached round through the gap, and when the gap is shut, the
// route goes to the reachable cell nearest it by the way round (skipping approaches that failed).
// Map (# wall, . floor, N a notch beside the marker with a wall between, G the marker):
{
  const rows = [
    "##########",
    "#.....#..#",
    "#.....#G.#",
    "#....N#..#",
    "#........#",
    "##########",
  ];
  const W = 10, H = rows.length;
  const tiles = rows.flatMap((r) => [...r].map((ch) => (ch === "#" ? 1 : 0)));
  const area = { w: W, h: H, tiles, spawns: [] };
  const sim = { solidAt: (x, y) => tiles[Math.floor(y) * W + Math.floor(x)] === 1 };
  globalThis.document = { querySelector: () => ({ __genPlayer: { state: { areaId: "a", player: { abilities: [], inventory: {} } }, sim, builtWorld: { areas: { a: area } }, spec: { objects: [] } } }) };
  const r = routeTop([{ x: 1.5, y: 3.5 }, { x: 7.5, y: 2.5 }, 20, 1000, {}]);
  check(!!r && !r[r.length - 1].partial && r.some((c) => Math.floor(c.y) === 4 && Math.floor(c.x) >= 7), `a reachable marker is routed round through the gap (${r?.length} cells)`);
  // Shut the gap: now unreachable.
  tiles[4 * W + 7] = 1;
  tiles[4 * W + 8] = 1;
  const n = routeTop([{ x: 1.5, y: 3.5 }, { x: 7.5, y: 2.5 }, 20, 1000, { nearest: true }]);
  const end = n?.[n.length - 1];
  check(!!end?.partial, `an unreachable marker gives a route to an approach cell (ends at ${end && [Math.floor(end.x), Math.floor(end.y)]})`);
  const again = routeTop([{ x: 1.5, y: 3.5 }, { x: 7.5, y: 2.5 }, 20, 1000, { nearest: true, skipEnds: [[Math.floor(end.x), Math.floor(end.y)]] }]);
  const e2 = again?.[again.length - 1];
  check(!!e2?.partial && (Math.floor(e2.x) !== Math.floor(end.x) || Math.floor(e2.y) !== Math.floor(end.y)), `a failed approach is skipped for the next nearest (${e2 && [Math.floor(e2.x), Math.floor(e2.y)]})`);
  const av = routeTop([{ x: 1.5, y: 1.5 }, { x: 5.5, y: 1.5 }, 20, 1000, { avoid: [[3, 1]] }]);
  check(!!av && !av.some((c) => Math.floor(c.x) === 3 && Math.floor(c.y) === 1), "a cell where the walker got blocked is routed round");
}

// Telegraphs: inside or outside each shape, and which way out.
{
  const c = escapeFrom({ shape: "circle", x: 0, y: 0, r: 2, w: 0, dir: 0, t: 0.5 }, 1, 0);
  check(c && c.x > 0.9, "inside a circle: step away from its centre");
  check(escapeFrom({ shape: "circle", x: 0, y: 0, r: 2, w: 0, dir: 0, t: 0.5 }, 4, 0) === null, "outside a circle: no threat");
  const l = escapeFrom({ shape: "line", x: 0, y: 0, r: 8, w: 1, dir: 0, t: 0.5 }, 4, 0.3);
  check(l && Math.abs(l.x) < 0.01 && l.y > 0.9, "on a charge line: step sideways off it (the side already leaned to)");
  check(escapeFrom({ shape: "line", x: 0, y: 0, r: 8, w: 1, dir: 0, t: 0.5 }, -3, 0) === null, "behind a charge line: no threat");
  const k = escapeFrom({ shape: "cone", x: 0, y: 0, r: 3, w: 0.5, dir: 0, t: 0.5 }, 2, 0.2);
  check(k && Math.abs(k.y) > 0.5, "in a cone: sideways out of it");
  check(escapeFrom({ shape: "ring", x: 0, y: 0, r: 4, w: 1, dir: 0, t: 0.5 }, 1, 0) === null, "inside a ring's hole: safe");
}

// Reaction delay, kiting and hunting, with a recording stand-in for the keyboard.
{
  const { h } = fakeH();
  const held = [];
  h.keys = { held: new Set(), hold: async (k) => held.push(k.join("+")), release: async () => {}, tap: async (k) => held.push(`tap ${k}`) };
  h.waitTicks = async () => {};
  h.opts = { react: 0.35, stuckSec: 40 };
  h.page = { evaluate: async () => null };
  const P = new Player(h);
  const boss = { id: 9, kind: "boss", ref: "stag", x: 7, y: 5, d: 2, hp: 50, los: true, tels: [{ shape: "line", x: 9, y: 5, r: 8, w: 1.2, dir: Math.PI, t: 0.2 }] };
  const st = (tick, extra = {}) => ({ ...base, tick, x: 5, y: 5.1, yaw: 0, near: [boss], seal: [], wpn: { auto: true, ranged: true, reach: 10 }, ...extra });
  check(P.threat(st(1000)) === null, "a telegraph is not reacted to on the tick it appears");
  check(P.threat(st(1010)) === null, "nor 10 ticks later (reaction delay 0.35 s = 21 ticks)");
  const th = P.threat(st(1022));
  check(!!th && Math.abs(th.out.y) > 0.9, `after the delay: step sideways out of the charge line (${th && JSON.stringify(th.out)})`);
  held.length = 0;
  await P.kite(st(1100, { near: [{ ...boss, tels: [] }] }), { ...boss, x: 6, d: 1 });
  check(held[0]?.includes("KeyA"), `an auto-firing weapon backs off a foe that is too close (keys ${held[0]})`);
  const seal = [{ id: 4, kind: "enemy", ref: "bat", x: 20, y: 5, z: 1, hp: 5, d: 15 }];
  check(P.huntTarget(st(1200, { near: [], seal, sealed: true }))?.id === 4, "a shut room's last foe is hunted even out of sight and out of the near list");
  check(P.huntTarget(st(1200, { near: [], seal: [], sealed: false })) === null, "nothing to hunt in an open room with the step moving");
}

// One spike touch puts the player back twice in a row: counted once.
{
  const { run, h } = fakeH();
  const P = new Player(h);
  P.seen.help = P.seen.pause = true;
  P.prev = { ...base, tick: 0 };
  await P.observe({ ...base, tick: 100, hp: 90 }, [{ t: "respawn", tick: 100, x: 3, y: 3 }, { t: "respawn", tick: 101, x: 3, y: 3 }]);
  await P.observe({ ...base, tick: 130, hp: 90 }, [{ t: "respawn", tick: 130, x: 3, y: 3 }]);
  await P.observe({ ...base, tick: 400, hp: 80 }, [{ t: "respawn", tick: 400, x: 3, y: 3 }]);
  check(run.hazards?.length === 2, `two touches with three put-backs in the first second count 2 (got ${run.hazards?.length})`);
}

// The end: the sim's end event ends the run with the card taken, no key pressed; back on the title is a finding.
{
  const { run, h, shots } = fakeH();
  const pressed = [];
  h.keys = { held: new Set(), hold: async (k) => pressed.push(k), release: async () => {}, tap: async (k) => pressed.push(k), press: async (k) => pressed.push(k) };
  h.page = { waitForTimeout: async () => {}, evaluate: async () => "THE END | You won | Play again" };
  h.S = async () => ({ ...base, tick: 11350, mode: "won" });
  const P = new Player(h);
  P.seen.help = P.seen.pause = true;
  P.prev = { ...base, tick: 11330 };
  await P.observe({ ...base, tick: 11331, mode: "won" }, [{ t: "end", result: "won", text: "The pearls are found.", tick: 11331 }]);
  check(P.ended && run.ending?.result === "won" && /Play again/.test(run.ending.card) && shots.includes("ending_won") && pressed.length === 0, `the end event ends the run: card "${run.ending?.card}", shot taken, ${pressed.length} key(s) pressed`);
  const Q = new Player(h);
  Q.seen.help = Q.seen.pause = true;
  Q.prev = { ...base, tick: 11331, mode: "won" };
  Q.endEvent = { t: "end", result: "won" };
  Q.ended = true;
  await Q.observe({ ...base, tick: 30, mode: "title" }, []);
  check(!!run.restartAfterEnd, "back on the title after the end card is recorded as a finding");
}

// Boss touch: walk into the boss after its intro; "hurt" when a hit landed or health fell while touching.
for (const [hurt, want] of [[true, "touching it hurt"], [false, "touching it did NOT hurt"]]) {
  const { run, h } = fakeH();
  h.keys = { held: new Set(), hold: async () => {}, release: async () => {}, tap: async () => {} };
  h.waitTicks = async () => {};
  h.opts = { react: 0.35, stuckSec: 40 };
  const P = new Player(h);
  P.seen.help = P.seen.pause = true;
  const boss = { id: 7, kind: "boss", ref: "owl", x: 5.3, y: 5, d: 0.3, w: 3, h: 3, hp: 100, los: true, tel: 0 };
  const st = (tick, hp) => ({ ...base, tick, hp, near: [boss], boss: { phase: 0, phases: 2, hp: 100, maxHp: 100 } });
  P.prev = st(0, 100);
  await P.observe(st(60, 100), [{ t: "boss", ref: "owl", state: "intro", phase: 0, bark: "", tick: 60 }]);
  check(P.touch?.phase === "approach", "a boss intro starts the touch probe");
  await P.touchBoss(st(70, 100));
  if (hurt) await P.observe(st(80, 90), [{ t: "player_hurt", dmg: 10, x: 5, y: 5, tick: 80 }]);
  h.S = async () => st(170, hurt ? 90 : 100);
  await P.touchBoss(st(170, hurt ? 90 : 100));
  const r = run.bossTouches?.[0];
  check(r?.result === want && r.hpBefore === 100 && r.hpAfter === (hurt ? 90 : 100), `${want}: health ${r?.hpBefore} -> ${r?.hpAfter}, ${r?.hits} hit(s), ${r?.sinceIntro} s after the intro`);
}

// Travel: which ride is taken, and steering that does not hold full lock.
{
  const OWNED = 1 << 17, DRIVING = 1 << 13;
  const owned = { id: 1, kind: "vehicle", vk: "mount", d: 20, flags: OWNED, hp: 100 };
  const parked = { id: 2, kind: "vehicle", vk: "car", d: 10, flags: 0, hp: 100 };
  const driven = { id: 3, kind: "vehicle", vk: "car", d: 3, flags: DRIVING, hp: 100 };
  const boat = { id: 4, kind: "vehicle", vk: "boat", d: 2, flags: OWNED, hp: 100 };
  check(pickRide([parked, owned, driven, boat], { routeLeft: 110 })?.id === 1, "a long trip: the player's own mount first, 20 tiles away");
  check(pickRide([parked, owned, driven], { routeLeft: 45 })?.id === 2, "a 45-tile trip: not 20 tiles off to the owned one, the parked car at 10");
  check(pickRide([driven, boat], { routeLeft: 200 }) === null, "never a vehicle someone drives, never a boat on land");
  const route = () => [{ x: 10, y: 0 }, { x: 30, y: 0 }, { x: 60, y: 0 }];
  const straight = steerPlan({ x: 0, y: 0, dir: 0, speed: 8, maxSpeed: 14 }, route(), 12);
  check(straight.phases.length === 1 && straight.phases[0].keys.join() === "KeyW", "on the line: throttle only, no steering");
  const off = steerPlan({ x: 0, y: 0, dir: -0.25, speed: 8, maxSpeed: 14 }, route(), 12);
  const st = off.phases.find((p) => p.keys.includes("KeyD"));
  check(!!st && st.ticks > 0 && st.ticks < 12, `a little off the line: the steer key for part of the slice only (${st?.ticks} of 12 ticks)`);
  const corner = steerPlan({ x: 0, y: 0, dir: 0, speed: 12, maxSpeed: 14 }, [{ x: 9, y: 0 }, { x: 9, y: 30 }], 12);
  check(!corner.phases.some((p) => p.keys.includes("KeyW")), "a sharp turn ahead at speed: off the throttle before it");
}

// Getting off for an on-foot step (Woolwind: mounted 7 to 16 tiles from a sheep to tame for 80 s).
{
  const tame = { text: "Tame a Cloud Sheep in the Blossom Terraces: feed it Clover Bundle.", how: "With its food in your bag, walk up slowly and press {interact} to feed it." };
  const sheep = { area: "open", x: 126.2, y: 250.3, label: "a Cloud Sheep", entity: 90 };
  check(needsFeet(tame, sheep), "taming a sheep needs feet");
  check(!needsFeet({ text: "Drive the Beer Truck to Doyle Flat in Fishtown.", how: "Drive it with {move} to the marker. Avoid crashing it." }, { x: 1, y: 1 }), "a drive step does not");
  check(needsFeet({ text: "Talk to Tock at the Signal Tower in Neon Mile.", how: "Walk up to Tock and press {interact}." }, { x: 1, y: 1 }), "a talk step does");
  const old = (d, speed) => d < 10 && speed < 2.5;
  check(!old(7.1, 4) && dismountNow({ dist: 7.1, feet: true }), "7.1 tiles from the sheep at speed 4: the old rule stays on, the new one gets off");
  check(!dismountNow({ dist: 40, feet: true }), "40 tiles away: ride on");
  const a = new Approach();
  a.stalled("s", 12, 0);
  check(!a.stalled("s", 11.6, 100) && a.stalled("s", 11.5, 200) && dismountNow({ dist: 11.5, feet: true, stalled: true }), "12 tiles off and not getting closer for 3 s (the road ends short): get off");
}

// After getting off for a target, no ride is fetched for the same target again (Woolwind live3: a stall
// dismount 14.6 tiles from Granny Wren, then 76 ride-fetch/ride-on/dismount rounds at Wren's Cottage).
{
  const { h } = fakeH();
  const logs = [];
  h.log = (x) => logs.push(x);
  const P = new Player(h);
  const tgt = { area: "open", x: 245.5, y: 210.7 };
  const goat = { id: 5, kind: "vehicle", vk: "mount", ref: "bramble", d: 3, flags: 1 << 17, hp: 100, x: 246, y: 226 };
  const st = { ...base, area: "open", x: 245.5, y: 225.3, tick: 100, rides: [goat], guide: { text: "Talk to Granny Wren in Wren's Cottage in Meadowfold.", how: "Walk up to Granny Wren and press {interact}." } };
  P.noRideFor = `${Math.round(tgt.x / 4)}:${Math.round(tgt.y / 4)}`;
  const acted = await P.maybeRide(st, tgt);
  check(!acted && !logs.some((x) => x.kind === "ride-fetch"), "after a dismount for Granny Wren, no ride is fetched for her again");
  const src = readFileSync(new URL("./act.mjs", import.meta.url), "utf8");
  check(/kind: n\?\.o\?\.vehicle \? "dismount-failed" : "dismount"[\s\S]{0,600}this\.noRideFor = `\$\{Math\.round\(tgt\.x \/ 4\)\}:\$\{Math\.round\(tgt\.y \/ 4\)\}`/.test(src), "the dismount sets the same target key maybeRide checks");
}

// The report of a run over several saved states sums their sim time and lists each; a stop from outside
// is not called a crash.
{
  const dir = mkdtempSync(join(tmpdir(), "live-report-"));
  const run = {
    url: "https://x/g/abc", gameId: "abc", size: "1280x720", camera: "-", renderer: "3d", mode: "tour", fromState: "missions", startedAt: "-",
    beats: [], errors: [], failedRequests: [], stuck: [], injected: [{ what: "start from a", state: true }, { what: "jump", sim: 50 }, { what: "start from b", state: true }],
    deaths: [], dom: new Map(), shots: 3, renderers: [], counts: {}, wallMs: 600000, stopped: "SIGTERM",
    segments: [
      { file: "a.json", mission: "m1", startTick: 1000, endTick: 1000 + 300 * 60, sim: 300, result: "time", passed: false, jumps: 1, injectedBefore: 1 },
      { file: "b.json", mission: "m2", startTick: 5000, sim: 0, injectedBefore: 3 },
    ],
    lastSnap: { tick: 5000 + 320 * 60, quests: [] },
  };
  writeReport(run, dir);
  const md = readFileSync(join(dir, "report.md"), "utf8");
  check(/Played 620 sim seconds/.test(md), "a two-state run reports 300 + 320 = 620 sim seconds played");
  check(/stopped from outside \(SIGTERM\)/.test(md) && !/crashed/.test(md), "a SIGTERM reads as stopped from outside, not a crash");
  check(/\| a\.json \| m1 \| 300 \| no \| 1 \|/.test(md) && /\| b\.json \| m2 \| 320 \| no \| 0 \|/.test(md), "each state is listed with its mission, sim seconds, pass and jumps");
}

// The survival verbs (survive.mjs) on the guide lines Last Light Ice shows (sim guide/open.ts, night.ts).
{
  const items = [
    { id: "plank", name: "Plank", kind: "material" }, { id: "plank_wall_item", name: "Plank Wall", kind: "block" },
    { id: "workbench_item", name: "Workbench", kind: "block" }, { id: "torch_item", name: "Torch", kind: "block" },
    { id: "salvage_pick", name: "Salvage Pick", kind: "tool" }, { id: "snow_berries", name: "Snow Berries", kind: "food" },
    { id: "old_journal_page", name: "Old Journal Page", kind: "collectible" },
  ];
  const craftHow = (n) => `Press {craft} to open crafting, pick ${n} and make it.`;
  const placeHow = "Press {build}, pick the block, aim at a free spot and press {attack} to place it.";
  let st = survivalStep({ text: "Make 4 Planks.", how: craftHow("a Plank"), t: null }, items);
  check(st?.verb === "craft" && st.item === "plank" && st.count === 4, "\"Make 4 Planks.\" is crafting 4 Planks (the step the live run gave up on)");
  st = survivalStep({ text: "Make a Salvage Pick at your Workbench.", how: craftHow("a Salvage Pick"), t: { x: 1, y: 1 } }, items);
  check(st?.verb === "craft" && st.item === "salvage_pick" && st.count === 1, "\"Make a Salvage Pick at your Workbench.\" is one Salvage Pick");
  st = survivalStep({ text: "Place 4 Plank Walls at Camp Clearing.", how: placeHow, t: { x: 1, y: 1 } }, items);
  check(st?.verb === "place" && st.item === "plank_wall_item" && st.count === 4 && !st.here, "\"Place 4 Plank Walls\" names the Plank Wall (the longer name), 4 of them");
  st = survivalStep({ text: "Place 4 Plank Walls at Camp Clearing (3 so far).", how: placeHow, t: null, progress: { n: 3, of: 4 } }, items);
  check(st?.count === 1, "with 3 of 4 placed, one more Plank Wall");
  st = survivalStep({ text: "Place the Workbench here.", how: "Press {build} to hold a block from your bag, aim at a free spot and press {attack} to place it.", t: null }, items);
  check(st?.verb === "place" && st.item === "workbench_item" && st.here, "\"Place the Workbench here.\" is a placement where the player stands");
  st = survivalStep({ text: "Place a Torch here and stay in its light until morning.", how: "", t: null }, items);
  check(st?.verb === "place" && st.item === "torch_item", "the night line \"Place a Torch here ...\" (no how line) places a Torch");
  check(survivalStep({ text: "Place the Old Journal Page on the altar.", how: "Stand next to it and press {interact}.", t: null }, items) === null, "\"Place ... on\" an object with {interact} is not build mode");
  check(survivalStep({ text: "Chop 4 Driftwood on Wreck Shore.", how: "Stand next to it and hit it with {attack}.", t: null }, items) === null, "a gather step is not a survival verb (it is a hit)");
  check(craftsFor(4, 2) === 2 && craftsFor(3, 2) === 2 && craftsFor(1, 1) === 1 && craftsFor(2, 2) === 1, "Make presses: 4 Planks at x2 is 2 presses, 3 is 2, 2 is 1");
  const rows = [{ name: "Plank Wall", per: 1, ready: true }, { name: "Plank", per: 2, ready: true }];
  check(pickRecipe(rows, "Plank")?.per === 2 && pickRecipe(rows, "Plank Wall")?.per === 1, "the crafting row is found by its exact name (Plank is not Plank Wall)");
  const cells = placeCells(10.5, 10.5, { x: 15, y: 10.5 });
  check(cells.length > 0 && !cells.some((c) => c.x === 10 && c.y === 10), "placement cells never include the player's own cell");
  check(cells.every((c) => Math.hypot(c.x + 0.5 - 10.5, c.y + 0.5 - 10.5) <= PLACE_REACH), "placement cells are within reach");
  check(cells[0].x === 11 && cells[0].y === 10, "the first cell tried is the one toward the marker");
  check(needAction({ hunger: 0.3, warmth: 1, foods: 1 }) === "eat" && needAction({ hunger: 0.3, warmth: 1, foods: 0 }) === null, "eat when the Food bar is red and there is food; nothing to eat, nothing to do");
  check(needAction({ hunger: 1, warmth: 0.2 }) === "warm" && needAction({ hunger: 1, warmth: 0.5, warming: true }) === "warm" && needAction({ hunger: 1, warmth: 0.5 }) === null, "warm up below a third, and keep at it until warm enough");
  check(carriedLight(items, [{ id: "torch", kind: "light", item: "torch_item", name: "Torch" }], { torch_item: 2 })?.item === "torch_item", "a torch in the bag is a light to place");
}

// Walking to a placed Workbench (Last Light Ice's live run circled it for a minute and a half).
{
  // 3x3 around the Workbench at 107,63: only the bench itself solid.
  const open = [false, false, false, false, true, false, false, false, false];
  const ap = approachPoint(open, { x: 107.5, y: 63.5 }, { x: 106, y: 61.8 });
  check(ap && Math.hypot(ap.x - 107.5, ap.y - 63.5) <= 1.5 && !(ap.x === 107.5 && ap.y === 63.5), "a marker on a solid cell is walked to the free cell beside it");
  check(approachPoint([false, false, false, false, false, false, false, false, false], { x: 5.5, y: 5.5 }, { x: 1, y: 1 }) === null, "a marker on a free cell needs no stand-in");
  const keep = approachPoint(open, { x: 107.5, y: 63.5 }, { x: 110, y: 66 }, { x: 106.5, y: 63.5 });
  check(keep?.x === 106.5 && keep?.y === 63.5, "the side chosen before is kept while it is free (no swinging between sides)");
  // Corner (106,62) is cut off when the cells above and left of the bench are solid.
  const cut = [false, true, false, true, true, false, false, false, false];
  const c2 = approachPoint(cut, { x: 107.5, y: 63.5 }, { x: 105.6, y: 61.6 });
  check(c2 && !(c2.x === 106.5 && c2.y === 62.5), "a corner cut off by the two cells beside it is not used");
  // Facing north (yaw 0), the bench is behind and to the right: turn first, no forward key.
  const me = { x: 106, y: 61.8, yaw: 0 };
  const st = footSteer(me, { x: 107.5, y: 63.5 });
  check(!st.forward && st.turn > 0 && st.turnKey === "KeyX", "chase/first person: a way behind is a turn first, no forward");
  check(footSteerOld(me, { x: 109, y: 60 }).keys.includes("KeyW") && footSteerOld(me, { x: 109, y: 60 }).keys.includes("KeyX"), "(the old steering held forward and a turn together)");
  const ahead = footSteer({ x: 0, y: 0, yaw: 0 }, { x: 0.3, y: -5 });
  check(ahead.forward && Math.abs(ahead.turn) < 0.1, "a way nearly straight ahead: forward with at most a small timed turn");
  check(Math.abs(turnMs(1.1) - 500) < 1, "a turn of 1.1 rad is a 0.5 s tap at 2.2 rad/s");
}

// The report says how far play got inside a quest (stages passed, step k of n), not only quests done.
{
  const dir = mkdtempSync(join(tmpdir(), "act-check-"));
  writeReport({ url: "u", gameId: "g", beats: [{ beat: "quest_started" }, { beat: "quest_advanced" }], findings: [], errors: [], failedRequests: [], stuck: [], injected: [], deaths: [], dom: new Map(), renderers: [], counts: {}, mode: "guide", camera: "c", size: "1x1", startedAt: "t",
    lastSnap: { tick: 600, quests: [{ id: "scrap_and_driftwood", state: "active", stage: 1, steps: 3, progress: 0, goal: 3, instruction: "Mine 3 Scrap Metal on Wreck Shore." }] } }, dir);
  const md = readFileSync(join(dir, "report.md"), "utf8");
  check(/Quest stages passed: 1; open: scrap_and_driftwood at step 2 of 3 \(0\/3: Mine 3 Scrap Metal/.test(md), "the report gives stages passed and step 2 of 3");
}

console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
