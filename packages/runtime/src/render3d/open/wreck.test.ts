/** Vehicle destruction in the 3D open world: stages, the burnt body's art, effects per stage, scorch marks, the blast. */
import { describe, expect, it } from "vitest";
import { BlastClaims, vehLook } from "../../render2d/open/wreck2d";
import { vehEvent, type VehSink } from "../../render2d/open/vehfx";
import { burns, mountDown, stageOf } from "./wreckPlan";
import { Flag } from "@gen/spec";
import { FULL_FX_VEHICLES, SMOKE_DARK, SMOKE_LIGHT, WRECK_SMOKE_S, emitOnTime, fullFxSet, smokeTint, stageDepth, stageFx, vehicleStage, wreckArt, type SlotLayout } from "./wreckPlan";
import { SCORCH_AGE_FADE_S, SCORCH_CAP, SCORCH_FADE_S, SCORCH_HOLD_S, ScorchPool } from "./decals";
import { flipFrame } from "./fxArt";
import { BLAST, Fx3 } from "../fx";
import type { Particles, P } from "../particles";

const view = (hp: number, flags = 0, anim: "idle" | "dead" = "idle") => ({ hp, maxHp: 100, flags, anim });

describe("vehicle stages", () => {
  it("reads intact, damaged, critical, burning and wreck from the view alone", () => {
    expect(vehicleStage(view(100))).toBe("intact");
    expect(vehicleStage(view(55))).toBe("dented");
    expect(vehicleStage(view(20))).toBe("smoking");
    expect(vehicleStage(view(0, Flag.Wrecking))).toBe("burning");
    expect(vehicleStage(view(0, Flag.Wrecked, "dead"))).toBe("wreck");
    // A husk from a save before Flag.Wrecked.
    expect(vehicleStage(view(0, 0, "dead"))).toBe("wreck");
  });

  it("goes deeper into a stage as health falls", () => {
    expect(stageDepth("dented", 0.6)).toBe(0);
    expect(stageDepth("dented", 0.3)).toBe(1);
    expect(stageDepth("smoking", 0.1)).toBeGreaterThan(stageDepth("smoking", 0.2));
  });
});

describe("effects per stage", () => {
  it("adds nothing to an intact vehicle and keeps its lights", () => {
    const f = stageFx("intact", 0, 0, "high");
    expect(f.smoke + f.flames + f.sparks + f.light).toBe(0);
    expect(f.lamps).toBe(true);
  });

  it("smokes more and darker as damage grows; dark smoke is never black", () => {
    const a = stageFx("dented", 0, 0, "high", 0.6), b = stageFx("dented", 1, 0, "high", 0.31);
    expect(b.smoke).toBeGreaterThan(a.smoke);
    expect(smokeTint(0.6)).toBe(SMOKE_LIGHT);
    expect(smokeTint(0.3)).toBe(SMOKE_DARK);
    const v = (c: number) => Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255) / 255;
    expect(v(smokeTint(0.4))).toBeLessThan(v(SMOKE_LIGHT));
    expect(v(SMOKE_DARK)).toBeGreaterThan(0.12);
    expect(v(SMOKE_DARK)).toBeLessThan(0.25);
    expect(a.flames).toBe(0);
  });

  it("keeps large flames for burning: smoking only flickers", () => {
    const c = stageFx("smoking", 1, 0, "high"), b = stageFx("burning", 0, 0, "high");
    expect(c.sparks).toBeGreaterThan(0);
    expect(c.flameSize).toBeLessThan(b.flameSize / 2);
    expect(b.flames).toBeGreaterThan(c.flames * 3);
    expect(b.charred && !b.lamps && b.light > 0 && b.scorch > 0).toBe(true);
  });

  it("lets a wreck's smoke die away over WRECK_SMOKE_S and keeps it charred and crumpled", () => {
    const w0 = stageFx("wreck", 0, 0, "high"), w1 = stageFx("wreck", 0, WRECK_SMOKE_S / 2, "high"), w2 = stageFx("wreck", 0, WRECK_SMOKE_S + 1, "high");
    expect(w0.smoke).toBeGreaterThan(w1.smoke);
    expect(w2.smoke).toBe(0);
    expect(w2.charred && w2.crumpled && !w2.lamps).toBe(true);
  });

  it("halves the rates at low quality", () => {
    expect(stageFx("burning", 0, 0, "low").flames).toBe(stageFx("burning", 0, 0, "high").flames / 2);
  });

  it("emits on time, not per frame", () => {
    const run = (fps: number) => {
      let acc = 0, n = 0;
      for (let i = 0; i < fps * 2; i++) {
        const r = emitOnTime(acc, 10, 1 / fps);
        acc = r.acc;
        n += r.n;
      }
      return n;
    };
    expect(Math.abs(run(30) - run(144))).toBeLessThanOrEqual(1);
    expect(run(60)).toBeGreaterThanOrEqual(19);
  });

  it("gives the full show to the nearest few vehicles only", () => {
    const s = fullFxSet([5, 1, 9, 3, 7, 2].map((d, id) => ({ id, d })));
    expect(s.size).toBe(FULL_FX_VEHICLES);
    expect(s.has(2)).toBe(false);
    expect(s.has(1)).toBe(true);
  });
});

describe("the burnt body's art", () => {
  const probe = (have: Record<string, SlotLayout>) => (k: string) => have[k] ?? null;

  it("prefers the vehicle's own directional wreck, then the class's", () => {
    expect(wreckArt("sedan", "car", true, probe({ "vehicle:sedan#wreck": "dir", "vehicle:_wreck_car": "dir" }))).toEqual({ source: "own", key: "vehicle:sedan#wreck" });
    expect(wreckArt("sedan", "car", true, probe({ "vehicle:_wreck_car": "dir" }))).toEqual({ source: "class", key: "vehicle:_wreck_car" });
    // A boat falls back to the older heavy class's art when that is directional.
    expect(wreckArt("skiff", "boat", true, probe({ "vehicle:_wreck_heavy": "dir" }))).toEqual({ source: "class", key: "vehicle:_wreck_heavy" });
  });

  it("never swaps directional art for a single view: it chars the vehicle's own frames", () => {
    // Heat Run's bundle as published: single-view class wrecks, directional vehicles.
    expect(wreckArt("street_sedan", "car", true, probe({ "vehicle:_wreck_car": "single" })).source).toBe("derived");
  });

  it("uses a single view only for a vehicle that is itself one picture; a model-drawn vehicle gets the charred model", () => {
    expect(wreckArt("cart", "car", false, probe({ "vehicle:_wreck_car": "single" }), true)).toEqual({ source: "single", key: "vehicle:_wreck_car" });
    // Drawn as the low-poly model in a bundle that carries the legacy single-view wreck: never the fixed picture.
    expect(wreckArt("cart", "car", false, probe({ "vehicle:_wreck_car": "single" })).source).toBe("model");
    expect(wreckArt("cart", "car", false, probe({ "vehicle:_wreck_car": "dir" }))).toEqual({ source: "class", key: "vehicle:_wreck_car" });
    expect(wreckArt("cart", "car", false, probe({})).source).toBe("model");
    expect(wreckArt("pony", "mount", false, probe({})).source).toBe("model");
  });
});

describe("scorch marks", () => {
  it("keeps at most the cap, fading the oldest", () => {
    const p = new ScorchPool(SCORCH_CAP.high);
    for (let i = 0; i < 40; i++) p.add(i * 3, 0, 1);
    expect(p.items.filter((s) => !s.fading).length).toBeLessThanOrEqual(SCORCH_CAP.high);
    expect(p.items.length).toBeLessThanOrEqual(SCORCH_CAP.high + 4);
    // The newest are the ones kept.
    expect(p.items.some((s) => s.x === 39 * 3 && !s.fading)).toBe(true);
    p.update(SCORCH_FADE_S + 0.1);
    expect(p.items.length).toBeLessThanOrEqual(SCORCH_CAP.high);
    expect(SCORCH_CAP.low).toBe(12);
  });

  it("darkens under a burning vehicle, then stays when it is gone, then wears away", () => {
    const p = new ScorchPool(4);
    p.hold(7, 5, 5, 1.2, 0.6, 0.5);
    const s = p.items[0]!;
    expect(s.cur).toBeGreaterThan(0);
    expect(s.cur).toBeLessThan(0.6);
    for (let i = 0; i < 20; i++) p.hold(7, 5.5, 5, 1.2, 0.6, 0.5);
    expect(s.cur).toBeCloseTo(0.6);
    expect(s.x).toBe(5.5);
    // A held mark is never evicted.
    for (let i = 0; i < 10; i++) p.add(i, 9, 1);
    expect(s.fading).toBe(false);
    p.release(7);
    expect(p.held()).toEqual([]);
    p.update(SCORCH_HOLD_S - 1);
    expect(p.items.includes(s)).toBe(true);
    p.update(SCORCH_AGE_FADE_S + 2);
    expect(p.items.includes(s)).toBe(false);
  });
});

describe("flipbooks", () => {
  it("holds frames unevenly and ends after their sum", () => {
    expect(BLAST.flipHold.length).toBe(8);
    const total = BLAST.flipHold.reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(500);
    expect(total).toBeLessThan(620);
    expect(flipFrame(BLAST.flipHold, 0)).toBe(0);
    expect(flipFrame(BLAST.flipHold, BLAST.flipHold[0]! + 1)).toBe(1);
    expect(flipFrame(BLAST.flipHold, total + 1)).toBe(-1);
  });
});

/** Particles that only record what was emitted. */
function recorder(): { ps: Particles; out: P[] } {
  const out: P[] = [];
  const ps = { make: () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 0.5, size: 0.3, size1: 0.3, color: 0xffffff, alpha: 1, alpha1: 0, rot: 0, vr: 0, drag: 0, gravity: 0, cell: 0, add: true, flat: false }), emit: (p: P) => out.push({ ...p }) } as unknown as Particles;
  return { ps, out };
}

const palette = { accent: "#ffcc00", key: "#66ccff", haze: "#aabbcc", shadow: "#202030" } as never;
const look = { floor: 0x808080, water: 0x3366aa, wood: 0x8a6a4a } as never;

describe("the blast", () => {
  it("draws a vehicle's blast once, with debris, a scorch mark, a flash and the camera's shake", () => {
    const { ps, out } = recorder();
    const fx = new Fx3(ps, palette, look, "high");
    const scorch: number[][] = [];
    fx.onScorch = (x, y, r) => scorch.push([x, y, r]);
    fx.vehicleAt = (x, y) => ({ kind: "car", dir: 0, len: 1.9, wid: 1, x, y });
    fx.view = "chase";
    // Today's sim: the explosion alone; stream C's: a destruct "wreck" in the same tick, either order.
    fx.handle({ t: "destruct", id: 3, stage: "wreck", x: 10, y: 10 } as never);
    fx.handle({ t: "explosion", x: 10, y: 10, r: 2.5, element: "fire" });
    expect(scorch.length).toBe(1);
    expect(fx.flashAmt).toBeCloseTo(BLAST.flash);
    expect(fx.trauma).toBe(BLAST.shake.chase);
    const chunks = out.filter((p) => p.bounces === 1);
    expect(chunks.length).toBeGreaterThanOrEqual(BLAST.debrisMin);
    expect(chunks.length).toBeLessThanOrEqual(Math.round(BLAST.debrisMax * 1.25));
    // The smoke column follows a few frames later.
    const before = out.length;
    fx.update(0.1);
    expect(out.length).toBeGreaterThan(before);
    // The flash lasts a frame or two.
    fx.update(1 / 60);
    fx.update(1 / 60);
    expect(fx.flashAmt).toBeLessThan(0.1);
  });

  it("draws a generic explosion when no vehicle blew up there", () => {
    const { ps } = recorder();
    const fx = new Fx3(ps, palette, look, "high");
    let asked = 0;
    fx.vehicleAt = () => (asked++, null);
    const scorch: number[][] = [];
    fx.onScorch = (x, y, r) => scorch.push([x, y, r]);
    fx.handle({ t: "explosion", x: 1, y: 1, r: 2, element: "fire" });
    expect(asked).toBe(1);
    expect(scorch[0]![2]).toBeLessThan(2 * BLAST.scorch);
  });
});

describe("a mount is an animal: hurt, then gone (code review 5, f1)", () => {
  const view = (over: Partial<{ hp: number; flags: number; anim: "idle" | "dead" }>) => ({ hp: 100, maxHp: 100, flags: 0, anim: "idle" as const, ...over });
  it("is drawn as itself at every health, on the fuse and as a husk, in both renderers' shared rule", () => {
    for (const v of [view({ hp: 50 }), view({ hp: 20 }), view({ hp: 0, flags: Flag.Wrecking }), view({ hp: 0, flags: Flag.Wrecked, anim: "dead" })]) {
      expect(stageOf("mount", v)).toBe("intact");
      expect(stageOf("car", v)).not.toBe("intact");
    }
    expect(burns("mount")).toBe(false);
    expect(burns("boat")).toBe(true);
  });
  it("is not drawn once the sim has taken it down; a hurt one still is", () => {
    expect(mountDown("mount", view({ hp: 20 }))).toBe(false);
    expect(mountDown("mount", view({ hp: 0, flags: Flag.Wrecking }))).toBe(true);
    expect(mountDown("mount", view({ hp: 0, flags: Flag.Wrecked, anim: "dead" }))).toBe(true);
    expect(mountDown("car", view({ hp: 0, flags: Flag.Wrecked, anim: "dead" }))).toBe(false);
  });
  it("gets no smoke, flames or sparks from the 2D look either", () => {
    const look = vehLook(view({ hp: 0, flags: Flag.Wrecking }), 0, "high", true, "mount");
    expect(look.stage).toBe("intact");
    expect(look.fx.smoke + look.fx.flames + look.fx.sparks).toBe(0);
    expect(vehLook(view({ hp: 0, flags: Flag.Wrecking }), 0, "high", true, "car").stage).toBe("burning");
  });
  it("draws no blast and no stage effects for a mount's events in the 2D fallback", () => {
    let calls = 0;
    const count = () => { calls++; };
    const sink = new Proxy({}, { get: (_t, k) => (k === "flipbook" ? () => { calls++; return false; } : count) }) as unknown as VehSink;
    const claims = new BlastClaims();
    const animal = () => ({ x: 5, y: 5, dir: 0, len: 1.6, wid: 0.7, speed: 0, animal: true });
    for (const stage of ["dented", "smoking", "burning", "wreck"] as const)
      vehEvent(sink, { t: "destruct", id: 9, kind: "vehicle", ref: "pony", stage, from: "intact", x: 5, y: 5, dir: 0, cause: "shot" }, animal, claims, "high");
    expect(vehEvent(sink, { t: "explosion", x: 5, y: 5, r: 2.5, element: "fire", source: 9 }, animal, claims, "high")).toBe(-1);
    expect(calls).toBe(0);
    // The sim's one event for a mount (stream C): gone from intact. Dust where it stood, no blast.
    expect(vehEvent(sink, { t: "destruct", id: 9, kind: "vehicle", ref: "pony", stage: "gone", from: "intact", x: 5, y: 5, dir: 0, cause: "shot" }, animal, claims, "high")).toBe(1);
  });
});
