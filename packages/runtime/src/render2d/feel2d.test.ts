import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FLAT_FEEL_CAMERA, SIDE_FEEL_MODEL_IDS, SIDE_FEEL_MODELS, TOP_FEEL_MODEL_IDS, TOP_FEEL_MODELS, parseSpec, type FlatFeelModel } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { noise1 } from "../assets/hash";
import { Camera, type CamBounds } from "./camera";
import { cameraFeelFor } from "./feel2d";

const AREA: CamBounds = { x: 0, y: 0, w: 400, h: 200 };
const DT = 1 / 60;

function cam(view: "side" | "top", model: FlatFeelModel | null): Camera {
  const c = new Camera(view);
  c.feel = model ? FLAT_FEEL_CAMERA[model] : null;
  c.resize(1280, 720);
  if (c.feel) c.setZoom(c.feel.zoom);
  c.limit = AREA;
  c.snap(100, 100, AREA);
  return c;
}

class Before {
  x = 100;
  y = 100;
  lookX = 0;
  lookY = 0;
  trauma = 0;
  time = 0;
  sx = 0;
  sy = 0;
  rot = 0;
  constructor(private side: boolean, private viewH: number, private clamp: (x: number, y: number) => { x: number; y: number }) {}
  update(dt: number, target: { x: number; y: number }, vel: { x: number; y: number }, facing: number, grounded: boolean): void {
    this.time += dt;
    const side = this.side;
    const leadX = side ? Math.max(-1, Math.min(1, vel.x / 8)) * 3.2 + facing * 0.8 : Math.max(-1, Math.min(1, vel.x / 6)) * 2;
    const leadY = side ? (vel.y > 10 ? Math.min(3, (vel.y - 10) * 0.25) : 0) : Math.max(-1, Math.min(1, vel.y / 6)) * 1.6;
    const kl = 1 - Math.exp(-dt * 2.5);
    this.lookX += (leadX - this.lookX) * kl;
    this.lookY += (leadY - this.lookY) * kl;
    let wantX = target.x + this.lookX;
    let wantY = target.y + this.lookY - (side ? this.viewH * (0.12 + 0.1 * 1) : 0.4);
    const dzX = side ? 1.2 : 0.9, dzY = side ? 1.6 : 0.9;
    const dx = wantX - this.x, dy = wantY - this.y;
    wantX = Math.abs(dx) > dzX ? wantX - Math.sign(dx) * dzX : this.x;
    wantY = Math.abs(dy) > dzY ? wantY - Math.sign(dy) * dzY : this.y;
    const c = this.clamp(wantX, wantY);
    const kx = 1 - Math.exp(-dt * 6);
    const ky = 1 - Math.exp(-dt * (side && !grounded && target.y < this.y + 3 ? 2.2 : 6));
    this.x += (c.x - this.x) * kx;
    this.y += (c.y - this.y) * ky;
    const cc = this.clamp(this.x, this.y);
    this.x = cc.x;
    this.y = cc.y;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const s = this.trauma * this.trauma;
    const t = this.time * 22;
    this.sx = noise1(t, 1) * s * 0.55;
    this.sy = noise1(t, 2) * s * 0.55;
    this.rot = noise1(t, 3) * s * 0.035;
  }
}

function path(t: number, side: boolean): { target: { x: number; y: number }; vel: { x: number; y: number }; facing: number; grounded: boolean } {
  const s = t * DT;
  const vx = Math.sin(s * 1.3) * 9;
  const vy = side ? (Math.floor(s) % 3 === 1 ? 14 : -3) : Math.cos(s * 0.9) * 6;
  return { target: { x: 100 + Math.sin(s * 0.7) * 30, y: 100 + Math.cos(s * 0.5) * 12 }, vel: { x: vx, y: vy }, facing: vx >= 0 ? 1 : -1, grounded: Math.floor(s * 2) % 2 === 0 };
}

interface CamMeasure {
  across: number;
  ahead: number;
  aheadAfter: number;
  slack: number;
  settle: number;
  shake: number;
  turn: number;
  shakeTime: number;
  dip: number;
}

function measure(view: "side" | "top", model: FlatFeelModel | null): CamMeasure {
  const side = view === "side";
  const speed = side ? 8 : 6;
  let c = cam(view, model);
  const across = c.viewW;
  let x = 100;
  const rest = c.x;
  let slack = -1;
  let aheadAfter = 0;
  for (let t = 0; t < 300; t++) {
    x += speed * DT;
    c.update(DT, { x, y: 100 }, { x: speed, y: 0 }, 1, true, AREA, 0);
    if (slack < 0 && Math.abs(c.x - rest) > 0.02) slack = x - 100;
    if (t === 29) aheadAfter = c.x - x;
  }
  const ahead = c.x - x;
  let settle = 0;
  let last = c.x;
  for (let t = 0; t < 900; t++) {
    c.update(DT, { x, y: 100 }, { x: 0, y: 0 }, 1, true, AREA, 0);
    if (Math.abs(c.x - last) > 0.002) settle = t + 1;
    last = c.x;
  }
  c = cam(view, model);
  c.addTrauma(0.6);
  let shake = 0;
  let turn = 0;
  let shakeTime = 0;
  for (let t = 0; t < 300; t++) {
    c.update(DT, { x: 100, y: 100 }, { x: 0, y: 0 }, 1, true, AREA, 0);
    shake = Math.max(shake, Math.hypot(c.sx, c.sy));
    turn = Math.max(turn, Math.abs(c.rot));
    if (c.trauma > 0) shakeTime = (t + 1) * DT;
  }
  c = cam(view, model);
  c.land(1);
  c.update(DT, { x: 100, y: 100 }, { x: 0, y: 0 }, 1, true, AREA, 0);
  return { across, ahead, aheadAfter, slack, settle: settle * DT, shake, turn: (turn * 180) / Math.PI, shakeTime, dip: c.sy };
}

const ROWS: [keyof CamMeasure, string, number][] = [
  ["across", "Tiles across the screen at 1280 by 720", 1], ["slack", "How far you move before the camera starts to follow, tiles", 2],
  ["aheadAfter", "Camera ahead of you half a second into a run, tiles (negative is behind)", 2], ["ahead", "Camera ahead of you in a steady run, tiles", 2],
  ["settle", "Time for the camera to come to rest after you stop, s", 2], ["shake", "Largest shake from the same blow, tiles", 3], ["turn", "Largest tilt from the same blow, degrees", 2],
  ["shakeTime", "How long the shake lasts, s", 2], ["dip", "Camera drop on landing, tiles", 2],
];

function table(title: string, view: "side" | "top", ids: (FlatFeelModel | null)[], names: Record<string, { name: string }>): string {
  const m = ids.map((id) => measure(view, id));
  const lines = [`## ${title}`, "", `| | ${ids.map((id) => (id ? names[id]!.name : "No `feel` (as today)")).join(" | ")} |`, `|---|${ids.map(() => "---").join("|")}|`];
  for (const [key, text, digits] of ROWS) lines.push(`| ${text} | ${m.map((r) => r[key].toFixed(digits)).join(" | ")} |`);
  return lines.join("\n");
}

describe("the 2D camera under a handling model", () => {
  it("without a model follows exactly as it did before", () => {
    for (const view of ["side", "top"] as const) {
      const c = cam(view, null);
      const old = new Before(view === "side", c.viewH, (x, y) => c.clamp(x, y, AREA));
      old.x = c.x;
      old.y = c.y;
      c.addTrauma(0.5);
      old.trauma = 0.5;
      for (let t = 0; t < 1200; t++) {
        const p = path(t, view === "side");
        c.update(DT, p.target, p.vel, p.facing, p.grounded, AREA, 1.1);
        old.update(DT, p.target, p.vel, p.facing, p.grounded);
        expect([c.x, c.y, c.sx, c.sy, c.rot]).toEqual([old.x, old.y, old.sx, old.sy, old.rot]);
      }
      c.land(1);
      c.update(DT, { x: 100, y: 100 }, { x: 0, y: 0 }, 1, true, AREA);
      expect(c.sy).toBe(0);
    }
  });

  it("each model has its own lead, slack, catch-up, shake and landing drop", () => {
    const side = Object.fromEntries(SIDE_FEEL_MODEL_IDS.map((m) => [m, measure("side", m)]));
    const base = measure("side", null);
    expect(side.side_crisp!.slack).toBeLessThan(base.slack * 0.5);
    expect(side.side_floaty!.slack).toBeGreaterThan(base.slack * 1.5);
    expect(side.side_slick!.ahead).toBeGreaterThan(base.ahead + 0.8);
    expect(side.side_crisp!.ahead).toBeLessThan(base.ahead - 0.8);
    expect(side.side_floaty!.aheadAfter).toBeLessThan(base.aheadAfter - 1.2);
    expect(side.side_crisp!.aheadAfter).toBeGreaterThan(base.aheadAfter + 0.4);
    expect(side.side_heavy!.shake).toBeGreaterThan(side.side_crisp!.shake * 2.5);
    expect(side.side_crisp!.turn).toBe(0);
    expect(side.side_punchy!.turn).toBeGreaterThan(base.turn * 1.5);
    expect(side.side_punchy!.shakeTime).toBeLessThan(side.side_floaty!.shakeTime * 0.6);
    expect(side.side_heavy!.dip).toBeGreaterThan(0.3);
    expect(side.side_crisp!.dip).toBe(0);
    expect(side.side_heavy!.across).toBeLessThan(base.across);
    const top = Object.fromEntries(TOP_FEEL_MODEL_IDS.map((m) => [m, measure("top", m)]));
    const flat = measure("top", null);
    expect(top.top_crisp!.slack).toBeLessThan(flat.slack * 0.5);
    expect(top.top_glide!.settle).toBeGreaterThan(top.top_crisp!.settle * 2);
    expect(top.top_glide!.aheadAfter).toBeLessThan(flat.aheadAfter - 0.8);
    expect(top.top_runner!.ahead).toBeGreaterThan(flat.ahead + 0.8);
    expect(top.top_heavy!.shake).toBeGreaterThan(top.top_crisp!.shake * 2.5);
    for (const ids of [SIDE_FEEL_MODEL_IDS, TOP_FEEL_MODEL_IDS] as const) {
      const all = ids.map((m) => measure(m.startsWith("side") ? "side" : "top", m));
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          const differing = ROWS.filter(([k]) => Math.abs(all[i]![k] - all[j]![k]) >= 0.2 * Math.max(Math.abs(all[i]![k]), Math.abs(all[j]![k]), 1e-9));
          expect(differing.length, `${ids[i]} against ${ids[j]}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it("is only used in a game that holds a model of the area's own view", () => {
    for (const name of Object.keys(FIXTURES)) for (const view of ["side", "top"] as const) expect(cameraFeelFor(parseSpec(FIXTURES[name]), view), name).toBeNull();
    const side = parseSpec({ ...FIXTURES.side_emberwake!, feel: { model: "side_heavy" } });
    expect(cameraFeelFor(side, "side")).toEqual(FLAT_FEEL_CAMERA.side_heavy);
    expect(cameraFeelFor(side, "top")).toBeNull();
    const kicked = parseSpec({ ...FIXTURES.side_emberwake!, feel: { model: "side_heavy", camera: "side_crisp", kick: 5 } });
    expect(cameraFeelFor(kicked, "side")!.lead).toEqual(FLAT_FEEL_CAMERA.side_crisp.lead);
    expect(cameraFeelFor(kicked, "side")!.shake.amp).toBeGreaterThan(FLAT_FEEL_CAMERA.side_crisp.shake.amp);
    expect(cameraFeelFor(parseSpec({ ...FIXTURES.side_emberwake!, feel: { model: "top_glide" } }), "side")).toBeNull();
    expect(cameraFeelFor(parseSpec({ ...FIXTURES.open_saltmarrow!, feel: { model: "arcade" } }), "top")).toBeNull();
  });

  it("writes the measured camera table when FEEL2D_CAMERA names a file", () => {
    const text = [
      "# The 2D camera under each handling model, measured", "",
      "Read from the browser player's camera class while it followed a scripted run. Side view runs at 8 tiles a second, top view at 6.", "",
      table("Side view", "side", [null, ...SIDE_FEEL_MODEL_IDS], SIDE_FEEL_MODELS), "", table("Top view", "top", [null, ...TOP_FEEL_MODEL_IDS], TOP_FEEL_MODELS), "",
    ].join("\n");
    if (process.env.FEEL2D_CAMERA) writeFileSync(process.env.FEEL2D_CAMERA, text);
    expect(text).toContain("Camera drop on landing");
  });
});
