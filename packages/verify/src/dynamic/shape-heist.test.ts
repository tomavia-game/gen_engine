import { describe, expect, it } from "vitest";
import { heistOf, heistOpenFlag } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { checkWorld } from "@gen/worldgen";
import { command, idle, placeOf, play, put, startSim, told, worldOf } from "./shape-kit";

const VIEWS = ["heist_top", "heist_side"] as const;
const SEEDS = { heist_top: [1, 2, 3, 4, 5, 6, 7, 8], heist_side: [1, 2, 3, 4] };

describe("a heist is looked over, chosen, done and escaped", () => {
  for (const view of VIEWS) {
    const spec = shapeFixtures[view]();
    const heist = heistOf(spec)!;

    it(`${view}: every way in is a different place to start from, and the world holds together`, () => {
      for (const seed of SEEDS[view]) {
        const w = worldOf(spec, seed);
        expect(checkWorld(spec, w).issues, `seed ${seed}`).toEqual([]);
        const at = heist.approaches.map((a) => w.areas.counting_house!.anchors[`way:${a.id}`]!);
        for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) expect(Math.hypot(at[i]!.x - at[j]!.x, at[i]!.y - at[j]!.y), `seed ${seed}: ${heist.approaches[i]!.id} and ${heist.approaches[j]!.id}`).toBeGreaterThan(4);
      }
    });

    it(`${view}: a planned job ends quietly and a rushed one does not, by every way in`, () => {
      for (const seed of SEEDS[view]) {
        const rushed = play(spec, seed, { hasty: true, way: "front_door" });
        expect(rushed.run.result.outcome, `seed ${seed}: ${told(rushed)}`).toBe("won");
        expect(rushed.state.ending!.id, `seed ${seed}`).toBe("loud");
        for (const way of ["coal_hatch", "guard_gate"]) {
          const planned = play(spec, seed, { way });
          expect(planned.run.result.outcome, `seed ${seed} ${way}: ${told(planned)}`).toBe("won");
          expect(planned.state.ending!.id, `seed ${seed} ${way}`).toBe("ghost");
          expect(planned.state.ending!.why).toContain(`You went in this way: ${way === "coal_hatch" ? "Coal Hatch" : "Guard Gate"}.`);
          expect(planned.state.tally!.alarms!).toBeLessThanOrEqual(rushed.state.tally!.alarms!);
        }
      }
    });
  }

  const spec = shapeFixtures.heist_top();

  it("a way in needs its item, and only one can be chosen", () => {
    const sim = startSim(spec);
    command(sim, { type: "approach", id: "guard_gate" });
    expect(sim.state.flags.heist_way).toBeFalsy();
    expect(sim.state.shape).toMatchObject({ kind: "heist", step: "scout", approaches: [{ can: true }, { can: true }, { can: false, needs: "White Coat" }] });
    sim.inject({ items: { guard_coat: 1 } });
    const events = command(sim, { type: "approach", id: "guard_gate" });
    expect(events).toContainEqual({ t: "shape", what: "approach", id: "guard_gate", text: "Guard Gate: this is the way in now. Every other way is shut." });
    command(sim, { type: "approach", id: "front_door" });
    expect(sim.state.flags).toMatchObject({ heist_way_guard_gate: true });
    expect(sim.state.flags[heistOpenFlag("front_door")]).toBeFalsy();
  });

  it("walking up to a way in asks before it commits the player", () => {
    const sim = startSim(spec);
    const w = worldOf(spec, 1);
    const at = w.areas.salt_street!.exits.find((e) => e.id === "way_coal_hatch")!.rect;
    const mouth = w.areas.salt_street!.anchors["way:coal_hatch"]!;
    const cx = at.x + at.w / 2, cy = at.y + at.h / 2;
    put(sim, "salt_street", cx + (mouth.x - cx) * 0.35, cy + (mouth.y - cy) * 0.35);
    idle(sim, 0.2);
    expect(sim.state.dialogue).toMatchObject({ id: "approach", name: "Coal Hatch", choices: [{ text: "Go in this way.", enabled: true }, { text: "Not yet." }] });
    expect(sim.state.dialogue!.text).toContain("There are 3 things about this job you do not know yet.");
    command(sim, { type: "dialogue_choice", index: 1 });
    idle(sim, 0.5);
    expect(sim.state.mode).toBe("playing");
    expect(sim.state.flags.heist_way).toBeFalsy();
  });

  it("taking the target shuts the way in and opens another", () => {
    const sim = startSim(spec);
    command(sim, { type: "approach", id: "coal_hatch" });
    const box = placeOf(worldOf(spec, 1), "strongbox");
    put(sim, box.area, box.x, box.y + 1);
    idle(sim, 0.2);
    const before = sim.state.entities.filter((e) => e.kind === "enemy").length;
    sim.inject({ items: { ledger: 1 } });
    const events = idle(sim, 0.2);
    const trouble = events.find((e) => e.t === "shape" && e.what === "trouble");
    expect(trouble).toMatchObject({ text: expect.stringMatching(/^A bell rings in the walls\. The strongbox was wired\. The Coal Hatch is shut\. Get out through the (Front Door|Guard Gate)\.$/) });
    expect(sim.state.flags[heistOpenFlag("coal_hatch")]).toBe(false);
    expect(heist(sim.state.flags)).toBe(1);
    expect(sim.state.entities.filter((e) => e.kind === "enemy").length).toBeGreaterThan(before);
    expect(sim.state.guide!.instruction).toMatch(/^Get out to the Canal Bank\. Go through the (Front Door|Guard Gate) in Counting House\.$/);
  });

  it("what was learned takes guards away from the way in", () => {
    const guards = (known: number) => {
      const sim = startSim(spec);
      sim.inject({ flags: Object.fromEntries(heistOf(spec)!.intel.slice(0, known).map((i) => [`heist_know_${i.id}`, true])) });
      command(sim, { type: "approach", id: "coal_hatch" });
      const at = worldOf(spec, 1).areas.counting_house!.anchors["way:coal_hatch"]!;
      put(sim, "counting_house", at.x, at.y);
      idle(sim, 0.1);
      return sim.state.entities.filter((e) => e.kind === "enemy").length;
    };
    expect(guards(3)).toBeLessThan(guards(0));
  });
});

const heist = (flags: Record<string, boolean>) => Object.entries(flags).filter(([k, v]) => k.startsWith("heist_open_") && v).length;
