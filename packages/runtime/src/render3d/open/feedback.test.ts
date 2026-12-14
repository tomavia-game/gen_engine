/** The open world's small feedback effects (feedback.ts) and their effect handlers in fx.ts. */
import { describe, expect, it } from "vitest";
import { Flag, type SimEvent } from "@gen/spec";
import { PALETTES } from "@gen/design";
import { biomeLook } from "../../assets/biomes";
import { Fx3 } from "../fx";
import type { Particles } from "../particles";
import { RELOAD, SKID, TREE_FALL_S, TREE_LAND_AT, crashLook, ownMarkColor, ownMarked, rearWheels, reloadDip, skidMarks, statusEdge, treeFall } from "./feedback";
import { ScorchPool } from "./decals";

describe("skid marks", () => {
  it("leaves one streak per rear tyre behind the vehicle, along its heading", () => {
    const m = skidMarks(10, 10, 0, 2.6, 1.4, "car", 14);
    expect(m).toHaveLength(2);
    for (const s of m) {
      expect(s.x).toBeLessThan(10 - 1);
      expect(s.dir).toBe(0);
      expect(s.len).toBeCloseTo(SKID.len);
    }
    expect(Math.abs(m[0]!.y - m[1]!.y)).toBeGreaterThan(0.5);
    // Heading south (pi/2): the marks lie north of the car.
    for (const s of skidMarks(10, 10, Math.PI / 2, 2.6, 1.4, "car", 14)) expect(s.y).toBeLessThan(9);
  });

  it("a bike leaves one, a slow skid shorter streaks, boats and mounts none", () => {
    expect(skidMarks(0, 0, 0, 1.6, 0.6, "bike", 14)).toHaveLength(1);
    expect(skidMarks(0, 0, 0, 2.6, 1.4, "car", 4)[0]!.len).toBeLessThan(SKID.len * 0.5);
    expect(skidMarks(0, 0, 0, 3, 1.4, "boat", 14)).toHaveLength(0);
    expect(skidMarks(0, 0, 0, 2, 1, "mount", 14)).toHaveLength(0);
    expect(rearWheels(10, 10, 0, 2.6, 1.4, "car").every((w) => w.x < 10)).toBe(true);
  });

  it("the decal pool keeps a streak's heading and length, and fades skids out after a few seconds", () => {
    const p = new ScorchPool(SKID.cap.low, { hold: SKID.holdS, ageFade: SKID.fadeS });
    const s = p.streak(5, 5, 0.13, 1.2, 9, SKID.alpha);
    expect(s.rot).toBe(1.2);
    expect(s.sx).toBe(9);
    for (let i = 0; i < 40; i++) p.streak(i, 0, 0.13, 0, 9, SKID.alpha);
    expect(p.items.length).toBeLessThanOrEqual(SKID.cap.low + 4);
    for (let t = 0; t < SKID.holdS + SKID.fadeS + 3; t += 0.5) p.update(0.5);
    expect(p.items).toHaveLength(0);
  });
});

describe("crash", () => {
  it("grows with speed and aims along the contact normal", () => {
    const soft = crashLook(0, 0, 4, false), hard = crashLook(0, 0, 20, false, 3, 4);
    expect(hard.sparks).toBeGreaterThan(soft.sparks);
    expect(hard.dust).toBeGreaterThan(soft.dust);
    expect(soft.aim).toBeNull();
    expect(hard.aim!.x).toBeCloseTo(0.6);
    expect(hard.at.y).toBeCloseTo(0.4);
  });

  it("kicks the camera only for the player's own vehicle", () => {
    expect(crashLook(0, 0, 15, false).trauma).toBe(0);
    expect(crashLook(0, 0, 15, true).trauma).toBeGreaterThan(0);
  });
});

describe("own vehicle mark", () => {
  it("marks the player's parked vehicle, not the one driven or a hulk", () => {
    expect(ownMarked(Flag.Owned, false)).toBe(true);
    expect(ownMarked(Flag.Owned, true)).toBe(false);
    expect(ownMarked(0, false)).toBe(false);
    expect(ownMarked(Flag.Owned | Flag.Wrecked, false)).toBe(false);
  });

  it("never draws in a red that reads as hostile", () => {
    expect(ownMarkColor(0xa8321f)).toBe(0x7dd3fc);
    expect(ownMarkColor(0xe8c23a)).toBe(0xe8c23a);
    expect(ownMarkColor(0x101010)).toBe(0x7dd3fc);
  });
});

describe("felled tree", () => {
  it("tips over, lands, sinks and is gone", () => {
    expect(treeFall(0).lean).toBe(0);
    expect(treeFall(TREE_LAND_AT * 0.5).lean).toBeGreaterThan(0);
    expect(treeFall(TREE_LAND_AT).lean).toBeGreaterThan(treeFall(TREE_LAND_AT * 0.5).lean);
    expect(treeFall(TREE_LAND_AT * 0.5).sink).toBe(0);
    expect(treeFall((TREE_LAND_AT + TREE_FALL_S) / 2).sink).toBeGreaterThan(0);
    expect(treeFall(TREE_FALL_S).done).toBe(true);
  });
});

describe("first-person status tint", () => {
  it("one colour per status, none when well", () => {
    expect(statusEdge(0, false, 1)).toBeNull();
    const c = [statusEdge(Flag.Burning, false, 1), statusEdge(Flag.Chilled, false, 1), statusEdge(Flag.Poisoned, false, 1), statusEdge(0, true, 1)];
    expect(c.every((x) => x && x.a > 0.1 && x.a < 0.85)).toBe(true);
    expect(new Set(c.map((x) => x!.color)).size).toBe(4);
    // Burning wins over the rest; the shock buzzes sideways.
    expect(statusEdge(Flag.Burning | Flag.Chilled, true, 1)!.color).toBe(c[0]!.color);
    expect([0.1, 0.2, 0.3].some((t) => statusEdge(0, true, t)!.jitter !== 0)).toBe(true);
  });
});

describe("hands reload", () => {
  it("dips, holds while reloading, returns once done, and never sticks", () => {
    expect(reloadDip(0, null)).toBe(0);
    expect(reloadDip(RELOAD.downS, null)).toBeCloseTo(1);
    expect(reloadDip(1, null)).toBeCloseTo(1);
    expect(reloadDip(1, RELOAD.upS)).toBe(0);
    expect(reloadDip(RELOAD.maxS + RELOAD.upS + 0.1, null)).toBe(0);
  });
});

describe("Fx3 open-world events", () => {
  const make = () => {
    let emitted = 0;
    const ps = { make: () => ({}), emit: () => emitted++ } as unknown as Particles;
    const fx = new Fx3(ps, PALETTES[0]!, biomeLook("forest"), "low");
    return { fx, count: () => emitted };
  };

  it("a skid puffs tyre smoke at the rear wheels and lays marks through the skid sink", () => {
    const { fx, count } = make();
    const marks: number[] = [];
    fx.vehicleShape = () => ({ x: 10, y: 10, dir: 0, kind: "car", len: 2.6, wid: 1.4, speed: 12 });
    fx.onSkid = (m) => marks.push(m.x);
    fx.handle({ t: "vehicle", id: 3, ref: "car", state: "skid", x: 10, y: 10 });
    expect(count()).toBeGreaterThan(1);
    expect(marks).toHaveLength(2);
    expect(marks.every((x) => x < 10)).toBe(true);
  });

  it("only the player's own crash shakes the camera", () => {
    const ev: SimEvent = { t: "crash", id: 3, x: 1, y: 1, speed: 16, nx: 1, ny: 0 };
    const a = make();
    a.fx.handle(ev);
    expect(a.fx.trauma).toBe(0);
    expect(a.count()).toBeGreaterThan(4);
    const b = make();
    b.fx.ownVehicle = () => 3;
    b.fx.handle(ev);
    expect(b.fx.trauma).toBeGreaterThan(0);
  });

  it("race gates, secrets and doors burst and light up where they are", () => {
    for (const ev of [
      { t: "race", quest: "q", i: 2, of: 6, x: 4, y: 4 },
      { t: "secret", kind: "stash", found: 1, total: 6, x: 4, y: 4 },
      { t: "building", state: "enter", x: 4, y: 4 },
      { t: "building", state: "leave", x: 4, y: 4 },
    ] as SimEvent[]) {
      const { fx, count } = make();
      fx.handle(ev);
      expect(count()).toBeGreaterThan(0);
      expect(fx.lights).toHaveLength(1);
      expect(fx.lights[0]!.x).toBe(4);
    }
  });
});
