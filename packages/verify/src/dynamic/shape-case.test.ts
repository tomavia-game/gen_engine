import { describe, expect, it } from "vitest";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { command, idle, placeOf, play, put, startSim, told, worldOf } from "./shape-kit";

const SEEDS = [1, 2, 3, 4, 5, 6];

describe("a case is solved by asking and looking", () => {
  for (const view of ["case_top", "case_side"] as const) {
    it(`${view}: a careful player names the right person and a hasty one the wrong person`, () => {
      const spec = shapeFixtures[view]();
      for (const seed of SEEDS) {
        const careful = play(spec, seed);
        expect(careful.run.result.outcome, told(careful)).toBe("won");
        expect(careful.state.tally!.right).toBe(1);
        expect(["every_clue", "right_name"]).toContain(careful.state.ending!.id);
        expect(careful.state.ending!.why[0]).toBe("You named Runa Falk, who did it.");
        const wrong = play(spec, seed, { accuse: "tove" });
        expect(wrong.run.result.outcome, told(wrong)).toBe("won");
        expect(wrong.state.ending).toMatchObject({ id: "wrong_name", tone: "dark", why: ["You named Tove Lind, who did not do it.", "You found 3 of 5 clues."] });
        expect(wrong.run.result.seconds).toBeLessThan(careful.run.result.seconds + 60);
      }
    });
  }

  it("nobody can be named before enough clues are found, or away from the person who listens", () => {
    const spec = shapeFixtures.case_top();
    const sim = startSim(spec);
    const at = placeOf(worldOf(spec, 1), "brandt");
    put(sim, at.area, at.x, at.y + 1);
    command(sim, { type: "accuse", npc: "runa" });
    expect(sim.state.shape).toMatchObject({ kind: "case", named: "", ready: false, here: true });
    sim.inject({ flags: { case_ready: true }, pos: { x: at.x + 9, y: at.y + 4 } });
    command(sim, { type: "accuse", npc: "runa" });
    expect(sim.state.flags.case_named).toBeFalsy();
    put(sim, at.area, at.x, at.y + 1);
    const events = command(sim, { type: "accuse", npc: "piet" });
    expect(events).toContainEqual({ t: "shape", what: "accused", id: "piet", text: "You told Constable Brandt that Piet Maas did it." });
    expect(sim.state.ending?.id).toBe("wrong_name");
  });

  it("a clue that follows from another is not given early, and a save keeps what was found", () => {
    const spec = shapeFixtures.case_top();
    const sim = startSim(spec);
    const slip = placeOf(worldOf(spec, 1), "slipway");
    put(sim, slip.area, slip.x, slip.y);
    idle(sim, 1);
    expect(sim.state.flags.case_clue_stamped_knife).toBeFalsy();
    sim.inject({ flags: { case_clue_clean_cut: true } });
    const events = idle(sim, 1);
    expect(events.some((e) => e.t === "shape" && e.what === "clue" && e.id === "stamped_knife")).toBe(true);
    expect(sim.state.dialogue).toMatchObject({ name: "Stamped knife" });
    const again = startSim(spec);
    again.load(sim.save());
    expect(again.state.shape).toEqual(sim.state.shape);
  });

  it("the guide always says who to ask or what to look at, and how many clues are still needed", () => {
    const spec = shapeFixtures.case_top();
    const sim = startSim(spec);
    expect(sim.state.guide!.instruction).toMatch(/^(Talk to|Look at) .* You have 0 of the 3 clues you need\.$/);
    expect(sim.state.guide!.target).not.toBeNull();
    sim.inject({ flags: { case_ready: true, case_clue_clean_cut: true, case_clue_card_table: true, case_clue_late_lamps: true } });
    idle(sim, 1);
    expect(sim.state.guide!.instruction).toMatch(/^Talk to Constable Brandt .* and say who did it\.$/);
  });
});
