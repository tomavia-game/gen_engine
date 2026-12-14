/**
 * The solver agrees with the sim's rule for a mission's collect of something spent (sim
 * open/missions/fresh.ts): when the stage counts copies gained after it began and the world is to
 * supply them, copies held from before do not meet it; the source must be in reach. Otherwise the
 * solver would prove a game whose stage the sim (and the bot) can never finish.
 */
import { describe, expect, it } from "vitest";
import { freshFrom } from "@gen/sim/open/missions/fresh";
import { buildModel } from "../solver/model";
import { search } from "../solver/search";
import { openFixture } from "./testkit";

/** Does the solver finish the survival game's iron mission (every stage)? */
const ironDone = (s: Parameters<typeof buildModel>[0]) => {
  const q = s.quests.find((x) => x.id === "q4_iron")!;
  return (search(buildModel(s), 60_000).union.quests.get("q4_iron") ?? 0) >= q.stages.length;
};

describe("a mission's collect of fresh copies in the solver", () => {
  it("the reference survival game's iron mission is finished, its coal stage asking for coal mined after it began", () => {
    const s = openFixture("open_sundered_vale");
    const q = s.quests.find((x) => x.id === "q4_iron")!;
    expect(freshFrom(s, q, q.stages.findIndex((st) => st.objective.type === "collect"))).toBe("world");
    expect(ironDone(s)).toBe(true);
  });

  it("coal held from the start does not stand in for coal no tool can mine", () => {
    const s = openFixture("open_sundered_vale");
    s.player.items.push({ item: "coal", n: 30 });
    for (const b of s.blocks ?? []) if (b.drops.some((d) => d.item === "coal")) b.tier = 5;
    expect(ironDone(s)).toBe(false);
    // With nothing in the world giving coal again the stage counts what is held, and the start's coal does.
    const p = openFixture("open_sundered_vale");
    p.player.items.push({ item: "coal", n: 30 });
    for (const b of p.blocks ?? []) if (b.drops.some((d) => d.item === "coal")) b.abundance = 0;
    const q = p.quests.find((x) => x.id === "q4_iron")!;
    expect(freshFrom(p, q, q.stages.findIndex((st) => st.objective.type === "collect"))).toBe("");
    expect(ironDone(p)).toBe(true);
  });
});
