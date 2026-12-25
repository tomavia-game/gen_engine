import { describe, expect, it } from "vitest";
import { clockOf, momentAt, parseSpec, plotPeople, type GameSpec } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { staticCheck } from "../static";
import { command, idle, placeOf, play, put, startSim, told, worldOf } from "./shape-kit";

type Name = keyof typeof shapeFixtures;

const living = (name: Name, change: (s: GameSpec) => void): GameSpec => {
  const spec = structuredClone(shapeFixtures[name]()) as GameSpec;
  change(spec);
  return parseSpec(spec);
};
const mind = (s: GameSpec, id: string, leaves = false) => {
  s.npcs.find((n) => n.id === id)!.memory = { minds: ["harm", "help"], tells: [], leaves, gift: "", lines: [] };
};
const onStart = (s: GameSpec, ...list: { do: string; ref: string; n?: number }[]) => {
  s.rules.push({ id: `start_${s.rules.length}`, on: "game_start", ref: "", if: [], do: list, once: true } as never);
};
const faults = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.severity === "error").map((i) => `${i.code} ${i.path}: ${i.message}`);

describe("people who remember, inside a shape", () => {
  it("whoever the case cannot do without still talks to a player they hate, and stays", () => {
    const spec = living("case_top", (s) => {
      for (const n of s.npcs) mind(s, n.id, true);
      onStart(s, ...s.npcs.map((n) => ({ do: "regard", ref: n.id, n: -3 })));
    });
    expect([...plotPeople(spec)].sort()).toEqual(["brandt", "piet", "tove"]);
    expect(faults(spec)).toEqual([]);
    const p = play(spec, 1);
    expect(p.run.result.outcome, told(p)).toBe("won");
    expect(p.state.tally!.harmed).toBe(4);
    expect(p.state.regard!.filter((r) => r.gone).map((r) => r.npc)).toEqual(["runa"]);
  });

  it("an ending can ask what somebody thinks of the player", () => {
    const spec = (n: number) => living("case_top", (s) => {
      mind(s, "piet");
      onStart(s, { do: "regard", ref: "piet", n });
      s.endings!.unshift({ id: "friend", title: "Piet's Table", text: "Piet Maas kept a chair for you.", if: [{ test: "regard", ref: "piet", op: "ge", n: 2 }], tone: "bright" });
    });
    const liked = play(spec(3), 2);
    expect(liked.state.ending!.id, told(liked)).toBe("friend");
    expect(liked.state.ending!.why[0]).toBe("Piet Maas trusts you.");
    expect(liked.state.tally!.helped).toBe(1);
    expect(play(spec(1), 2).state.ending!.id).not.toBe("friend");
  });
});

describe("lasting changes, inside a shape", () => {
  const burning = (keep: string[]) => living("loop_top", (s) => {
    s.scars = [{ id: "store_burned", region: "powder_store", kind: "burned", text: "The powder store has burned down." }];
    clockOf(s)!.moments[0]!.do = [{ do: "scar", ref: "store_burned" }] as never;
    clockOf(s)!.keep.push(...keep);
    mind(s, "fen");
    onStart(s, { do: "regard", ref: "fen", n: -1 });
  });

  it("are undone when the day repeats, like what people think, unless the game keeps them", () => {
    for (const keep of [[], ["store_burned"]]) {
      const spec = burning(keep);
      const built = worldOf(spec, 1).areas.powder_store!;
      const sim = startSim(spec);
      idle(sim, momentAt(clockOf(spec)!, clockOf(spec)!.moments[0]!.at) + 0.2);
      expect(sim.state.scars!.map((x) => x.id)).toEqual(["store_burned"]);
      expect(sim.world.areas.powder_store).not.toBe(built);
      expect(sim.state.regard!.find((r) => r.npc === "fen")!.n).toBe(-1);
      sim.inject({ flags: { knows_word: true } });
      command(sim, { type: "begin_round" });
      expect(sim.state.regard ?? []).toEqual([]);
      idle(sim, 2);
      expect(sim.state.flags.knows_word).toBe(true);
      expect(sim.state.scars!.map((x) => x.id)).toEqual(keep);
      if (!keep.length) expect(sim.world.areas.powder_store).toBe(built);
      const again = startSim(spec);
      again.load(sim.save());
      expect(again.state.scars!.map((x) => x.id)).toEqual(keep);
    }
  });

  it("a repeating day with one is still won", () => {
    const spec = burning([]);
    expect(faults(spec)).toEqual([]);
    for (const seed of [1, 2, 3]) {
      const p = play(spec, seed);
      expect(p.run.result.outcome, told(p)).toBe("won");
    }
  });

  for (const name of ["hold_top", "hold_side"] as const) it(`${name}: a yard that changes under attack keeps its builds, and the attackers still come`, () => {
    const spec = living(name, (s) => {
      s.scars = [{ id: "yard_flooded", region: "lamp_yard", kind: "flooded", text: "The yard is under water." }];
      s.rules.push({ id: "tide", on: "var_reached", ref: "hold_round", n: 2, if: [], do: [{ do: "scar", ref: "yard_flooded" }], once: true } as never);
    });
    expect(faults(spec)).toEqual([]);
    for (const seed of [1, 2, 3, 4]) {
      const p = play(spec, seed);
      expect(p.run.result.outcome, `seed ${seed}: ${told(p)}`).toBe("won");
      expect(p.state.scars!.map((x) => x.id)).toEqual(["yard_flooded"]);
      const pads = p.state.entities.filter((e) => /^build_/.test(e.variant));
      expect(pads.length).toBe(worldOf(spec, seed).areas.lamp_yard!.pads!.length);
    }
  });

  it("a heist's ways in stay where they were when the street changes", () => {
    for (const name of ["heist_top", "heist_side"] as const) {
      const spec = living(name, (s) => {
        s.scars = [{ id: "street_fell", region: "salt_street", kind: "collapsed", text: "Part of the street has fallen in." }];
        onStart(s, { do: "scar", ref: "street_fell" });
      });
      expect(faults(spec)).toEqual([]);
      for (const seed of [1, 2, 3]) {
        const p = play(spec, seed);
        expect(p.run.result.outcome, `${name} ${seed}: ${told(p)}`).toBe("won");
      }
    }
  });
});

it("a rule can wait for a day, and the check knows that day comes", () => {
  const spec = (n: number) => living("loop_top", (s) => {
    s.dialogues.find((d) => d.id === "fen_talk")!.nodes[1]!.do = [];
    s.rules.push({ id: "word", on: "var_reached", ref: "clock_day", n, if: [], do: [{ do: "set_flag", ref: "knows_word" }], once: true } as never);
  });
  expect(faults(spec(3))).toEqual([]);
  const p = play(spec(3), 1);
  expect(p.run.result.outcome, told(p)).toBe("won");
  expect(p.state.vars.clock_day).toBe(3);
});

it("two good turns for one person count as one person helped", () => {
  const spec = living("case_top", (s) => { mind(s, "tove"); onStart(s, { do: "regard", ref: "tove", n: 2 }, { do: "set_flag", ref: "helped_tove" }); });
  const sim = startSim(spec);
  const at = placeOf(worldOf(spec, 1), "tove");
  put(sim, at.area, at.x, at.y + 1);
  idle(sim, 0.2);
  expect(sim.state.tally!.helped).toBe(1);
});
