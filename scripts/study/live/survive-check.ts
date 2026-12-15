// The live player's survival verbs (survive.mjs: craft, place, eat, warm up) against the real sim in Node,
// played the way play-live.mjs plays them, many times faster than the browser. A small person-like loop
// follows the guide: walks with the live walker (walker.mjs), hits what the "how" line says to hit, talks,
// accepts offers, and hands every survival step to the same drivers the browser uses. Where the browser
// clicks a HUD button, this sends the UI command that button sends (BagScreen.tsx "Make 1" -> craft,
// the build bar -> build, WildHud "Eat" -> eat); where it moves the mouse in build mode, this sets the
// pointer's cell (InputFrame.cursor), which is what the input layer does with the mouse.
//
//   node_modules/.bin/tsx scripts/study/live/survive-check.ts <bundle.json> [--fresh | --state FILE[,FILE...]]
//        [--until QUEST[,QUEST...]] [--limit SEC] [--old] [--verbose] [--setup JSON --fed-warm]
//        [--place ITEM@X,Y] [--at X,Y] [--guide-past REGEX] [--camera first [--yaw RAD]] [--old-walk]
//
// --camera first walks as the live player does with a chase or first-person view: the view turns at
// TURN_RATE while Z or X is held and W walks along it (travel.mjs footSteer). --old-walk walks as before the
// fix: forward and turn held together (footSteerOld), straight at a marker on a solid cell, crafting only
// within 1.6 tiles of a station's marker, and keys held through screenshots.
// --shots SEC: a screenshot every SEC sim seconds, as the live run takes beats; each lasts --shot-ticks sim
// ticks (default 90: the live run's 49 shots took 72 sim s and 3.6 wall min), during which a view turns by the
// page's clock, about 3 times faster than the sim's (TURN_RATE x 3 per sim second). The fixed player lets go
// of the keys for a shot and then looks again; --old-walk keeps holding what it held and then acts on where
// the player stood before the shot (the old play loop's look).
//
// --setup JSON is an Injection applied after the start (test setup only, e.g. low needs, night and food in
// the bag: '{"needs":{"hunger":0.2,"warmth":0.2},"hour":23,"items":{"seal_meat":2,"torch_item":2}}'), and
// --fed-warm passes once both bars are back above the red (survive.mjs NEED_LOW), having eaten when the setup
// made the player hungry.
//
// --fresh starts a new game (title, intro, the first giver); --state starts from botplay's saved states.
// Passes (exit 0) when every --until quest is done within --limit sim seconds (per state). --old plays the
// survival steps as act.mjs did before survive.mjs (crafting only beside a marker, the first Make button,
// build only toward a marker), to show the check fails without the change.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../packages/sim/src/index.ts";
import { Button, type InputFrame, type UiCommand } from "../../../packages/spec/src/index.ts";
import { recipeGroups } from "../../../packages/runtime/src/ui/open/crafting.ts";
import { routeTop, roadRoute, axisKeys } from "./nav.mjs";
import { Walker } from "./walker.mjs";
import { survivalStep, craftWith, placeWith, needAction, carriedLight, nearestLight, lightItems, approachPoint, solidAround, PLACE_NEAR, WARM_ENOUGH, NEED_LOW, STATION_REACH, AT_SIDE } from "./survive.mjs";
import { footSteer, footSteerOld, routeLength, TURN_RATE, RUN_OVER } from "./travel.mjs";

/** The live run at --play-size 640x360 played 0.68 sim seconds per wall second (its report). */
const SIM_PER_WALL = 0.68;

const argv = process.argv.slice(2);
const bundle = argv.find((a) => !a.startsWith("--") && /\.json$/.test(a));
if (!bundle) {
  console.error("usage: survive-check.ts <bundle.json> [--fresh | --state FILE[,FILE...]] [--until QUEST,...] [--limit SEC] [--old]");
  process.exit(2);
}
const opt = (n: string, d = "") => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? argv[i + 1]! : d;
};
const verbose = argv.includes("--verbose");
const old = argv.includes("--old");
const until = opt("until").split(",").filter(Boolean);
const limit = Number(opt("limit", "600"));
const setup = opt("setup") ? JSON.parse(opt("setup")) : null;
const fedWarm = argv.includes("--fed-warm");
// --place ITEM@X,Y[;ITEM@X,Y]: blocks placed before play (through build mode, as a player would), e.g. the
// Workbench Last Light Ice's live run put at 107,63. --guide-past REGEX: pass once the guide has shown a step
// matching it and then moved on (e.g. "Salvage Pick" crafted).
const prePlace = opt("place").split(";").filter(Boolean).map((t) => {
  const [item, at] = t.split("@");
  const [x, y] = at!.split(",").map(Number);
  return { item: item!, x: x!, y: y! };
});
// --at X,Y: then put the player here (where the live run was stuck).
const firstPerson = opt("camera") === "first";
const oldWalk = argv.includes("--old-walk");
let yaw = Number(opt("yaw", "0"));
const shotsEvery = Number(opt("shots", "0"));
// --pace TICKS: sim ticks between two looks at the screen beyond the slice itself (the live run's trace:
// 45 to 260 ticks apart; default 0, a perfect loop).
const pace = Number(opt("pace", "0"));
const shotTicks = Number(opt("shot-ticks", "90"));
// The old play loop acted on the look it took before a beat's screenshot: where the player stood then.
let stale: { x: number; y: number } | null = null;
let held = { moveX: 0, moveY: 0, turn: 0, buttons: 0 };
let lastShot = -1;
let shotCount = 0;
const at = opt("at") ? opt("at").split(",").map(Number) : null;
const guidePast = opt("guide-past") ? new RegExp(opt("guide-past")) : null;
const b = JSON.parse(readFileSync(bundle, "utf8"));
const spec = b.spec ?? b;
const seed = spec.meta.seed;
const world = buildWorld(spec, seed);
const states = argv.includes("--fresh") ? [""] : opt("state").split(",").filter(Boolean);
if (!states.length) states.push("");

type Sim = ReturnType<typeof createSim>;
let sim: Sim;
let cursor: { x: number; y: number } | undefined;
const counts: Record<string, number> = {};
const bump = (k: string) => (counts[k] = (counts[k] ?? 0) + 1);
const logs: Record<string, unknown>[] = [];
const log = (r: Record<string, unknown>) => {
  logs.push(r);
  if (verbose || r.kind === "craft" || r.kind === "place" || r.kind === "need") console.log(`  [${(sim.state.tick / 60).toFixed(1)}s] ${JSON.stringify(r)}`);
};

const P = () => sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
function step(f: Partial<InputFrame> = {}, n = 1): void {
  for (let i = 0; i < n; i++) {
    sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...(cursor ? { cursor } : {}), ...f, ...(i ? { ui: undefined } : {}) });
    for (const e of sim.drainEvents()) if (verbose && (e.t === "block" || e.t === "hint" || e.t === "attack")) console.log(`    event ${JSON.stringify(e).slice(0, 200)}`);
    else if (e.t === "quest" || e.t === "craft" || e.t === "need" || e.t === "eat" || e.t === "death") bump(`${e.t}${"state" in e ? `:${(e as { state: string }).state}` : ""}`);
  }
}
const ui = (c: UiCommand, ticks = 2) => step({ ui: c }, ticks);
const inv = (id: string) => sim.state.player.inventory[id] ?? 0;
const guide = () => {
  const g = sim.state.guide;
  return g ? { text: g.instruction, how: g.how ?? "", t: g.target, progress: g.progress ?? null } : null;
};

// The browser's io (act.mjs) presses {craft} and clicks the row's Make button; these send what they send.
const craftIO = {
  menu: async () => sim.state.open?.menu ?? "",
  open: async () => ui({ type: "menu", menu: "craft" }),
  close: async () => ui({ type: "menu", menu: "" }),
  settle: async () => step({}, 2),
  rows: async () => recipeGroups(spec, sim.state.player.inventory, sim.state.open?.recipes ?? []).flatMap((g) => g.rows)
    .map((r) => ({ id: r.recipe.id, name: r.name, per: r.recipe.n, ready: r.ready, status: r.status, five: r.ready && r.max >= 5 })),
  make: async (row: { id: string }, five: boolean) => {
    ui({ type: "craft", recipe: row.id, n: five ? 5 : 1 });
    return true;
  },
  have: async (id: string) => inv(id),
  log,
};
const firstBlock = () => spec.items.find((i: { kind: string; id: string }) => i.kind === "block" && inv(i.id) > 0)?.id ?? "";
const placeIO = {
  build: async () => {
    const bv = sim.state.open?.build;
    return bv ? { item: bv.item, ok: bv.ok, why: bv.why, x: bv.x, y: bv.y } : null;
  },
  enter: async () => {
    const it = firstBlock();
    if (it) ui({ type: "build", item: it });
  },
  select: async (item: string) => ui({ type: "build", item }),
  aim: async (c: { x: number; y: number }) => {
    cursor = { x: c.x + 0.5, y: c.y + 0.5 };
    step({}, 2);
  },
  click: async () => {
    step({ buttons: Button.Attack }, 3);
    step({}, 3);
  },
  have: async (id: string) => inv(id),
  player: async () => ({ x: P().x, y: P().y }),
  // Build mode keeps the move keys: walk that way for about the distance (5.5 tiles/s on foot or less).
  move: async (dx: number, dy: number) => {
    const l = Math.hypot(dx, dy) || 1;
    step({ moveX: dx / l, moveY: dy / l }, Math.round((l / 4) * 60));
    step({}, 4);
  },
  leave: async () => {
    if (sim.state.open?.build) ui({ type: "build", item: "" });
    cursor = undefined;
  },
  log,
};

// The live player's walker against this sim (nav.mjs reads the player the way the page exposes it).
(globalThis as unknown as { document: unknown }).document = { querySelector: () => ({ __genPlayer: { state: sim!.state, sim: sim!, builtWorld: world, spec } }) };
let walker: Walker;

const lights: { x: number; y: number }[] = [];
let warming = false;
let lightTry = -1;

async function tend(): Promise<boolean> {
  const nd = sim.state.open?.needs;
  if (!nd) return false;
  const foods = spec.items.filter((i: { kind: string; id: string }) => i.kind === "food" && inv(i.id) > 0)
    .sort((a: { n: number }, z: { n: number }) => (z.n ?? 0) - (a.n ?? 0));
  const want = needAction({ hunger: nd.hunger, warmth: nd.warmth, foods: foods.length, warming });
  if (!want) {
    warming = false;
    return false;
  }
  if (want === "eat") {
    log({ kind: "need", what: "eat", item: foods[0].id, hunger: +nd.hunger!.toFixed(2) });
    ui({ type: "eat", item: foods[0].id });
    return true;
  }
  warming = true;
  const p = P();
  const near = nearestLight(lights, p.x, p.y, 4);
  if (near) {
    step({}, 30);
    return true;
  }
  const light = carriedLight(spec.items, spec.blocks, sim.state.player.inventory);
  if (light) {
    log({ kind: "need", what: "warm: place a light", item: light.item, warmth: +nd.warmth!.toFixed(2) });
    const r = await placeWith(placeIO, { verb: "place", item: light.item, name: light.name, count: 1 });
    lights.push(...r.cells);
    return true;
  }
  // None in the bag: make one if a light can be made here (the browser does the same, at most once a minute).
  if (lightTry < 0 || sim.state.tick - lightTry > 3600) {
    lightTry = sim.state.tick;
    for (const l of lightItems(spec.items, spec.blocks)) {
      await craftWith(craftIO, { verb: "craft", item: l.item, name: l.name, count: 1 });
      if (inv(l.item) > 0) {
        log({ kind: "need", what: `cold: made a ${l.name} to stand by` });
        return true;
      }
    }
  }
  const far = nearestLight(lights, p.x, p.y, 30);
  if (far) {
    await walkTo({ area: sim.state.areaId, x: far.x + 0.5, y: far.y + 0.5 });
    return true;
  }
  if (nd.warmth! >= WARM_ENOUGH) warming = false;
  return false;
}

async function walkTo(t: { area: string; x: number; y: number }): Promise<void> {
  const p = P();
  const st = await walker.next({ x: p.x, y: p.y, tick: sim.state.tick }, t, sim.state.areaId);
  if (firstPerson) {
    // The view (yaw: forward is (sin yaw, -cos yaw)) turns while Z or X is held, by the page's clock: at
    // the live run's pace TURN_RATE / SIM_PER_WALL per sim second. W walks along it; the look heading goes to
    // the sim as the input layer sends it (lookHeading = yaw - pi/2). After its slice a decision's keys stay
    // down for --pace more ticks (the loop reading the screen) unless it let go of them.
    const me = { x: p.x, y: p.y, yaw };
    const left = routeLength({ x: p.x, y: p.y }, walker.route);
    const look = () => yaw - Math.PI / 2;
    const rate = TURN_RATE / SIM_PER_WALL / 60;
    if (oldWalk) {
      const fs = footSteerOld(me, st.q);
      const turn = fs.keys.includes("KeyX") ? 1 : fs.keys.includes("KeyZ") ? -1 : 0, fwd = fs.keys.includes("KeyW");
      const buttons = left > RUN_OVER && fwd ? Button.Dash : 0;
      for (let i = 0; i < 10 + pace; i++) {
        yaw += turn * rate;
        step({ moveX: fwd ? Math.sin(yaw) : 0, moveY: fwd ? -Math.cos(yaw) : 0, look: look(), buttons });
      }
      held = { moveX: fwd ? 1 : 0, moveY: 0, turn, buttons };
      return;
    }
    const fs = footSteer(me, st.q);
    if (fs.turn) {
      // A timed tap: the page turns |turn| radians whatever the sim does meanwhile.
      const n = Math.max(1, Math.round(Math.abs(fs.turn) / rate));
      for (let i = 0; i < n; i++) {
        yaw += fs.turn / n;
        step({ look: look() });
      }
    }
    held = { moveX: 0, moveY: 0, turn: 0, buttons: 0 };
    if (!fs.forward) return;
    const buttons = left > Math.max(RUN_OVER, 6) ? Button.Dash : 0;
    const keep = left >= 6;
    for (let i = 0; i < 10 + (keep ? pace : 0); i++) step({ moveX: Math.sin(yaw), moveY: -Math.cos(yaw), look: look(), buttons });
    if (!keep) step({ look: look() }, pace);
    held = keep ? { moveX: 1, moveY: 0, turn: 0, buttons } : held;
    return;
  }
  const k = axisKeys(st.dx, st.dy);
  const mx = (k.includes("KeyD") ? 1 : 0) - (k.includes("KeyA") ? 1 : 0), my = (k.includes("KeyS") ? 1 : 0) - (k.includes("KeyW") ? 1 : 0);
  step({ moveX: mx, moveY: my }, 10);
  held = { moveX: mx, moveY: my, turn: 0, buttons: 0 };
}

/** A screenshot's pause (--shots): the old player's keys stay down through it, the fixed player's do not. */
function shotPause(): void {
  shotCount++;
  if (oldWalk) stale = { x: P().x, y: P().y };
  if (!oldWalk || (!held.moveX && !held.moveY && !held.turn)) {
    step({ ...(firstPerson ? { look: yaw - Math.PI / 2 } : {}) }, shotTicks);
    return;
  }
  for (let i = 0; i < shotTicks; i++) {
    if (firstPerson) {
      yaw += (held.turn * TURN_RATE) / SIM_PER_WALL / 60;
      step({ moveX: held.moveX ? Math.sin(yaw) : 0, moveY: held.moveX ? -Math.cos(yaw) : 0, look: yaw - Math.PI / 2, buttons: held.buttons });
    } else step({ moveX: held.moveX, moveY: held.moveY, buttons: held.buttons });
  }
}

/**
 * Hit what is at (x, y) as the browser does: a short step toward it so the player faces it (a swing goes
 * where the player faces in games that aim by facing), the mouse over it (the pointer's cell is preferred
 * by a swing at blocks), then {attack}.
 */
const attackAt = (x: number, y: number, ticks = 8) => {
  const p = P();
  const dx = x - p.x, dy = y - p.y, l = Math.hypot(dx, dy) || 1;
  cursor = { x, y };
  step({ moveX: dx / l, moveY: dy / l }, 3);
  step({ aimX: dx, aimY: dy, buttons: Button.Attack }, ticks);
  step({ aimX: dx, aimY: dy }, 4);
  cursor = undefined;
};

let oldTries = 0;
let apPrev: { key: string; ap: { x: number; y: number } | null } | null = null;
/** One look at the screen and what a person does about it. */
async function act(): Promise<void> {
  const s = sim.state;
  switch (s.mode) {
    case "title":
      return ui({ type: "start" }, 10);
    case "intro":
    case "dialogue":
      return s.dialogue?.choices?.length ? ui({ type: "dialogue_choice", index: 0 }, 10) : ui({ type: "dialogue_advance" }, 10);
    case "offer":
      return ui({ type: "accept" }, 10);
    case "menu":
      return ui({ type: "menu", menu: "" }, 4);
    case "levelup":
      return ui({ type: "pick_upgrade", index: 0 }, 4);
    case "shop":
      return ui({ type: "close" }, 4);
    case "dead":
      bump("dead");
      return ui({ type: "respawn" }, 30);
    case "failed":
      return ui({ type: "retry" }, 30);
    case "playing":
      break;
    default:
      return step({}, 20);
  }
  if (!s.open) return step({}, 10);
  const live = P();
  const p = stale ? { ...live, x: stale.x, y: stale.y } : live;
  stale = null;
  // Fight what is close and hostile (the live player's rule: within 2.4 tiles).
  const foe = s.entities.filter((e) => (e.kind === "enemy" || e.kind === "boss") && e.hp > 0)
    .map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) })).sort((a, z) => a.d - z.d)[0];
  if (foe && foe.d < 2.4) return attackAt(foe.e.x, foe.e.y);
  if (!old && (await tend())) return;
  const g = guide();
  const tgt = g?.t && g.t.area === s.areaId ? g.t : null;
  const d = tgt ? Math.hypot(tgt.x - p.x, tgt.y - p.y) : Infinity;
  const sv = old ? null : survivalStep(g, spec.items);
  // A marker on a solid cell: stand on the free cell beside it (act.mjs approachFor), unless --old-walk.
  let ap: { x: number; y: number } | null = null;
  if (tgt && !oldWalk) {
    // The page's own lookup (survive.mjs solidAround), through the same document stand-in nav.mjs uses.
    const solid = solidAround([tgt.x, tgt.y]) as boolean[] | null;
    const key = `${Math.floor(tgt.x)},${Math.floor(tgt.y)}`;
    ap = approachPoint(solid, tgt, p, apPrev?.key === key ? apPrev.ap : null);
    apPrev = { key, ap };
  }
  const atSide = !!ap && Math.hypot(ap.x - p.x, ap.y - p.y) < AT_SIDE && d < 2;
  if (verbose && tgt) console.log(`    act at ${p.x.toFixed(2)},${p.y.toFixed(2)} marker ${tgt.x},${tgt.y} d ${d.toFixed(2)} side ${ap ? `${ap.x},${ap.y}` : "-"} atSide ${atSide} around ${JSON.stringify(solidAround([tgt.x, tgt.y]))} ents ${JSON.stringify(sim.state.entities.filter((e) => Math.abs(e.x - tgt.x) < 2 && Math.abs(e.y - tgt.y) < 2.5).map((e) => [e.kind, e.ref, +e.x.toFixed(1), +e.y.toFixed(1), e.w, e.h]))}`);
  if (sv?.verb === "craft" && (!tgt || d < (oldWalk ? 1.6 : Math.max(1.6, STATION_REACH)) || atSide)) {
    await craftWith(craftIO, sv);
    return step({}, 6);
  }
  if (sv?.verb === "place" && (!tgt || sv.here || d < PLACE_NEAR)) {
    const r = await placeWith(placeIO, sv, tgt ?? null);
    if (sv.item && spec.blocks?.some((bl: { kind: string; item: string }) => bl.kind === "light" && bl.item === sv.item)) lights.push(...r.cells);
    return step({}, 6);
  }
  if (old && tgt && d < 1.6 && /\{craft\}|\{build\}/.test(g?.how ?? "")) {
    // Before survive.mjs: the first Make button, or one block toward the marker.
    oldTries++;
    if (/\{craft\}/.test(g!.how)) {
      ui({ type: "menu", menu: "craft" });
      const first = (await craftIO.rows())[0];
      if (first) ui({ type: "craft", recipe: first.id, n: 1 });
      ui({ type: "menu", menu: "" });
    } else {
      const it = firstBlock();
      if (it) ui({ type: "build", item: it });
      cursor = { x: p.x + Math.sign(tgt.x - p.x) * 1.6, y: p.y + Math.sign(tgt.y - p.y) * 1.6 };
      step({ buttons: Button.Attack }, 6);
      ui({ type: "build", item: "" });
      cursor = undefined;
    }
    return step({}, 6);
  }
  // A door: walk on through it (the marker sits on the doorway).
  const door = tgt && world.areas[s.areaId]!.exits.some((e) => tgt.x >= e.rect.x - 0.6 && tgt.x <= e.rect.x + e.rect.w + 0.6 && tgt.y >= e.rect.y - 0.6 && tgt.y <= e.rect.y + e.rect.h + 0.6);
  if (tgt && door && d < 2) {
    const l = d || 1;
    return step({ moveX: (tgt.x - p.x) / l, moveY: (tgt.y - p.y) / l }, 10);
  }
  if (tgt && (d < 1.5 || atSide)) {
    if (/\{attack\}/.test(g!.how) && !/\{interact\}/.test(g!.how)) return attackAt(tgt.x, tgt.y);
    step({ aimX: tgt.x - p.x, aimY: tgt.y - p.y, buttons: Button.Interact }, 4);
    return step({}, 8);
  }
  if (tgt) return walkTo(ap ? { ...tgt, x: ap.x, y: ap.y } : tgt);
  // No marker (survive, wait for morning): stand and look.
  return step({}, 20);
}

let failed = 0;
for (const file of states) {
  sim = createSim({ spec, world, seed, autostart: true, balance: b.balance });
  if (file) sim.load(JSON.parse(readFileSync(file, "utf8")).sim);
  if (setup) {
    // A fresh game is on its title: start it first, so the setup lands in play.
    for (let i = 0; i < 200 && sim.state.mode !== "playing"; i++) await act();
    sim.inject(setup);
    step({}, 2);
  }
  for (const pp of prePlace) {
    ui({ type: "build", item: pp.item });
    cursor = { x: pp.x + 0.5, y: pp.y + 0.5 };
    step({}, 2);
    const okHere = sim.state.open?.build?.ok;
    step({ buttons: Button.Attack }, 4);
    ui({ type: "build", item: "" });
    cursor = undefined;
    console.log(`  placed ${pp.item} at ${pp.x},${pp.y}: ${okHere ? "yes" : `no (${sim.state.open?.build?.why ?? ""})`}`);
  }
  if (at) {
    sim.inject({ pos: { x: at[0]!, y: at[1]! } });
    step({}, 2);
  }
  let sawGuide = !!guidePast?.test(guide()?.text ?? "");
  walker = new Walker(async (a: unknown[]) => routeTop(a as never), async (a: unknown[]) => roadRoute(a as never), (r: Record<string, unknown>) => verbose && log(r));
  lights.length = 0;
  warming = false;
  lightTry = -1;
  cursor = undefined;
  for (const k of Object.keys(counts)) delete counts[k];
  logs.length = 0;
  const t0 = sim.state.tick;
  const name = file ? file.replace(/^.*\//, "") : "a fresh game";
  let lastGuide = "";
  let ok = false;
  while ((sim.state.tick - t0) / 60 < limit) {
    await act();
    if (shotsEvery && sim.state.mode === "playing" && (lastShot < 0 || (sim.state.tick - lastShot) / 60 >= shotsEvery)) {
      lastShot = sim.state.tick;
      shotPause();
    }
    if (verbose && sim.state.tick % 120 < 12) console.log(`  [${(sim.state.tick / 60).toFixed(1)}s] ${sim.state.mode} ${sim.state.areaId} ${P()?.x.toFixed(1)},${P()?.y.toFixed(1)} target ${JSON.stringify(guide()?.t ?? null)} solid ${guide()?.t ? sim.solidAt(guide()!.t!.x, guide()!.t!.y) : "-"} inv ${JSON.stringify(sim.state.player.inventory)} hits ${counts.hit ?? 0}`);
    const g = guide()?.text ?? "";
    if (g !== lastGuide) {
      lastGuide = g;
      console.log(`  [${(sim.state.tick / 60).toFixed(1)}s] guide: ${g}`);
    }
    const nd = sim.state.open?.needs;
    if (guidePast) {
      if (guidePast.test(guide()?.text ?? "")) sawGuide = true;
      else if (sawGuide) {
        ok = true;
        break;
      }
    }
    const mustEat = (setup?.needs?.hunger ?? 1) < NEED_LOW;
    if (fedWarm && (!mustEat || (counts.eat ?? 0) > 0) && nd && (nd.hunger ?? 1) >= NEED_LOW && (nd.warmth ?? 1) >= NEED_LOW && !warming) {
      ok = true;
      break;
    }
    if (until.length && until.every((q) => sim.state.quests.find((x) => x.id === q)?.state === "done")) {
      ok = true;
      break;
    }
    if (sim.state.mode === "won" || sim.state.mode === "lost") break;
  }
  const sec = ((sim.state.tick - t0) / 60).toFixed(1);
  const crafts = logs.filter((l) => l.kind === "craft").length, places = logs.filter((l) => l.kind === "place").length;
  const nd = sim.state.open?.needs;
  const needsNow = nd ? ` (food ${(nd.hunger ?? 1).toFixed(2)}, warmth ${(nd.warmth ?? 1).toFixed(2)})` : "";
  if (ok) console.log(`pass  ${name}: ${fedWarm ? "fed and warm" : guidePast ? `past "${guidePast.source}"` : until.join(", ")}${needsNow} after ${sec} sim s (${crafts} crafting visits, ${places} build visits, events ${JSON.stringify(counts)})`);
  else {
    failed++;
    const q = sim.state.quests.filter((x) => x.state === "active").map((x) => `${x.id}#${x.stage} ${x.progress}/${x.goal}`).join(", ");
    console.log(`FAIL  ${name}: not done after ${sec} sim s${needsNow}; at "${guide()?.text ?? ""}" (${q})${old ? ` [old rules, ${oldTries} survival tries]` : ""}`);
  }
}
process.exit(failed ? 1 : 0);
