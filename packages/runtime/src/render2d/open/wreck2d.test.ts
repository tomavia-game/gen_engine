import { describe, expect, it } from "vitest";
import { Flag, type SimEvent } from "@gen/spec";
import { smoulder, stageFx as stageFx3 } from "../../render3d/open/wreckPlan";
import { BLAST2D, BlastClaims, DECALS, DecalPool, crashFx, debrisAlpha, debrisAt, debrisCount, flipFrame, rearWheels, vehLook, wreckArt2d, type TopLayout } from "./wreck2d";
import { vehEvent, type VehInfo, type VehSink } from "./vehfx";
import { MOCK_STAGES, stageEntity } from "./mock";

const probe = (m: Record<string, TopLayout>) => (k: string) => m[k] ?? null;

describe("wreckArt2d", () => {
  it("prefers the vehicle's own #wreck top frame, then the class wreck with a top frame", () => {
    expect(wreckArt2d("cab", "car", true, probe({ "vehicle:cab#wreck": "top", "vehicle:_wreck_car": "top" }))).toEqual({ source: "own", key: "vehicle:cab#wreck" });
    expect(wreckArt2d("cab", "car", true, probe({ "vehicle:_wreck_car": "top" }))).toEqual({ source: "class", key: "vehicle:_wreck_car" });
    // A boat's class wreck, then its legacy name.
    expect(wreckArt2d("skiff", "boat", true, probe({ "vehicle:_wreck_heavy": "top" }))).toEqual({ source: "class", key: "vehicle:_wreck_heavy" });
  });

  it("never swaps a vehicle with top art for a single three-quarter view: it chars its own frame", () => {
    expect(wreckArt2d("cab", "car", true, probe({ "vehicle:_wreck_car": "single", "vehicle:cab#wreck": "single" }))).toEqual({ source: "derived" });
  });

  it("uses a single view only for a vehicle with no top art, else chars the drawn stand-in", () => {
    expect(wreckArt2d("cab", "car", false, probe({ "vehicle:_wreck_car": "single" }), true)).toEqual({ source: "single", key: "vehicle:_wreck_car" });
    // Drawn in code (no art of its own): the charred drawn stand-in, which rotates with the heading, never the one picture.
    expect(wreckArt2d("cab", "car", false, probe({ "vehicle:_wreck_car": "single" }))).toEqual({ source: "drawn" });
    expect(wreckArt2d("cab", "car", false, probe({}))).toEqual({ source: "drawn" });
  });
});

describe("vehLook", () => {
  it("maps each stage to its body and effects, sharing the 3D stage rates", () => {
    const looks = MOCK_STAGES.map((s) => vehLook(stageEntity(s), 0, "high"));
    expect(looks.map((l) => l.stage)).toEqual(["intact", "dented", "smoking", "burning", "wreck"]);
    expect(looks.map((l) => l.mode)).toEqual(["paint", "paint", "paint", "charred", "wreck"]);
    expect(looks[0]!.fx.smoke).toBe(0);
    // Dented: light wisps, no flames. Smoking: dark smoke, sparks, a small flicker only. Burning: large flames and a light.
    expect(looks[1]!.fx.smoke).toBeGreaterThan(0);
    expect(looks[1]!.fx.flames).toBe(0);
    expect(looks[1]!.fx.smokeColor).toBeGreaterThan(looks[2]!.fx.smokeColor);
    expect(looks[2]!.fx.smokeColor).not.toBe(0);
    expect(looks[2]!.fx.sparks).toBeGreaterThan(0);
    expect(looks[2]!.fx.flameSize).toBeLessThan(looks[3]!.fx.flameSize / 3);
    expect(looks[3]!.fx.light).toBeGreaterThan(0);
    expect(looks[3]!.fx.lamps).toBe(false);
    expect(looks[4]!.fx.lamps).toBe(false);
    expect(looks[3]!.fx).toEqual(stageFx3("burning", 0, 0, "high", 0));
  });

  it("a wreck's smoke dies away over about 20 s to the smoulder's thin wisp; a dead vehicle without Flag.Wrecked is a husk too", () => {
    const fresh = vehLook(stageEntity("wreck"), 0, "high").fx.smoke;
    expect(fresh).toBeGreaterThan(0);
    expect(vehLook(stageEntity("wreck"), 21, "high").fx.smoke).toBe(smoulder(21).wisp);
    expect(vehLook(stageEntity("wreck"), 21, "high").fx.smoke).toBeLessThan(fresh / 2);
    expect(vehLook({ hp: 0, maxHp: 100, flags: 0, anim: "dead" }, 0, "high").stage).toBe("wreck");
    expect(vehLook({ hp: 0, maxHp: 100, flags: Flag.Wrecking, anim: "dead" }, 0, "high").stage).toBe("burning");
  });

  it("darkens the body when the char bake failed", () => {
    expect(vehLook(stageEntity("wreck"), 0, "high", false).tint).not.toBe(0xffffff);
    expect(vehLook(stageEntity("wreck"), 0, "high", true).tint).toBe(0xffffff);
  });
});

describe("blast helpers", () => {
  it("throws 6 to 10 pieces that fly out, hop once more, stop, lie and fade", () => {
    for (let r = 0; r < 1; r += 0.05) {
      const n = debrisCount(r);
      expect(n).toBeGreaterThanOrEqual(6);
      expect(n).toBeLessThanOrEqual(10);
    }
    const end = debrisAt(4, 0, 1, BLAST2D.debrisFly);
    expect(debrisAt(4, 0, 1, BLAST2D.debrisFly + 5)).toEqual(end);
    expect(end[2]).toBe(0);
    expect(debrisAt(4, 0, 1, BLAST2D.debrisFly * 0.3)[2]).toBeGreaterThan(0);
    expect(debrisAlpha(1)).toBe(1);
    expect(debrisAlpha(BLAST2D.debrisFly + BLAST2D.debrisRest + BLAST2D.debrisFade)).toBeCloseTo(0, 6);
  });

  it("plays the flipbook's holds once", () => {
    expect(flipFrame(BLAST2D.flipHold, 0)).toBe(0);
    expect(flipFrame(BLAST2D.flipHold, 45)).toBe(1);
    expect(flipFrame(BLAST2D.flipHold, 600)).toBe(-1);
  });

  it("scales a crash by speed and puts skid marks at the rear wheels", () => {
    expect(crashFx(20).sparks).toBeGreaterThan(crashFx(3).sparks);
    expect(crashFx(3).shake).toBe(0);
    const [x0, y0, x1, y1] = rearWheels(10, 10, 0, 2, 1);
    expect(x0).toBeLessThan(10);
    expect(x1).toBe(x0);
    expect(Math.abs(y0 - y1)).toBeGreaterThan(0.5);
  });
});

describe("DecalPool", () => {
  it("holds, fades and never passes its cap", () => {
    const sc = DECALS.scorch;
    const p = new DecalPool(sc.cap.low, sc.hold, sc.fade);
    for (let i = 0; i < 30; i++) p.place(i, 0, 3, 3, 0, 0);
    expect(p.slots.length).toBe(12);
    expect(p.live).toBe(12);
    p.update(59);
    expect(p.alpha(0)).toBe(1);
    p.update(11);
    expect(p.alpha(0)).toBeCloseTo(0.5, 5);
    p.update(11);
    expect(p.live).toBe(0);
  });

  it("reuses the oldest mark when full", () => {
    const p = new DecalPool(2, 60, 20);
    p.place(0, 0, 1, 1, 0, 0);
    p.update(1);
    p.place(1, 0, 1, 1, 0, 0);
    expect(p.place(2, 0, 1, 1, 0, 0)).toBe(0);
  });
});

/** A recording sink: counts each call by name. */
function sink(): VehSink & { calls: Record<string, number> } {
  const calls: Record<string, number> = {};
  const c = (n: string) => () => void (calls[n] = (calls[n] ?? 0) + 1);
  return {
    calls, lights: [],
    dust: c("dust"), sparks: c("sparks"), ring: c("ring"), glow: c("glow"), flame: c("flame"), puff: c("puff"), flash: c("flash"), handle: c("handle"),
    flipbook: () => (c("flipbook")(), false), piece: c("piece"), column: c("column"), scorch: c("scorch"), skid: c("skid"),
  };
}

const car: VehInfo = { x: 5, y: 5, dir: 1.2, len: 1.9, wid: 1, speed: 10 };
const destruct = (stage: "dented" | "smoking" | "burning" | "wreck" | "gone"): SimEvent => ({ t: "destruct", id: 7, kind: "vehicle", ref: "cab", stage, from: "intact", x: 5, y: 5, dir: 1.2, cause: "shot" });

describe("vehEvent", () => {
  it("draws the blast once whether the explosion or the destruct arrives first", () => {
    const s = sink();
    const claims = new BlastClaims();
    const info = () => car;
    expect(vehEvent(s, { t: "explosion", x: 5, y: 5, r: 2.5, element: "fire", source: 7 }, info, claims, "high")).toBeGreaterThan(0);
    expect(vehEvent(s, destruct("wreck"), info, claims, "high")).toBe(0);
    expect(s.calls.flash).toBe(1);
    expect(s.calls.scorch).toBe(1);
    expect(s.calls.column).toBe(1);
    expect(s.calls.piece).toBeGreaterThanOrEqual(6);
    expect(s.calls.piece).toBeLessThanOrEqual(10);
    // The procedural fireball when the flipbook is absent.
    expect(s.calls.puff).toBeGreaterThan(5);
    const s2 = sink();
    const c2 = new BlastClaims();
    expect(vehEvent(s2, destruct("wreck"), info, c2, "high")).toBeGreaterThan(0);
    expect(vehEvent(s2, { t: "explosion", x: 5, y: 5, r: 2.5, element: "fire", source: 7 }, info, c2, "high")).toBe(-1);
    expect(s2.calls.flash).toBe(1);
  });

  it("leaves a plain explosion to the generic burst", () => {
    expect(vehEvent(sink(), { t: "explosion", x: 5, y: 5, r: 2, element: "fire" }, () => null, new BlastClaims(), "high")).toBe(0);
  });

  it("puffs at dented and smoking, catches fire at burning, kicks dust when the husk goes", () => {
    for (const st of ["dented", "smoking", "burning", "gone"] as const) expect(vehEvent(sink(), destruct(st), () => car, new BlastClaims(), "high")).toBeGreaterThan(0);
  });

  it("crash: sparks and dust; skid: two marks and tyre smoke", () => {
    const s = sink();
    vehEvent(s, { t: "crash", id: 7, x: 5, y: 5, speed: 18, nx: -1, ny: 0 }, () => car, new BlastClaims(), "high");
    expect(s.calls.sparks).toBe(1);
    expect(s.calls.dust).toBe(1);
    expect(s.calls.handle).toBe(1);
    vehEvent(s, { t: "vehicle", id: 7, ref: "cab", state: "skid", x: 5, y: 5 }, () => car, new BlastClaims(), "high");
    expect(s.calls.skid).toBe(1);
    expect(s.calls.puff).toBe(2);
  });
});
