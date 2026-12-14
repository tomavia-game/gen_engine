import { describe, expect, it } from "vitest";
import type { SimEvent } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { entity, testState } from "../testkit";
import { BLAST_DUCK, DESTRUCT_STAGE_SOUNDS, EventMapper } from "./mapping";
import { DEBRIS_AT } from "./destructSounds";
import { CRASH_GLASS_AT } from "./openSounds";
import { soundDef, soundLength } from "./sounds";

const city = OPEN_FIXTURES.open_saltmarrow!;
const state = testState({ entities: [entity({})] });
const map = (events: SimEvent[]) => new EventMapper(city).map(events, state, 0);
type Destruct = Extract<SimEvent, { t: "destruct" }>;
const d = (stage: Destruct["stage"], over: Partial<Destruct> = {}): Destruct =>
  ({ t: "destruct", id: 7, kind: "vehicle", ref: "courier_van", stage, from: "intact", x: 12, y: 5, dir: 0, cause: "crash", ...over });
const boom: SimEvent = { t: "explosion", x: 12, y: 5, r: 2.5, element: "fire", source: 7 };

describe("destruction sounds (stream C's destruct stages)", () => {
  it("gives each stage its sound: crunch, cough, whoosh, blast, and none for intact and gone", () => {
    expect(DESTRUCT_STAGE_SOUNDS).toEqual({ intact: null, dented: "metal_crunch", smoking: "engine_cough", burning: "veh_wreck", wreck: "veh_blast", gone: null });
    const s = (e: Destruct) => map([e]).map((c) => c.sound);
    expect(s(d("intact", { cause: "repair" }))).toEqual([]);
    expect(s(d("dented", { cause: "shot" }))).toEqual(["metal_crunch"]);
    expect(s(d("smoking"))).toEqual(["engine_cough"]);
    expect(s(d("burning"))).toEqual(["veh_wreck"]);
    expect(s(d("wreck", { cause: "blast" }))).toEqual(["veh_blast"]);
    expect(s(d("gone"))).toEqual([]);
  });

  it("plays one fire and one blast for the tick a vehicle goes up, in the sim's order", () => {
    const tick: SimEvent[] = [
      { t: "vehicle", id: 7, ref: "courier_van", state: "wreck", x: 12, y: 5 },
      d("burning", { cause: "fire" }),
    ];
    expect(map(tick).map((c) => c.sound)).toEqual(["veh_wreck"]);
    const blast = map([boom, d("wreck", { from: "burning", cause: "blast" })]);
    expect(blast.map((c) => c.sound)).toEqual(["veh_blast"]);
    expect(blast[0]!.duck).toEqual(BLAST_DUCK);
    expect(blast[0]!.priority).toBe(10 - 1);
  });

  it("keeps the generic explosion for blasts that are not a vehicle's", () => {
    expect(map([{ t: "explosion", x: 12, y: 5, r: 2, element: "fire" }]).map((c) => c.sound)).toEqual(["explosion"]);
    // A source that is not a vehicle going up this tick (a grenade thrower, say).
    expect(map([{ ...boom, source: 99 }, d("wreck", { cause: "blast" })]).map((c) => c.sound)).toEqual(["explosion", "veh_blast"]);
    expect(map([{ t: "explosion", x: 12, y: 5, r: 2, element: "fire" }])[0]!.duck).toBeUndefined();
  });

  it("does not crunch twice when a crash dents the body", () => {
    expect(map([{ t: "crash", id: 7, x: 12, y: 5, speed: 14 }, d("dented")]).map((c) => c.sound)).toEqual(["crash"]);
  });

  it("sizes the blast by the vehicle: a van booms bigger than a scooter", () => {
    const van = map([d("wreck", { ref: "courier_van" })])[0]!.params.strength!;
    const bike = map([d("wreck", { ref: "scooter" })])[0]!.params.strength!;
    expect(van).toBeGreaterThan(bike);
  });

  it("layers the blast: a crack, a 40 to 120 Hz thump, metal debris from about 300 ms, a tail", () => {
    const def = soundDef("veh_blast", { strength: 0.7 });
    const at = (l: { at?: number }) => l.at ?? 0;
    const crack = def.layers.find((l) => l.k === "noise" && l.filter === "highpass" && at(l) === 0);
    expect(crack && crack.env.d).toBeLessThanOrEqual(0.04);
    const thump = def.layers.find((l) => l.k === "tone" && l.f <= 120 && (l.f2 ?? l.f) >= 40 && at(l) === 0);
    expect(thump).toBeTruthy();
    const debris = def.layers.filter((l) => at(l) >= DEBRIS_AT);
    expect(debris.length).toBeGreaterThanOrEqual(5);
    expect(debris.some((l) => l.k === "fm")).toBe(true);
    expect(Math.min(...debris.map(at))).toBeCloseTo(0.3, 2);
    expect(soundLength(def)).toBeGreaterThan(1);
  });

  it("adds glass and a metal scrape to a crash at high speed, not to a nudge", () => {
    const layers = (speed: number) => soundDef("crash", { strength: Math.min(1, speed / 20) }).layers.length;
    expect(layers(20)).toBeGreaterThan(layers(4));
    // The glass starts where the crash's loudness reaches CRASH_GLASS_AT (s = 0.5 + 0.5 * strength).
    const edge = (CRASH_GLASS_AT - 0.5) / 0.5;
    expect(soundDef("crash", { strength: edge }).layers.length).toBe(layers(20));
    expect(soundDef("crash", { strength: edge - 0.05 }).layers.length).toBe(layers(4));
  });

  it("gives a generic explosion a crack before the boom", () => {
    const first = soundDef("explosion", {}).layers[0]!;
    expect(first.k === "noise" && first.filter === "highpass" && first.env.d <= 0.04).toBe(true);
  });
});
