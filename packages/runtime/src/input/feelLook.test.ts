import { describe, expect, it } from "vitest";
import { Button, CAMERA, FEEL_MODEL_IDS, resolveFeel, type FeelView, type OpenView, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { InputSource } from "../contracts";
import { entity, testState } from "../audio/testkit";
import { InputCore } from "./core";
import { Pad } from "./bindings";
import { readPads, type PadLike } from "./gamepad";
import { readFrame, type FrameContext } from "./camera";
import { LookShaper } from "./feelLook";
import { relevantButtons } from "./relevance";
import { openControlGroups } from "./reference";
import { touchLayout } from "./touch";

const stored = OPEN_FIXTURES.open_saltmarrow!;
const city = { ...stored, open: { ...stored.open!, explore: undefined } };
const DT = 1 / 60;
const feelView = (over: Partial<FeelView> = {}): FeelView => ({ stance: "stand", sprint: false, aim: 0, bloom: 0, kick: 0, rise: 0, draw: 1, z: 0, land: 0, ...over });

function openView(over: Partial<OpenView> = {}): OpenView {
  return {
    region: "", clock: { hour: 10, day: 1, phase: "day", sun: 0.8 }, wanted: null, vehicle: null, arsenal: null, build: null,
    recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null,
    money: 0, rep: {}, ...over,
  };
}
const state = (feel?: FeelView): SimState => ({ ...testState({ entities: [entity({ x: 10, y: 10 })], open: openView() }), ...(feel ? { feel } : {}) });

function rig(mode: "first" | "chase" | "overhead") {
  const r = { yaw: 0, pitch: 0, rate: [0, 0] as [number, number] };
  const renderer: NonNullable<FrameContext["renderer"]> = {
    view: () => ({ yaw: r.yaw, pitch: r.pitch, mode }),
    screenToWorld: (sx, sy) => ({ x: sx / 10, y: sy / 10 }),
    turnCamera: () => {},
    lookBy: (dy, dp) => { r.yaw += dy; r.pitch += dp; },
    lookRate: (y, p) => { r.rate = [y, p]; },
  };
  return { r, renderer };
}
const core = () => new InputCore({ view: "top", twinStick: false, profile: "open" });
const src = (c: InputCore) => c as unknown as InputSource;
const settle = (s: LookShaper, x: number, y: number, seconds: number, aim = 0) => {
  let o = { x: 0, y: 0 };
  for (let t = 0; t < seconds; t += DT) o = s.stick(x, y, DT, aim);
  return o;
};

describe("look shaping of a handling model", () => {
  it("bends the stick by the model's curve: half a push turns less under a steeper curve", () => {
    const half = (m: (typeof FEEL_MODEL_IDS)[number]) => settle(new LookShaper(resolveFeel({ model: m }).camera.look), 0.5, 0, 1).x;
    const heavy = resolveFeel({ model: "heavy" }).camera.look, arcade = resolveFeel({ model: "arcade" }).camera.look;
    expect(heavy.curve).toBeGreaterThan(arcade.curve);
    expect(half("heavy")).toBeLessThan(half("arcade"));
    expect(half("heavy")).toBeCloseTo(Math.pow(0.5, heavy.curve), 2);
  });

  it("speeds a full push up to the model's top rate over its ramp, and not before", () => {
    const L = resolveFeel({ model: "arcade" }).camera.look;
    const s = new LookShaper(L);
    const early = settle(s, 1, 0, Math.max(DT * 2, L.ramp * 0.1)).x;
    const late = settle(s, 1, 0, L.ramp + 1).x;
    expect(late).toBeCloseTo(L.accel, 2);
    if (L.accel > 1) expect(early).toBeLessThan(late);
    expect(settle(new LookShaper(L), 0.6, 0, L.ramp + 1).x).toBeLessThan(1);
  });

  it("smooths more for the heavy model than the arcade one", () => {
    const after = (m: (typeof FEEL_MODEL_IDS)[number]) => new LookShaper(resolveFeel({ model: m }).camera.look).stick(1, 0, DT).x / 1;
    expect(after("heavy")).toBeLessThan(after("arcade"));
    const s = new LookShaper(resolveFeel({ model: "heavy" }).camera.look);
    settle(s, 1, 0, 1);
    expect(s.stick(0, 0, DT).x).toBeGreaterThan(0);
    expect(settle(s, 0, 0, 2).x).toBe(0);
  });

  it("slows the look down the sights", () => {
    const L = resolveFeel({ model: "tactical" }).camera.look;
    const s = new LookShaper(L);
    expect(s.scale(1)).toBeCloseTo(L.mouse * L.aim, 6);
    expect(s.scale(0)).toBeCloseTo(L.mouse, 6);
    expect(settle(new LookShaper(L), 0.5, 0, 1, 1).x).toBeLessThan(settle(new LookShaper(L), 0.5, 0, 1, 0).x);
  });
});

describe("the frame reader under a handling model", () => {
  it("leaves a game without the field exactly as it was", () => {
    const c = core();
    const { r, renderer } = rig("first");
    readFrame(src(c), { renderer, state: state(), spec: city });
    c.lookMove(100, -50);
    c.keyDown("Space");
    const f = readFrame(src(c), { renderer, state: state(), spec: city });
    expect(r.yaw).toBeCloseTo(100 * CAMERA.look.mouse, 9);
    expect(f.buttons & Button.Jump).toBe(0);
  });

  it("scales the mouse by the model and by the sights", () => {
    const spec = { ...city, feel: { model: "tactical" as const } };
    const L = resolveFeel(spec.feel).camera.look;
    const c = core();
    const { r, renderer } = rig("first");
    readFrame(src(c), { renderer, state: state(feelView()), spec });
    c.lookMove(100, 0);
    readFrame(src(c), { renderer, state: state(feelView()), spec });
    expect(r.yaw).toBeCloseTo(100 * CAMERA.look.mouse * L.mouse, 9);
    const before = r.yaw;
    c.lookMove(100, 0);
    readFrame(src(c), { renderer, state: state(feelView({ aim: 1 })), spec });
    expect(r.yaw - before).toBeCloseTo(100 * CAMERA.look.mouse * L.mouse * L.aim, 9);
  });

  it("passes the jump press when the model can hop or climb over", () => {
    for (const m of FEEL_MODEL_IDS) {
      const spec = { ...city, feel: { model: m } };
      const H = resolveFeel(spec.feel);
      const c = core();
      const { renderer } = rig("first");
      readFrame(src(c), { renderer, state: state(feelView()), spec });
      c.keyDown("Space");
      const f = readFrame(src(c), { renderer, state: state(feelView()), spec });
      const hops = !!H.move.jump || !!H.move.mantle;
      expect((f.buttons & Button.Jump) !== 0, m).toBe(hops);
      expect((f.buttons & Button.Dash) !== 0, m).toBe(!hops);
      c.keyUp("Space");
      c.keyDown("ShiftLeft");
      expect(readFrame(src(c), { renderer, state: state(feelView()), spec }).buttons & (Button.Dash | Button.Jump)).toBe(Button.Dash);
    }
  });

  it("sends a pad press that is both jump and sprint as both, for the sim to read as a tap or a hold", () => {
    const pad = (pressed: number[]): PadLike => ({
      connected: true, mapping: "standard", axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
    });
    const spec = { ...city, feel: { model: "arcade" as const } };
    for (const [game, want] of [[spec, Button.Jump | Button.Dash], [city, Button.Dash]] as const) {
      const c = core();
      const { renderer } = rig("first");
      readFrame(src(c), { renderer, state: state(feelView()), spec: game });
      c.padUpdate(readPads([pad([Pad.B])], "top", "open"), 0);
      const f = readFrame(src(c), { renderer, state: state(feelView()), spec: game });
      expect(f.buttons & (Button.Jump | Button.Dash)).toBe(want);
    }
  });

  it("stands the player up when they sprint or jump out of a crouch", () => {
    const spec = { ...city, feel: { model: "arcade" as const } };
    const c = core();
    const { renderer } = rig("first");
    readFrame(src(c), { renderer, state: state(feelView()), spec });
    c.keyDown("KeyQ");
    c.keyUp("KeyQ");
    let f = readFrame(src(c), { renderer, state: state(feelView()), spec });
    expect(f.buttons & Button.Sneak).toBeTruthy();
    expect(c.sneaking).toBe(true);
    c.keyDown("ShiftLeft");
    f = readFrame(src(c), { renderer, state: state(feelView({ stance: "crouch" })), spec });
    expect(f.buttons & Button.Sneak).toBe(0);
    expect(c.sneaking).toBe(false);
  });
});

describe("controls a handling model adds", () => {
  const player = { weapons: { primary: "pistol", secondary: "", special: "" }, abilities: ["sprint"], quickItem: "" };

  it("makes jump, crouch and sights relevant only when the model has them", () => {
    const base = relevantButtons(city, player);
    expect(base & Button.Jump).toBe(0);
    expect(base & Button.Sneak).toBe(0);
    for (const m of FEEL_MODEL_IDS) {
      const spec = { ...city, feel: { model: m } };
      const H = resolveFeel(spec.feel);
      const bits = relevantButtons(spec, player);
      expect((bits & Button.Jump) !== 0, m).toBe(!!H.move.jump || !!H.move.mantle);
      expect((bits & Button.Sneak) !== 0, m).toBe(!!H.move.crouch);
      expect((bits & Button.Secondary) !== 0, m).toBe(!!H.weapons.sights);
      expect(bits & base).toBe(base);
    }
    const two = relevantButtons({ ...city, feel: { model: "arcade" } }, { ...player, weapons: { ...player.weapons, secondary: "" } });
    expect(two & Button.Secondary).toBe(0);
  });

  it("names them in the controls list and gives touch a crouch button", () => {
    const spec = { ...city, feel: { model: "tactical" as const } };
    const st = state(feelView());
    const groups = openControlGroups(spec, st, "keyboard", "top", relevantButtons(spec, player), false, "first");
    const names = groups.find((g) => g.title === "On foot")!.rows.map((r) => r.name);
    expect(names).toContain("Aim down the sights");
    expect(names.some((n) => n.startsWith("Crouch"))).toBe(true);
    expect(touchLayout(st, spec).buttons.some((b) => b.label === "Crouch")).toBe(true);
    expect(touchLayout(st, city).buttons.some((b) => b.label === "Crouch")).toBe(false);
    const plain = openControlGroups(city, st, "keyboard", "top", relevantButtons(city, player), false, "first");
    expect(plain.find((g) => g.title === "On foot")!.rows.map((r) => r.name)).not.toContain("Aim down the sights");
  });
});
