import { describe, expect, it } from "vitest";
import { Flag, VEHICLE, type OpenView } from "@gen/spec";
import { entity, testState } from "./testkit";
import { PAN_MAX } from "./sfx/mapping";
import { crackleSamples, nearestFire, nearestFuse } from "./fire";
import { engineSputters, smokingStage } from "./open/loops";

const car = (over: Parameters<typeof entity>[0]) => entity({ id: 5, kind: "vehicle", ref: "car", hp: 40, maxHp: 40, ...over });

describe("fire crackle", () => {
  it("follows the nearest burning thing, panned and faded, and louder with several fires", () => {
    const one = nearestFire(testState({ entities: [entity({}), entity({ id: 2, kind: "enemy", x: 4, flags: Flag.Burning })] }))!;
    expect(one.pan).toBeLessThan(0);
    expect(Math.abs(one.pan)).toBeLessThanOrEqual(PAN_MAX);
    expect(one.vol).toBeGreaterThan(0.5);
    expect(one.many).toBe(0);
    const many = nearestFire(testState({ entities: [2, 3, 4, 5].map((id) => entity({ id, kind: "enemy", x: 8 + id, flags: Flag.Burning })) }))!;
    expect(many.many).toBe(1);
    expect(nearestFire(testState())).toBeNull();
    expect(nearestFire(testState({ entities: [entity({ id: 2, kind: "enemy", x: 200, flags: Flag.Burning })] }))).toBeNull();
  });

  it("leaves a vehicle on its fuse to the fuse loop", () => {
    const st = testState({ entities: [car({ flags: Flag.Burning | Flag.Wrecking })] });
    expect(nearestFire(st)).toBeNull();
    expect(nearestFuse(st)).not.toBeNull();
  });

  it("makes a seeded, bounded crackle with real pops", () => {
    const a = crackleSamples(8000, 3);
    expect(a.length).toBe(16000);
    expect(Array.from(a)).toEqual(Array.from(crackleSamples(8000, 3)));
    let peak = 0;
    for (const v of a) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeGreaterThan(0.3);
    expect(peak).toBeLessThanOrEqual(1);
  });
});

describe("the burning-vehicle fuse", () => {
  it("rises with the blast telegraph toward the explosion", () => {
    const tell = (t: number) => [{ shape: "circle" as const, x: 12, y: 5, r: VEHICLE.explodeRadius, w: 0, dir: 0, t }];
    const at = (t: number) => nearestFuse(testState({ entities: [entity({}), car({ x: 14, hp: 0, flags: Flag.Wrecking, telegraphs: tell(t) })] }))!;
    expect(at(0.1).fuse).toBeCloseTo(0.1);
    expect(at(0.9).fuse).toBeCloseTo(0.9);
    expect(at(0.5).pan).toBeGreaterThan(0);
    expect(nearestFuse(testState({ entities: [car({ flags: Flag.Wrecking })] }))!.fuse).toBe(0.5);
    // The husk after the blast is silent.
    expect(nearestFuse(testState({ entities: [car({ hp: 0, flags: Flag.Wrecked, anim: "dead" })] }))).toBeNull();
  });
});

describe("engine sputter", () => {
  const open = (hp: number): OpenView => ({
    region: "", clock: { hour: 12, day: 1, phase: "day", sun: 0 }, wanted: null, arsenal: null,
    vehicle: { entity: 5, ref: "car", name: "Car", kind: "car", hp, maxHp: 40, speed: 5, maxSpeed: 10, owned: false, weapon: "" },
    build: null, recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null,
    money: 0, rep: {},
  });

  it("misses only at the smoking stage of the vehicle the player drives", () => {
    const st = (hp: number) => testState({ open: open(hp), entities: [entity({}), car({ hp })] });
    expect(engineSputters(st(40))).toBe(false);
    expect(engineSputters(st(20))).toBe(false);
    expect(engineSputters(st(10))).toBe(true);
    expect(engineSputters(testState())).toBe(false);
    expect(smokingStage({ hp: 0, maxHp: 40, flags: Flag.Wrecking })).toBe(false);
  });
});
