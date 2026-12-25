import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, clockOf, clockSpan, momentAt, type SimState } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { checkWorld } from "@gen/worldgen";
import { command, idle, placeOf, play, put, startSim, told, worldOf } from "./shape-kit";

const SEEDS = [1, 2, 3, 4, 5, 6];

const clockView = (s: SimState) => {
  const v = s.shape;
  if (v?.kind !== "clock") throw new Error("no clock");
  return v;
};

describe("things happen at set times and the player cannot stop them all", () => {
  for (const view of ["clock_top", "clock_side"] as const) {
    it(`${view}: who gets the pump decides the ending`, () => {
      const spec = shapeFixtures[view]();
      for (const seed of SEEDS) {
        expect(checkWorld(spec, worldOf(spec, seed)).issues).toEqual([]);
        for (const [save, ending] of [[["school", "bridge"], "children"], [["infirmary", "bridge"], "patients"], [[], "nobody"]] as const) {
          const p = play(spec, seed, { save });
          expect(p.run.result.outcome, `seed ${seed} ${save}: ${told(p)}`).toBe("won");
          expect(p.state.ending!.id, `seed ${seed} ${save}`).toBe(ending);
          expect(p.state.tally!.saved ?? 0).toBe(save.length);
          expect(p.state.tally!.lost).toBe(3 - save.length);
        }
        const free = play(spec, seed);
        expect(free.state.tally!.lost, "nobody can save both the school and the infirmary").toBeGreaterThanOrEqual(1);
      }
    });
  }

  const spec = shapeFixtures.clock_top();
  const clock = clockOf(spec)!;

  it("a moment happens without the player, and doing it afterwards does not count", () => {
    const sim = startSim(spec);
    const events = idle(sim, momentAt(clock, 5) + 0.1);
    expect(events.filter((e) => e.t === "shape" && e.what === "moment").map((e) => (e as { id: string }).id)).toEqual(["infirmary", "school"]);
    expect(events).toContainEqual({ t: "toast", text: "30 seconds left until the School Flood." });
    sim.inject({ flags: { school_dry: true } });
    idle(sim, 1);
    expect(clockView(sim.state).moments.find((m) => m.id === "school")!.state).toBe("happened");
    expect(sim.state.flags.clock_saved_school).toBeFalsy();
  });

  it("the clock stands still while somebody is talking, and a save keeps the time", () => {
    const sim = startSim(spec);
    const anna = placeOf(worldOf(spec, 1), "anna");
    idle(sim, 5);
    put(sim, anna.area, anna.x, anna.y + 1);
    idle(sim, 0.2);
    idle(sim, 0.1, { ...NO_INPUT, buttons: Button.Interact });
    expect(sim.state.dialogue).toMatchObject({ name: "Anna Brink" });
    const t = clockView(sim.state).t;
    idle(sim, 10);
    expect(clockView(sim.state).t).toBe(t);
    const again = startSim(spec);
    again.load(sim.save());
    expect(again.state.shape).toEqual(sim.state.shape);
  });

  it("the guide names what to do and what it must be done before", () => {
    const sim = startSim(spec);
    expect(sim.state.guide!.instruction).toMatch(/ Do it before the (Infirmary|School) Flood\./);
    expect(sim.state.guide!.target).not.toBeNull();
  });
});

describe("the same day comes back until it is done right", () => {
  for (const view of ["loop_top", "loop_side"] as const) {
    it(`${view}: the day is won by what was learned the day before`, () => {
      const spec = shapeFixtures[view]();
      for (const seed of SEEDS) {
        expect(checkWorld(spec, worldOf(spec, seed)).issues).toEqual([]);
        const quick = play(spec, seed);
        expect(quick.run.result.outcome, `seed ${seed}: ${told(quick)}`).toBe("won");
        expect(quick.state.vars.clock_day).toBe(2);
        expect(quick.state.ending).toMatchObject({ id: "quick", why: expect.arrayContaining(["It took you 2 days."]) });
        const slow = play(spec, seed, { idleDays: 1 });
        expect(slow.run.result.outcome, `seed ${seed}: ${told(slow)}`).toBe("won");
        expect(slow.state.ending!.id).toBe("slow");
      }
    });
  }

  it("a new day puts everything back except what was learned", () => {
    const spec = shapeFixtures.loop_top();
    const sim = startSim(spec);
    const start = { area: sim.state.areaId, player: sim.state.entities.find((e) => e.kind === "player")! };
    const at = { x: start.player.x, y: start.player.y };
    const lotte = placeOf(worldOf(spec, 1), "lotte");
    put(sim, lotte.area, lotte.x, lotte.y + 2);
    sim.inject({ flags: { knows_word: true, cart_held: true } });
    idle(sim, 1);
    expect(clockView(sim.state).moments.find((m) => m.id === "cart")!.state).toBe("saved");
    const events = command(sim, { type: "begin_round" });
    expect(events).toContainEqual({ t: "shape", what: "round", id: "2", text: "Day 2 begins. You remember what you learned." });
    idle(sim, 2);
    expect(sim.state.areaId).toBe(start.area);
    const p = sim.state.entities.find((e) => e.kind === "player")!;
    expect(Math.hypot(p.x - at.x, p.y - at.y)).toBeLessThan(1);
    expect(sim.state.flags.knows_word).toBe(true);
    expect(sim.state.flags.cart_held).toBeFalsy();
    expect(clockView(sim.state)).toMatchObject({ round: 2, moments: [{ state: "ahead" }, { state: "ahead" }] });
    expect(clockView(sim.state).t).toBeLessThan(3);
    idle(sim, clockSpan(clockOf(spec)!));
    expect(clockView(sim.state).round).toBe(3);
  });
});
