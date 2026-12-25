import { describe, expect, it } from "vitest";
import { FEEL_WEAPONS, parseSpec, type FeelView } from "@gen/spec";
import { OPEN_FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { feelCue, handlingFor } from "./feel";

const city = OPEN_FIXTURES.open_saltmarrow!;
const view = (v: Partial<FeelView> = {}): FeelView => ({ stance: "stand", sprint: false, aim: 0, bloom: 3.5, kick: 0, rise: 0, draw: 1, z: 0, land: 0, ...v });

describe("what the HUD reads of a handling model", () => {
  it("gives the spread, the sights and the weapon change of a game with the field", () => {
    const spec = parseSpec({ ...city, feel: { model: "tactical" } });
    const cue = feelCue(spec, { feel: view({ bloom: 6.2, aim: 0.5, draw: 0.4, stance: "crouch" }) })!;
    expect(cue).toEqual({ stance: "crouch", sprint: false, spread: 6.2, rest: FEEL_WEAPONS.tactical.hip, aim: 0.5, sights: true, swap: 0.4, ready: false });
    expect(feelCue(spec, { feel: view() })!.ready).toBe(true);
    expect(feelCue(parseSpec({ ...city, feel: { model: "arcade" } }), { feel: view() })!.sights).toBe(false);
  });

  it("gives nothing for a game without the field or a state without the view", () => {
    expect(feelCue(city, { feel: view() })).toBeNull();
    expect(feelCue(parseSpec({ ...city, feel: { model: "heavy" } }), {})).toBeNull();
    const regional = Object.values(REGIONAL_FIXTURES)[0]!;
    expect(handlingFor(parseSpec({ ...regional, feel: { model: "heavy" } }))).toBeNull();
  });
});
