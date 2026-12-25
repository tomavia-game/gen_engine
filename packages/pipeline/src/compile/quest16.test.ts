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
    const now = JSON.parse(JSON.stringify(sixteen()));
    expect(now.meta.sim).toBe(SIM_VERSION);
    expect(stored.meta.sim).toBeUndefined();
    delete now.meta.sim;
    expect(now.meta.gen).toBe(GEN_PEOPLE_SEEN);
    expect(stored.meta.gen).toBeUndefined();
    delete now.meta.gen;
    expect(Object.keys(now.meta.hud)).toEqual(["kit"]);
    expect(stored.meta.hud).toBeUndefined();
    delete now.meta.hud;
    expect(now.meta.text).toBeDefined();
    delete now.meta.text;
    expect(now.feel).toBeDefined();
    expect(stored.feel).toBeUndefined();
    delete now.feel;
    expect(stored).toEqual(now);
  });
});
