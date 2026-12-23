/**
 * A quest of QUEST_STAGES_MAX (16) stages, from the detective evidence record: compile adds the questioning
 * (14 stages) and two more talks are put before the stage that opens the accusation. It parses, builds a
 * world, and the verify bot plays it to the end. The guide at stages 15 and 16 is tested in @gen/verify
 * (src/quest16.test.ts) on the spec this file writes the same way (fixtures/detective-16.spec.json).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_PEOPLE_SEEN, QUEST_STAGES_MAX, SIM_VERSION } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { verify } from "@gen/verify";
import { sixteen } from "./sixteen";

describe("a quest of sixteen stages", () => {
  it("parses, builds a world and is played to the end by the bot", async () => {
    const s = sixteen();
    const q = s.quests.find((x) => x.id === s.win.ref)!;
    expect(q.stages.length).toBe(QUEST_STAGES_MAX);
    expect(() => buildWorld(s, s.meta.seed)).not.toThrow();
    const { report } = await verify(s, { seeds: [s.meta.seed + 7919], noBalance: true });
    const won = report.playtests.filter((p) => p.outcome === "won");
    expect(won.length).toBeGreaterThan(0);
    expect(won.some((p) => p.questsDone.includes(q.id))).toBe(true);
  }, 240_000);

  it("the fixture the guide test reads is this spec", () => {
    const stored = JSON.parse(readFileSync(path.join(__dirname, "../../../verify/src/fixtures/detective-16.spec.json"), "utf8"));
    // Compile now writes the simulation version into every new game (compile/sim.ts); the fixture was written before
    // and stays a version-1 game, so the guide test in @gen/verify plays exactly what it played. All else is equal.
    const now = JSON.parse(JSON.stringify(sixteen()));
    expect(now.meta.sim).toBe(SIM_VERSION);
    expect(stored.meta.sim).toBeUndefined();
    delete now.meta.sim;
    expect(now.meta.gen).toBe(GEN_PEOPLE_SEEN);
    expect(stored.meta.gen).toBeUndefined();
    delete now.meta.gen;
    expect(stored).toEqual(now);
  });
});
