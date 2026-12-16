/**
 * The simulation version (meta.sim, compile/sim.ts): every new game is compiled with SIM_VERSION, regional and open
 * world, so the bots prove it under the rules it is played with; a rebuild of a stored game (a revision) keeps the
 * stored version, and a game stored without the field is rebuilt without it.
 */
import { describe, expect, it } from "vitest";
import { SIM_VERSION, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { build, type RepairResult } from "../stages/repair";
import { runRevisionDetailed, sectionsOf } from "../revise/run";
import { reviseSetup, settle, triageOut } from "../revise/testkit";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { intake } from "../stages/intake";
import { runPipelineDetailed } from "../run";

const ALL: Record<string, GameSpec> = { ...FIXTURES, ...OPEN_FIXTURES };

/** The sections of a game, compiled as a new game would be: as the models wrote them, no stored version. */
const asNew = (spec: GameSpec) => {
  const { sim: _stored, ...d } = decompile(spec);
  return compile({ seed: spec.meta.seed, ...d }).spec;
};

describe("simulation version (meta.sim)", () => {
  it("the fixtures, stored games, have none", () => {
    for (const [name, s] of Object.entries(ALL)) expect(s.meta.sim, name).toBeUndefined();
  });

  it("a new game is compiled with SIM_VERSION, regional and open world", () => {
    expect(SIM_VERSION).toBeGreaterThan(1);
    for (const [name, s] of Object.entries(ALL)) expect(asNew(s).meta.sim, name).toBe(SIM_VERSION);
  });

  it("a stored game is rebuilt with its own version: absent stays absent, a stored 2 stays 2", () => {
    for (const [name, s] of Object.entries(ALL)) {
      const d = decompile(s);
      expect(d.sim, name).toBe(1);
      expect(compile({ seed: s.meta.seed, ...d }).spec.meta.sim, name).toBeUndefined();
      // Through the build a revision runs (sections from the stored game).
      expect(build({ seed: s.meta.seed, axes: d.axes }, sectionsOf(s)).spec.meta.sim, name).toBeUndefined();
      const v2 = parseSpec({ ...structuredClone(s), meta: { ...s.meta, sim: 2 } });
      expect(build({ seed: s.meta.seed, axes: d.axes }, sectionsOf(v2)).spec.meta.sim, name).toBe(2);
    }
  });
});

/** Verification that only compiles (no playtests), as revise.test.ts uses for paths other tests play. */
const staticVerify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const spec = build(run, sections).spec;
  return {
    spec, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: spec.quests.map((q) => q.id), regionsVisited: spec.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: spec.regions.length },
  };
};

describe("a revision keeps the stored game's simulation version", () => {
  it("a structural revision of a game stored without meta.sim (rebuilt from its sections) publishes a game without it", async () => {
    const ember = settle(FIXTURES.side_emberwake!);
    expect(ember.meta.sim).toBeUndefined();
    const s = reviseSetup(ember, "Add a frost wolf enemy to the Pinewood", triageOut({ areas: ["enemies"] }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf with frosted fur", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
    });
    let verified: GameSpec | null = null;
    const verify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]) => {
      const r = await staticVerify(run, sections);
      verified = r.spec;
      return r;
    };
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: verify as never });
    expect(r.output.outcome).toBe("published");
    expect(r.debug.path).toBe("sections");
    // The game the bots were given and the one published: both still version 1.
    expect(verified!.meta.sim).toBeUndefined();
    expect(r.output.bundle!.spec.meta.sim).toBeUndefined();
    expect(r.output.bundle!.spec.enemies.map((e) => e.id)).toContain("frost_wolf");
  }, 240_000);
});

describe("a new game from the pipeline", () => {
  it("is built, and verified, with SIM_VERSION", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(FIXTURES.side_emberwake!, clock, meter, {});
    const h = fakeHost();
    const i = await intake("a test game", h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock, stopAfter: "static" });
    expect(r.output.bundle.spec.meta.sim).toBe(SIM_VERSION);
  }, 240_000);
});
