import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  Button, DT, FLAT_FEEL_LIMITS, SIDE, SIDE_DASH_DISTANCE, SIDE_FEEL_MODELS, SIDE_FEEL_MODEL_IDS, SIDE_FEEL_MOVE, TOP, TOP_DASH_DISTANCE, TOP_FEEL_MODELS,
  TOP_FEEL_MODEL_IDS, TOP_FEEL_MOVE, FLAT_FEEL_CAMERA, FLAT_FEEL_IMPACT, feelFitsGame, parseSpec, sideEnvelope, sideHandlingOf, t5, topHandlingOf,
  type FlatFeelModel, type GameSpec, type SideFeelModel, type TopFeelModel,
} from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Game } from "../game";
import { hurtPlayer } from "../combat/damage";
import { FEEL } from "../feel";
import { fairShotSpeed } from "../stats";
import { input, run, stateHash } from "../testing";
import { bareSpec, game, world } from "../test-utils";

const SIDE_IDS: (SideFeelModel | null)[] = [null, ...SIDE_FEEL_MODEL_IDS];
const TOP_IDS: (TopFeelModel | null)[] = [null, ...TOP_FEEL_MODEL_IDS];
const label = (m: FlatFeelModel | null) => m ?? "no feel";

function sideSpec(m: SideFeelModel | null, abilities: GameSpec["player"]["abilities"] = [], speed = 3, jump = 3): GameSpec {
  return bareSpec("side", (s) => {
    if (m) s.feel = { model: m };
    else delete s.feel;
    s.player.abilities = abilities;
    s.player.speed = speed;
    s.player.jump = jump;
  });
}

function topSpec(m: TopFeelModel | null, abilities: GameSpec["player"]["abilities"] = ["dash"]): GameSpec {
  return bareSpec("top", (s) => {
    if (m) s.feel = { model: m };
    else delete s.feel;
    s.player.abilities = abilities;
  });
}

const LEDGE_X = 12;
const LEDGE_Y = 16;
const CLIFF_H = 44;

function cliff(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < CLIFF_H; y++) {
    let line = "";
    for (let x = 0; x < 90; x++) {
      const wall = x === 0 || x === 89 || y === 0 || y >= CLIFF_H - 2;
      const shelf = x < LEDGE_X && y >= LEDGE_Y;
      line += wall || shelf ? "#" : x === 3 && y === LEDGE_Y - 1 ? "P" : ".";
    }
    rows.push(line);
  }
  return rows;
}

interface ArcOpts {
  standing?: boolean;
  double?: boolean;
  dash?: boolean;
  release?: boolean;
  reverse?: boolean;
}

interface Arc {
  pts: { x: number; h: number; t: number }[];
  apex: number;
  rise: number;
  air: number;
}

function sideArc(spec: GameSpec, o: ArcOpts = {}): Arc {
  const g = game(spec, world({ map: cliff() }));
  run(g, 3);
  const p = g.player;
  const edge = LEDGE_X - 0.1;
  if (o.standing) {
    p.x = edge;
    run(g, 3);
  } else {
    for (let i = 0; i < 400 && p.x < edge; i++) run(g, 1, { moveX: 1 });
  }
  expect(p.grounded).toBe(true);
  const x0 = p.x;
  const y0 = p.y;
  const pts: Arc["pts"] = [];
  let apex = 0;
  let rise = 0;
  let stage = 0;
  let wait = 0;
  for (let t = 1; t < 400; t++) {
    let buttons = Button.Jump;
    const falling = p.vy >= 0 && t > 2;
    if (o.double && stage === 0 && falling) {
      buttons = 0;
      stage = 1;
    } else if (o.double && stage === 1) stage = 2;
    else if (o.double && stage === 2 && falling && wait++ > 0) stage = 3;
    if (o.dash && falling && (!o.double || stage === 3)) buttons |= Button.Dash;
    const moveX = o.reverse ? -1 : o.release ? 0 : 1;
    run(g, 1, { moveX: t === 1 ? 1 : moveX, buttons });
    const h = y0 - p.y;
    pts.push({ x: p.x - x0, h, t });
    if (h > apex) {
      apex = h;
      rise = t * DT;
    }
    if (h < -14 || (p.grounded && t > 3)) break;
  }
  const down = pts.findIndex((q, i) => i > 0 && q.h <= 0 && pts[i - 1]!.h > 0);
  return { pts, apex, rise, air: (down < 0 ? pts.length : down + 1) * DT };
}

function reachAt(a: Arc, rise: number): number {
  for (let i = a.pts.length - 1; i > 0; i--) {
    const q = a.pts[i]!;
    const prev = a.pts[i - 1]!;
    if (prev.h >= rise && q.h < rise && prev.h >= q.h) {
      const k = (prev.h - rise) / Math.max(1e-9, prev.h - q.h);
      return prev.x + (q.x - prev.x) * k;
    }
  }
  return NaN;
}

function gapWorld(width: number, step = 0): string[] {
  const rows: string[] = [];
  const floor = 20;
  for (let y = 0; y < 30; y++) {
    let line = "";
    for (let x = 0; x < 60; x++) {
      const far = x >= 20 + width;
      const solid = x === 0 || x === 59 || y === 0 || (y >= floor && x < 20) || (far && y >= floor - step);
      line += solid ? "#" : x === 12 && y === floor - 1 ? "P" : ".";
    }
    rows.push(line);
  }
  return rows;
}

interface SideMeasure {
  toRun: number;
  runUp: number;
  toStop: number;
  slide: number;
  turn: number;
  apex: number;
  rise: number;
  air: number;
  hop: number;
  standing: number;
  overshoot: number;
  drift: number;
  coyote: number;
  ledge: number;
  dashLen: number;
  dashTime: number;
  dashPeak: number;
  dashRest: number;
  dashCd: number;
  landSlow: number;
  hitStop: number;
  hurtStop: number;
  knock: number;
  lunge: number;
  push: number;
}

const FLAT = `
  ################################################################
  #..............................................................#
  #..............................................................#
  #..............................................................#
  #..............................................................#
  #..............................................................#
  #..............................................................#
  #..............................................................#
  #..............................................................#
  #..............................................................#
  #...P..........................................................#
  ################################################################`;

function flatSide(spec: GameSpec): Game {
  const g = game(spec, world({ map: FLAT }));
  run(g, 3);
  return g;
}

function measureSide(m: SideFeelModel | null): SideMeasure {
  const top = t5(SIDE.runSpeed, 3);
  let g = flatSide(sideSpec(m));
  let p = g.player;
  const xStart = p.x;
  let toRun = 0;
  while (p.vx < top * 0.98 && toRun < 300) (run(g, 1, { moveX: 1 }), toRun++);
  const runUp = p.x - xStart;
  run(g, 30, { moveX: 1 });
  const xs = p.x;
  let toStop = 0;
  while (Math.abs(p.vx) > 0.05 && toStop < 300) (run(g, 1), toStop++);
  const slide = p.x - xs;

  g = flatSide(sideSpec(m));
  p = g.player;
  run(g, 60, { moveX: 1 });
  let turn = 0;
  while (p.vx > -top * 0.98 && turn < 300) (run(g, 1, { moveX: -1 }), turn++);

  const full = sideArc(sideSpec(m));
  const standing = sideArc(sideSpec(m), { standing: true });
  const reverse = sideArc(sideSpec(m), { reverse: true });
  const release = sideArc(sideSpec(m), { release: true });

  g = flatSide(sideSpec(m));
  p = g.player;
  run(g, 2, { buttons: Button.Jump });
  let hop = 0;
  for (let i = 0; i < 120; i++) {
    run(g, 1);
    hop = Math.max(hop, 11 - p.y);
    if (p.grounded && i > 3) break;
  }

  let coyote = 0;
  for (let late = 1; late <= 20; late++) {
    const c = game(sideSpec(m), world({ map: cliff() }));
    run(c, 3);
    const q = c.player;
    for (let i = 0; i < 400 && q.grounded; i++) run(c, 1, { moveX: 1 });
    run(c, late - 1, { moveX: 1 });
    const y = q.y;
    run(c, 3, { moveX: 1, buttons: Button.Jump });
    if (q.y < y) coyote = late;
    else break;
  }

  let ledge = 0;
  for (let k = 1; k <= 14; k++) {
    const lip = k * 0.02;
    const c = game(sideSpec(m), world({ map: gapWorld(0, 2) }));
    run(c, 3);
    const q = c.player;
    q.x = 20 - q.w / 2 - 0.02;
    q.y = 18 + lip - 0.012;
    q.vx = top;
    q.vy = 0.6;
    q.grounded = false;
    run(c, 2, { moveX: 1 });
    if (q.grounded && q.y <= 18.001 && q.x > 20 - q.w / 2) ledge = lip;
  }

  g = flatSide(sideSpec(m, ["dash"]));
  p = g.player;
  run(g, 40, { moveX: 1 });
  const dx0 = p.x;
  run(g, 1, { moveX: 1, buttons: Button.Dash });
  let dashTime = 1;
  let dashPeak = Math.abs(p.vx);
  while (g.d.pl.dashT > 0 && dashTime < 200) {
    run(g, 1, { moveX: 1 });
    dashTime++;
    if (g.d.pl.dashT > 0) dashPeak = Math.max(dashPeak, Math.abs(p.vx));
  }
  const dashLen = p.x - dx0;
  let dashRest = 0;
  while (p.vx < top * 0.6 && dashRest < 200) (run(g, 1, { moveX: 1 }), dashRest++);

  g = game(sideSpec(m), world({ map: cliff() }));
  p = g.player;
  run(g, 3);
  for (let i = 0; i < 400 && (p.grounded || p.y < CLIFF_H - 3); i++) run(g, 1, { moveX: 1 });
  let landSlow = 0;
  for (let i = 0; i < 40 && !p.grounded; i++) run(g, 1, { moveX: 1 });
  for (let i = 0; i < 60; i++) {
    run(g, 1, { moveX: 1 });
    if (p.vx < top * 0.9) landSlow = i + 1;
  }

  g = flatSide(sideSpec(m));
  g.hitstop(FEEL.hitstopHit);
  const hitStop = g.d.hitstop;
  g = flatSide(sideSpec(m));
  g.hitstop(FEEL.hitstopPlayerHurt, true);
  const hurtStop = g.d.hitstop;

  g = flatSide(sideSpec(m));
  p = g.player;
  p.x = 30;
  run(g, 2);
  const kx = p.x;
  hurtPlayer(g, 1, { source: 0, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "contact" });
  run(g, 90);
  const knock = p.x - kx;

  const I = m ? FLAT_FEEL_IMPACT[m] : null;
  return {
    toRun: toRun * DT, runUp, toStop: toStop * DT, slide, turn: turn * DT,
    apex: full.apex, rise: full.rise, air: full.air, hop,
    standing: reachAt(standing, 0), overshoot: Math.max(...reverse.pts.map((q) => q.x)), drift: reachAt(release, 0),
    coyote: coyote * DT, ledge,
    dashLen, dashTime: dashTime * DT, dashPeak, dashRest: dashRest * DT, dashCd: sideDashCd(m),
    landSlow: landSlow * DT, hitStop, hurtStop, knock,
    lunge: FEEL.lungeSide * (I ? I.lunge : 1), push: I ? I.push : 1,
  };
}

function sideDashCd(m: SideFeelModel | null): number {
  const g = flatSide(sideSpec(m, ["dash"]));
  return g.d.pl.dashCdMax;
}

interface TopMeasure {
  walk: number;
  toWalk: number;
  toStop: number;
  slide: number;
  turn: number;
  swing: number;
  runTop: number;
  toRun: number;
  dashLen: number;
  dashTime: number;
  dashPeak: number;
  dashRest: number;
  dashCd: number;
  hitStop: number;
  hurtStop: number;
  knock: number;
  lunge: number;
  push: number;
}

function openTop(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 50; y++) {
    let line = "";
    for (let x = 0; x < 120; x++) line += x === 0 || x === 119 || y === 0 || y === 49 ? "#" : x === 10 && y === 25 ? "P" : ".";
    rows.push(line);
  }
  return rows;
}

function flatTop(spec: GameSpec): Game {
  const g = game(spec, world({ map: openTop() }, "top"));
  run(g, 3);
  return g;
}

function measureTop(m: TopFeelModel | null): TopMeasure {
  const speed = (g: Game) => Math.hypot(g.player.vx, g.player.vy);
  let g = flatTop(topSpec(m));
  let p = g.player;
  const walkTop = g.moveSpeed;
  let toWalk = 0;
  while (speed(g) < walkTop * 0.98 && toWalk < 300) (run(g, 1, { moveX: 1 }), toWalk++);
  run(g, 12, { moveX: 1 });
  const walk = speed(g);
  const xs = p.x;
  let toStop = 0;
  while (speed(g) > 0.05 && toStop < 300) (run(g, 1), toStop++);
  const slide = p.x - xs;

  g = flatTop(topSpec(m));
  p = g.player;
  run(g, 14, { moveX: 1 });
  let turn = 0;
  while (p.vx > -walkTop * 0.98 && turn < 300) (run(g, 1, { moveX: -1 }), turn++);

  g = flatTop(topSpec(m));
  p = g.player;
  run(g, 14, { moveX: 1 });
  const cornerX = p.x;
  run(g, 90, { moveY: -1 });
  const swing = p.x - cornerX;

  g = flatTop(topSpec(m));
  p = g.player;
  let toRun = 0;
  let runTop = 0;
  for (let i = 0; i < 300; i++) {
    run(g, 1, { moveX: 1 });
    if (speed(g) > runTop + 1e-6) {
      runTop = speed(g);
      toRun = i + 1;
    }
  }

  g = flatTop(topSpec(m));
  p = g.player;
  run(g, 14, { moveX: 1 });
  const dx0 = p.x;
  run(g, 1, { moveX: 1, buttons: Button.Dash });
  let dashTime = 1;
  let dashPeak = speed(g);
  while (g.d.pl.dashT > 0 && dashTime < 200) {
    run(g, 1, { moveX: 1 });
    dashTime++;
    if (g.d.pl.dashT > 0) dashPeak = Math.max(dashPeak, speed(g));
  }
  const dashLen = p.x - dx0;
  let dashRest = 0;
  while (speed(g) < walkTop * 0.6 && dashRest < 200) (run(g, 1, { moveX: 1 }), dashRest++);
  const dashCd = g.d.pl.dashCdMax;

  g = flatTop(topSpec(m));
  g.hitstop(FEEL.hitstopHit);
  const hitStop = g.d.hitstop;
  g = flatTop(topSpec(m));
  g.hitstop(FEEL.hitstopPlayerHurt, true);
  const hurtStop = g.d.hitstop;

  g = flatTop(topSpec(m));
  p = g.player;
  const kx = p.x;
  hurtPlayer(g, 1, { source: 0, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "contact" });
  run(g, 90);
  const knock = p.x - kx;

  const I = m ? FLAT_FEEL_IMPACT[m] : null;
  return {
    walk, toWalk: toWalk * DT, toStop: toStop * DT, slide, turn: turn * DT, swing, runTop, toRun: toRun * DT,
    dashLen, dashTime: dashTime * DT, dashPeak, dashRest: dashRest * DT, dashCd, hitStop, hurtStop, knock,
    lunge: FEEL.lungeTop * (I ? I.lunge : 1), push: I ? I.push : 1,
  };
}

const sideMeasures = new Map<string, SideMeasure>();
const topMeasures = new Map<string, TopMeasure>();
const sideOf = (m: SideFeelModel | null) => {
  const k = label(m);
  if (!sideMeasures.has(k)) sideMeasures.set(k, measureSide(m));
  return sideMeasures.get(k)!;
};
const topOf = (m: TopFeelModel | null) => {
  const k = label(m);
  if (!topMeasures.has(k)) topMeasures.set(k, measureTop(m));
  return topMeasures.get(k)!;
};

const SIDE_ROWS: [keyof SideMeasure, string, number][] = [
  ["toRun", "Time to full speed, s", 2], ["runUp", "Distance to full speed, tiles", 2], ["toStop", "Time to stop, s", 2], ["slide", "Distance to stop, tiles", 2],
  ["turn", "Time to turn round at a run, s", 2], ["apex", "Jump height, tiles", 2], ["rise", "Time to the top of a jump, s", 2], ["air", "Air time of a full jump, s", 2],
  ["hop", "Height of a tapped jump, tiles", 2], ["standing", "Standing jump, tiles forward", 2], ["overshoot", "Carried forward after turning back in the air, tiles", 2],
  ["drift", "Carried forward after letting go in the air, tiles", 2], ["coyote", "Late jump still counts after a ledge, s", 2], ["ledge", "Ledge lip that still catches, tiles", 2],
  ["dashLen", "Dash length, tiles", 2], ["dashTime", "Dash time, s", 2], ["dashPeak", "Dash peak speed, tiles/s", 1], ["dashRest", "After a dash, time back to a run, s", 2],
  ["dashCd", "Dash ready again after, s", 2], ["landSlow", "After a long fall, time back to a run, s", 2], ["hitStop", "Freeze when you land a hit, ticks", 0],
  ["hurtStop", "Freeze when you are hit, ticks", 0], ["knock", "Thrown back when hit, tiles", 2], ["lunge", "Step into a swing, tiles/s", 1], ["push", "Push on what you hit, times", 2],
];
const TOP_ROWS: [keyof TopMeasure, string, number][] = [
  ["walk", "Walking speed, tiles/s", 2], ["toWalk", "Time to walking speed, s", 2], ["toStop", "Time to stop, s", 2], ["slide", "Distance to stop, tiles", 2],
  ["turn", "Time to turn round, s", 2], ["swing", "Carried wide through a square turn, tiles", 2], ["runTop", "Top speed if you keep going, tiles/s", 2],
  ["toRun", "Time to top speed, s", 2], ["dashLen", "Dodge length, tiles", 2], ["dashTime", "Dodge time, s", 2], ["dashPeak", "Dodge peak speed, tiles/s", 1],
  ["dashRest", "After a dodge, time back to a walk, s", 2], ["dashCd", "Dodge ready again after, s", 2], ["hitStop", "Freeze when you land a hit, ticks", 0],
  ["hurtStop", "Freeze when you are hit, ticks", 0], ["knock", "Thrown back when hit, tiles", 2], ["lunge", "Step into a swing, tiles/s", 1], ["push", "Push on what you hit, times", 2],
];

function table<M>(title: string, ids: (FlatFeelModel | null)[], names: Record<string, { name: string }>, rows: [keyof M, string, number][], of: (m: never) => M): string {
  const head = ids.map((m) => (m ? `${names[m]!.name} (\`${m}\`)` : "No `feel` (as today)"));
  const lines = [`## ${title}`, "", `| | ${head.join(" | ")} |`, `|---|${ids.map(() => "---").join("|")}|`];
  for (const [key, text, digits] of rows) lines.push(`| ${text} | ${ids.map((m) => (of(m as never)[key] as number).toFixed(digits)).join(" | ")} |`);
  return lines.join("\n");
}

function camTable(title: string, ids: FlatFeelModel[], names: Record<string, { name: string }>): string {
  const rows: [string, (m: FlatFeelModel) => number, number][] = [
    ["Zoom (1 is as today, lower is closer)", (m) => FLAT_FEEL_CAMERA[m].zoom, 2], ["Camera looks ahead at full speed, tiles", (m) => FLAT_FEEL_CAMERA[m].lead.run, 1],
    ["Camera looks ahead of where you face, tiles", (m) => FLAT_FEEL_CAMERA[m].lead.face, 1], ["Free movement before the camera follows, tiles across", (m) => FLAT_FEEL_CAMERA[m].dead.x, 1],
    ["Camera catch-up rate, per second", (m) => FLAT_FEEL_CAMERA[m].follow.x, 1], ["Camera drop on a hard landing, tiles", (m) => FLAT_FEEL_CAMERA[m].land, 2],
    ["Shake size, times", (m) => FLAT_FEEL_CAMERA[m].shake.amp, 1], ["Squash and stretch, times", (m) => FLAT_FEEL_CAMERA[m].squash, 1], ["Dust, times", (m) => FLAT_FEEL_CAMERA[m].dust, 1],
  ];
  const lines = [`## ${title}`, "", `| | ${ids.map((m) => names[m]!.name).join(" | ")} |`, `|---|${ids.map(() => "---").join("|")}|`];
  for (const [text, get, digits] of rows) lines.push(`| ${text} | ${ids.map((m) => get(m).toFixed(digits)).join(" | ")} |`);
  return lines.join("\n");
}

function apart(a: number, b: number): boolean {
  const big = Math.max(Math.abs(a), Math.abs(b));
  return big > 1e-9 && Math.abs(a - b) >= 0.2 * big;
}

describe("side-view handling models, measured in the simulation", () => {
  it("every model differs from every other on at least five measures and from a game without the field on four", () => {
    const keys = SIDE_ROWS.map((r) => r[0]);
    for (const a of SIDE_FEEL_MODEL_IDS) {
      const base = keys.filter((k) => apart(sideOf(a)[k], sideOf(null)[k]));
      expect(base.length, `${a} against no feel: ${base.join(", ")}`).toBeGreaterThanOrEqual(4);
      for (const b of SIDE_FEEL_MODEL_IDS) {
        if (a >= b) continue;
        const diff = keys.filter((k) => apart(sideOf(a)[k], sideOf(b)[k]));
        expect(diff.length, `${a} against ${b}: ${diff.join(", ")}`).toBeGreaterThanOrEqual(5);
      }
    }
  }, 120_000);

  it("keeps the character each model is named for", () => {
    const m = (id: SideFeelModel | null) => sideOf(id);
    expect(m("side_crisp").toRun).toBeLessThan(m(null).toRun);
    expect(m("side_crisp").slide).toBeLessThan(m(null).slide);
    expect(m("side_crisp").hop).toBeLessThan(m(null).hop * 0.8);
    expect(m("side_floaty").air).toBeGreaterThan(m(null).air * 1.2);
    expect(m("side_floaty").ledge).toBeGreaterThan(0.1);
    expect(m("side_floaty").coyote).toBeGreaterThan(m(null).coyote);
    expect(m("side_heavy").toRun).toBeGreaterThan(m(null).toRun * 1.8);
    expect(m("side_heavy").landSlow).toBeGreaterThan(m(null).landSlow + 0.08);
    expect(m("side_heavy").hitStop).toBeGreaterThan(m(null).hitStop);
    expect(m("side_heavy").knock).toBeLessThan(m(null).knock);
    expect(m("side_slick").slide).toBeGreaterThan(m(null).slide * 3);
    expect(m("side_slick").turn).toBeGreaterThan(m(null).turn * 2.5);
    expect(m("side_slick").drift).toBeGreaterThan(m(null).drift * 1.5);
    expect(m("side_punchy").air).toBeLessThan(m(null).air * 0.85);
    expect(m("side_punchy").hitStop).toBeGreaterThanOrEqual(m(null).hitStop * 2);
    expect(m("side_punchy").dashCd).toBeLessThan(m(null).dashCd);
    expect(m("side_punchy").dashPeak).toBeGreaterThan(m(null).dashPeak * 1.5);
  }, 120_000);

  it("writes the measured table when FEEL2D_TABLE names a file", () => {
    const side = table<SideMeasure>("Side view", SIDE_IDS, SIDE_FEEL_MODELS, SIDE_ROWS, sideOf);
    const top = table<TopMeasure>("Top view", TOP_IDS, TOP_FEEL_MODELS, TOP_ROWS, topOf);
    const text = [
      "# Handling in side view and top view, measured", "",
      "Every number below was read from the simulation while it was driven with inputs, on a flat test level at speed tier 3 and jump tier 3. One tick is a sixtieth of a second.", "",
      side, "", top, "", camTable("Camera and feedback in side view, from the model's row", SIDE_FEEL_MODEL_IDS, SIDE_FEEL_MODELS), "",
      camTable("Camera and feedback in top view, from the model's row", TOP_FEEL_MODEL_IDS, TOP_FEEL_MODELS), "",
    ].join("\n");
    if (process.env.FEEL2D_TABLE) writeFileSync(process.env.FEEL2D_TABLE, text);
    expect(text).toContain("Jump height");
  }, 240_000);
});

describe("a side-view model never changes what the player can reach", () => {
  const TIERS: [number, number][] = [[1, 1], [3, 3], [5, 5], [1, 5], [5, 1], [2, 4]];
  const REACH = { least: 0.96, most: 1.04 };
  const spread = new Map<string, [number, number]>();
  const KITS: { name: string; abilities: GameSpec["player"]["abilities"]; o: ArcOpts }[] = [
    { name: "a running jump", abilities: [], o: {} },
    { name: "a standing jump", abilities: [], o: { standing: true } },
    { name: "a double jump", abilities: ["double_jump"], o: { double: true } },
    { name: "a jump and an air dash", abilities: ["dash"], o: { dash: true } },
    { name: "a double jump and an air dash", abilities: ["double_jump", "dash"], o: { double: true, dash: true } },
    { name: "a jump and a glide", abilities: ["glide"], o: {} },
  ];

  for (const model of SIDE_FEEL_MODEL_IDS) {
    it(`${model}: the same height and the same distance at every landing height, for every speed and jump tier`, () => {
      let worst = 1;
      let best = 1;
      for (const [speed, jump] of TIERS) {
        for (const kit of KITS) {
          const base = sideArc(sideSpec(null, kit.abilities, speed, jump), kit.o);
          const mine = sideArc(sideSpec(model, kit.abilities, speed, jump), kit.o);
          const where = `${model}, speed ${speed}, jump ${jump}, ${kit.name}`;
          expect(mine.apex, `${where}: height`).toBeGreaterThan(base.apex - 0.04);
          expect(mine.apex, `${where}: height`).toBeLessThan(base.apex + 0.08);
          for (let rise = -8; rise <= Math.floor(base.apex); rise++) {
            const b = reachAt(base, rise);
            const r = reachAt(mine, rise);
            if (Number.isNaN(b) || Number.isNaN(r)) continue;
            worst = Math.min(worst, r / b);
            if (!kit.o.standing) best = Math.max(best, r / b);
            expect(r, `${where}: distance landing ${rise} up`).toBeGreaterThan(b * REACH.least);
            if (!kit.o.standing) expect(r, `${where}: distance landing ${rise} up`).toBeLessThan(b * REACH.most);
          }
        }
      }
      spread.set(model, [worst, best]);
    }, 240_000);
  }

  it("writes how far each model's reach is from a game without the field when FEEL2D_REACH names a file", () => {
    const lines = ["| Model | Shortest reach against no `feel` | Longest reach against no `feel` |", "|---|---|---|"];
    for (const [model, [worst, best]] of spread) lines.push(`| \`${model}\` | ${(worst * 100).toFixed(1)}% | ${(best * 100).toFixed(1)}% |`);
    if (process.env.FEEL2D_REACH) writeFileSync(process.env.FEEL2D_REACH, lines.join("\n") + "\n");
    expect(spread.size).toBe(SIDE_FEEL_MODEL_IDS.length);
  });

  it("reaches at least what the level generator assumes a careful player can do", () => {
    for (const model of SIDE_FEEL_MODEL_IDS) {
      for (const [speed, jump] of [[1, 1], [3, 3], [5, 5]] as [number, number][]) {
        const env = sideEnvelope({ speed, jump }, []);
        const a = sideArc(sideSpec(model, [], speed, jump), { standing: true });
        expect(a.apex).toBeGreaterThan(env.jumpHeight);
        expect(reachAt(a, 0)).toBeGreaterThan(env.jumpDistance * 0.8);
      }
    }
  }, 120_000);
});

describe("top-view handling models, measured in the simulation", () => {
  it("every model differs from every other on at least five measures and from a game without the field on four", () => {
    const keys = TOP_ROWS.map((r) => r[0]);
    for (const a of TOP_FEEL_MODEL_IDS) {
      const base = keys.filter((k) => apart(topOf(a)[k], topOf(null)[k]));
      expect(base.length, `${a} against no feel: ${base.join(", ")}`).toBeGreaterThanOrEqual(4);
      for (const b of TOP_FEEL_MODEL_IDS) {
        if (a >= b) continue;
        const diff = keys.filter((k) => apart(topOf(a)[k], topOf(b)[k]));
        expect(diff.length, `${a} against ${b}: ${diff.join(", ")}`).toBeGreaterThanOrEqual(5);
      }
    }
  }, 120_000);

  it("keeps the character each model is named for", () => {
    const m = (id: TopFeelModel | null) => topOf(id);
    expect(m("top_crisp").toWalk).toBeLessThan(m(null).toWalk);
    expect(m("top_crisp").slide).toBeLessThan(m(null).slide);
    expect(m("top_glide").slide).toBeGreaterThan(m(null).slide * 3);
    expect(m("top_glide").dashTime).toBeGreaterThan(m(null).dashTime * 1.4);
    expect(m("top_heavy").toWalk).toBeGreaterThan(m(null).toWalk * 2.5);
    expect(m("top_heavy").dashRest).toBeGreaterThan(m(null).dashRest + 0.1);
    expect(m("top_heavy").knock).toBeLessThan(m(null).knock);
    expect(m("top_scrappy").hitStop).toBeGreaterThanOrEqual(m(null).hitStop * 2);
    expect(m("top_scrappy").dashCd).toBeLessThan(m(null).dashCd * 0.7);
    expect(m("top_runner").runTop).toBeGreaterThan(m(null).runTop * 1.2);
    expect(m("top_runner").swing).toBeGreaterThan(m(null).swing * 2);
  }, 120_000);

  it("never walks slower than the game's own walking speed, and a dodge covers the same ground", () => {
    for (const model of TOP_FEEL_MODEL_IDS) {
      expect(topOf(model).walk).toBeGreaterThan(topOf(null).walk - 0.01);
      expect(topOf(model).runTop).toBeLessThan(topOf(null).walk * FLAT_FEEL_LIMITS.runMulMax + 0.01);
      expect(Math.abs(topOf(model).dashLen - topOf(null).dashLen), model).toBeLessThan(0.12);
    }
  }, 120_000);

  it("a dodge crosses the same pit as in a game without the field", () => {
    const strip = (pit: number) => {
      const rows: string[] = [];
      for (let y = 0; y < 9; y++) {
        let line = "";
        for (let x = 0; x < 40; x++) line += x === 0 || x === 39 || y === 0 || y === 8 ? "#" : x >= 14 && x < 14 + pit ? "O" : x === 6 && y === 4 ? "P" : ".";
        rows.push(line);
      }
      return rows;
    };
    const crossed = (m: TopFeelModel | null, pit: number) => {
      for (let from = 13.6; from >= 12.39; from -= 0.2) {
        const g = game(topSpec(m), world({ map: strip(pit) }, "top"));
        run(g, 3);
        for (let i = 0; i < 200 && g.player.x < from; i++) run(g, 1, { moveX: 1 });
        run(g, 1, { moveX: 1, buttons: Button.Dash });
        run(g, 60, { moveX: 1 });
        if (g.state.stats.damageTaken === 0 && g.player.x > 14 + pit) return true;
      }
      return false;
    };
    let widest = 0;
    for (let pit = 1; pit <= 6; pit++) if (crossed(null, pit)) widest = pit;
    expect(widest).toBeGreaterThanOrEqual(2);
    for (const model of TOP_FEEL_MODEL_IDS) {
      expect(crossed(model, widest), `${model} crosses ${widest}`).toBe(true);
      expect(crossed(model, widest + 1), `${model} does not cross ${widest + 1}`).toBe(false);
    }
  }, 120_000);
});

describe("rules that hold under every 2D model", () => {
  it("the tables stay inside the limits", () => {
    const L = FLAT_FEEL_LIMITS;
    for (const m of SIDE_FEEL_MODEL_IDS) {
      const r = SIDE_FEEL_MOVE[m];
      expect(r.tempo).toBeGreaterThanOrEqual(L.tempoMin);
      expect(r.tempo).toBeLessThanOrEqual(L.tempoMax);
      expect(r.steer).toBeGreaterThanOrEqual(1);
      expect(r.turn).toBeGreaterThanOrEqual(L.turnMin);
      expect(r.drift).toBeGreaterThan(0);
      expect(r.drift).toBeLessThanOrEqual(1);
      expect(r.coyote).toBeGreaterThanOrEqual(L.coyoteMin);
      expect(r.coyote).toBeLessThanOrEqual(L.coyoteMax);
      expect(r.buffer).toBeGreaterThanOrEqual(L.bufferMin);
      expect(r.ledge).toBeLessThanOrEqual(L.ledgeMax);
      expect(r.dash.time).toBeGreaterThanOrEqual(L.sideDashTime);
      expect(r.dash.curve).toBeLessThanOrEqual(L.dashCurveMax);
      expect(r.dash.carry).toBeLessThanOrEqual(1);
    }
    for (const m of TOP_FEEL_MODEL_IDS) {
      const r = TOP_FEEL_MOVE[m];
      expect(r.dash.time).toBeGreaterThanOrEqual(L.topDashTime);
      expect(r.dash.curve).toBeLessThanOrEqual(L.dashCurveMax);
      expect(r.dash.carry).toBeLessThanOrEqual(1);
      if (r.run) expect(r.run.mul).toBeLessThanOrEqual(L.runMulMax);
    }
    for (const m of [...SIDE_FEEL_MODEL_IDS, ...TOP_FEEL_MODEL_IDS]) {
      expect(FLAT_FEEL_CAMERA[m].zoom).toBeGreaterThanOrEqual(L.zoomMin);
      expect(FLAT_FEEL_CAMERA[m].zoom).toBeLessThanOrEqual(L.zoomMax);
      expect(FLAT_FEEL_IMPACT[m].hold).toBeLessThanOrEqual(L.holdMax);
    }
  });

  it("pressing the other way never stops the player more slowly than letting go", () => {
    const brake = (g: Game, counter: boolean) => {
      run(g, 90, { moveX: 1 });
      let n = 0;
      while (g.player.vx > 0.05 && n < 300) (run(g, 1, counter ? { moveX: -1 } : {}), n++);
      return n;
    };
    for (const m of SIDE_FEEL_MODEL_IDS) expect(brake(flatSide(sideSpec(m)), true), m).toBeLessThanOrEqual(brake(flatSide(sideSpec(m)), false));
    for (const m of TOP_FEEL_MODEL_IDS) expect(brake(flatTop(topSpec(m)), true), m).toBeLessThanOrEqual(brake(flatTop(topSpec(m)), false));
  });

  it("names and descriptions shown to creators hold no game names and no raw numbers", () => {
    for (const row of [...Object.values(SIDE_FEEL_MODELS), ...Object.values(TOP_FEEL_MODELS)]) {
      expect(row.name.length).toBeLessThanOrEqual(24);
      expect(row.desc).not.toMatch(/\d/);
    }
  });

  it("the fair projectile speed, the run speed and the time safe from a second hit are the game's own", () => {
    for (const m of SIDE_FEEL_MODEL_IDS) {
      const g = flatSide(sideSpec(m));
      const base = flatSide(sideSpec(null));
      expect(fairShotSpeed(g.spec, 1e9)).toBe(fairShotSpeed(base.spec, 1e9));
      expect(g.moveSpeed).toBe(base.moveSpeed);
      expect(g.env).toEqual(base.env);
      hurtPlayer(g, 1, { source: 0, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "contact" });
      expect(g.player.invulnT).toBe(SIDE.hurtInvuln);
    }
    for (const m of TOP_FEEL_MODEL_IDS) {
      const g = flatTop(topSpec(m));
      const base = flatTop(topSpec(null));
      expect(fairShotSpeed(g.spec, 1e9)).toBe(fairShotSpeed(base.spec, 1e9));
      expect(g.moveSpeed).toBe(base.moveSpeed);
      hurtPlayer(g, 1, { source: 0, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "contact" });
      expect(g.player.invulnT).toBe(TOP.hurtInvuln);
    }
  });

  it("a dash cannot be hurt for at least as long as in a game without the field", () => {
    const safe = (g: Game) => {
      run(g, 20, { moveX: 1 });
      run(g, 1, { moveX: 1, buttons: Button.Dash });
      let n = 0;
      while (g.d.pl.dashT > 0 && n < 200) {
        expect(hurtPlayer(g, 1, { source: 0, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "contact" })).toBe(false);
        run(g, 1, { moveX: 1 });
        n++;
      }
      return n;
    };
    const side = safe(flatSide(sideSpec(null, ["dash"])));
    for (const m of SIDE_FEEL_MODEL_IDS) expect(safe(flatSide(sideSpec(m, ["dash"]))), m).toBeGreaterThanOrEqual(side);
    const top = safe(flatTop(topSpec(null)));
    for (const m of TOP_FEEL_MODEL_IDS) expect(safe(flatTop(topSpec(m))), m).toBeGreaterThanOrEqual(top);
  });

  it("a model of another view is ignored and reported as not fitting", () => {
    const side = sideSpec(null);
    side.feel = { model: "top_glide" };
    expect(sideHandlingOf(side)).toBeNull();
    expect(topHandlingOf(side)).toBeNull();
    expect(feelFitsGame(side)).toBe(false);
    side.feel = { model: "arcade" };
    expect(sideHandlingOf(side)).toBeNull();
    expect(feelFitsGame(side)).toBe(false);
    side.feel = { model: "side_heavy", camera: "top_glide", impact: "side_punchy" };
    expect(sideHandlingOf(side)!.axes).toEqual({ move: "side_heavy", camera: "side_heavy", impact: "side_punchy" });
    expect(feelFitsGame(side)).toBe(true);
    const open = parseSpec(FIXTURES.open_saltmarrow);
    open.feel = { model: "side_heavy" };
    expect(feelFitsGame(open)).toBe(false);
  });

  it("the weight tier changes starting and stopping and never the jump", () => {
    const light = sideSpec("side_heavy");
    light.feel = { model: "side_heavy", weight: 1 };
    const dense = sideSpec("side_heavy");
    dense.feel = { model: "side_heavy", weight: 5 };
    const a = sideArc(light);
    const b = sideArc(dense);
    expect(Math.abs(a.apex - b.apex)).toBeLessThan(1e-9);
    expect(Math.abs(reachAt(a, 0) - reachAt(b, 0))).toBeLessThan(0.05);
    expect(sideHandlingOf(dense)!.move.start).toBeGreaterThan(sideHandlingOf(light)!.move.start * 1.8);
  });

  it("the same inputs give the same game, and a save taken in the air loads to the same state", () => {
    const play = (m: FlatFeelModel, saveAt = -1) => {
      const isSide = m.startsWith("side");
      let g = isSide ? game(sideSpec(m as SideFeelModel, ["dash", "double_jump"]), world({ map: cliff() })) : flatTop(topSpec(m as TopFeelModel));
      let r = 7;
      const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let t = 0; t < 600; t++) {
        if (t === saveAt) {
          const saved = g.save();
          g = isSide ? game(sideSpec(m as SideFeelModel, ["dash", "double_jump"]), world({ map: cliff() })) : flatTop(topSpec(m as TopFeelModel));
          g.load(saved);
        }
        let buttons = 0;
        if (rnd() < 0.3) buttons |= Button.Jump;
        if (rnd() < 0.1) buttons |= Button.Dash;
        if (rnd() < 0.1) buttons |= Button.Attack;
        g.step(input({ moveX: rnd() < 0.7 ? 1 : -1, moveY: isSide ? 0 : rnd() - 0.5, buttons }));
        g.drainEvents();
      }
      return stateHash(g);
    };
    for (const m of [...SIDE_FEEL_MODEL_IDS, ...TOP_FEEL_MODEL_IDS]) {
      const a = play(m);
      expect(play(m), m).toBe(a);
      expect(play(m, 137), `${m} after a save`).toBe(a);
    }
  }, 120_000);
});
