import { describe, expect, it } from "vitest";
import { Flag, VEHICLE_KINDS, type OpenView } from "@gen/spec";
import { entity, testState } from "../testkit";
import { PAN_MAX } from "../sfx/mapping";
import { engineTone, nearestSiren, nightLevel } from "./loops";

const open = (hour: number): OpenView => ({
  region: "", clock: { hour, day: 1, phase: hour >= 20 || hour < 5 ? "night" : "day", sun: 0 }, wanted: null, vehicle: null, arsenal: null,
  build: null, recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null,
  money: 0, rep: {},
});

describe("engine loop", () => {
  it("gives every vehicle kind a finite, audible engine voice", () => {
    for (const kind of Object.keys(VEHICLE_KINDS)) {
      for (const s of [0, 0.3, 0.7, 1]) {
        const t = engineTone(kind, s);
        expect(t.freq, kind).toBeGreaterThan(20);
        expect(t.freq).toBeLessThan(2000);
        expect(t.gain).toBeGreaterThan(0);
        expect(t.gain).toBeLessThanOrEqual(1);
        expect(t.lp).toBeGreaterThan(t.freq);
      }
    }
  });

  it("revs up through the gears and drops at each change", () => {
    const f = (s: number) => engineTone("car", s).freq;
    expect(f(0.2)).toBeGreaterThan(f(0.05));
    // Just before and after the first change (four gears: at 0.25).
    expect(f(0.26)).toBeLessThan(f(0.24));
    expect(f(1)).toBeGreaterThan(f(0));
    expect(engineTone("heavy", 0.5).freq).toBeLessThan(engineTone("bike", 0.5).freq);
    expect(engineTone("nonsense", Number.NaN).freq).toBe(engineTone("car", 0).freq);
  });
});

describe("siren and night", () => {
  it("follows the nearest siren, panned and faded by distance", () => {
    const st = testState({
      entities: [entity({}), entity({ id: 5, kind: "vehicle", x: 30, y: 5, flags: Flag.Siren }), entity({ id: 6, kind: "vehicle", x: 4, y: 5, flags: Flag.Siren })],
    });
    const s = nearestSiren(st)!;
    expect(s.pan).toBeLessThan(0);
    expect(Math.abs(s.pan)).toBeLessThanOrEqual(PAN_MAX);
    expect(s.vol).toBeGreaterThan(0.5);
    expect(nearestSiren(testState())).toBeNull();
    const far = testState({ entities: [entity({ id: 5, kind: "vehicle", x: 200, y: 5, flags: Flag.Siren })] });
    expect(nearestSiren(far)).toBeNull();
  });

  it("brings crickets in through dusk, keeps them all night and fades them at dawn, never indoors", () => {
    const at = (h: number, lighting = "night") => nightLevel(testState({ open: open(h), lighting }));
    expect(at(12)).toBe(0);
    expect(at(20)).toBeCloseTo(0.5);
    expect(at(23)).toBe(1);
    expect(at(2)).toBe(1);
    expect(at(5)).toBeCloseTo(0.5);
    expect(at(23, "interior")).toBe(0);
    expect(nightLevel(testState())).toBe(0);
  });
});
