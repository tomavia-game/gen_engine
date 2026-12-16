/**
 * Issue #199 (with #69): "Let the beetles attack the pumpkins, and I lose if all the pumpkins are smashed." on the
 * stored Straw Sentinel version 2, the version the creator sent it to. The engine can make it: the main quest defends a
 * pumpkin pylon in the wave arena (generator version 2: the waves' attackers go for it, the arena stands it in the
 * fight) and a rule loses the game when it falls during that stage (compile/guard.ts). Every build of such a revision
 * has them (Sections.guard), so the bots prove the game with the rule, or the creator reads that our test player cannot
 * play it yet.
 *
 * GEN_REVISE_GUARD=1 also runs the section path with the real verification (a minute or two).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { mechanicPromiseHits, runStatic } from "@gen/verify";
import { parseSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { playthrough } from "@gen/verify/dynamic/playtest";
import { planHints } from "@gen/verify/dynamic/shared";
import { build, type RepairResult } from "../stages/repair";
import { PipelineError } from "../errors";
import { applyGuard, asksGuardedLoss, GUARD_UNPROVEN, guardLines, guardUnsupported, wantsGuard } from "./guard";
import { runRevisionDetailed } from "./run";
import { reviseSetup, triageOut, type EditAnswer } from "./testkit";
import { keywordTriage, normalise } from "./triage";
import type { CheckBossFight } from "./confirm";

const dir = path.join(__dirname, "../../../../docs/study/2026-12-14-b/data/pumpkin-watch");
const load = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { spec: unknown; balance?: Record<string, number> };
const v2b = load("bundle-v2.json");
const v2 = parseSpec(v2b.spec);
const v3 = parseSpec(load("bundle-v3.json").spec);
const REQUEST = "Let the beetles attack the pumpkins, and I lose if all the pumpkins are smashed.";
const clone = <T>(x: T): T => structuredClone(x);
const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

/** What the live edit wrote into the logic part (version 3's three pumpkins), and the sign it rewrote. */
const pumpkins: Record<string, EditAnswer> = {
  revise_skeleton_logic: (cur) => ({
    ...cur,
    objects: [
      ...(cur.objects as Record<string, unknown>[]).map((o) => (o.id === "patch_sign" ? { ...o, text: "Survive 9 waves. Beetles smash the Garden Pumpkins. Keep one alive or you lose." } : o)),
      ...[1, 2, 3].map((i) => ({ id: `garden_pumpkin_${i}`, type: "pylon", name: `Garden Pumpkin ${i}`, lookTags: "fat orange pumpkin on a vine", region: "pumpkin_patch", at: "", gate: { kind: "none", ref: "", n: 0 }, item: "", flag: "", text: "", hidden: false })),
    ],
  }),
};

/** Verification replaced: the game as built (with the guard), one won playtest, no repair. */
const passes = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const out = build(run, sections).spec;
  return {
    spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
  } as unknown as RepairResult;
};

const revise = (verify: unknown) => {
  const s = reviseSetup(v2, REQUEST, triageOut({ areas: ["enemies", "missions"], adds: true, concerns: ["rot_beetle", "iron_beetle"] }), pumpkins, { balance: v2b.balance ?? {} });
  return runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured, storedFails: async () => false, ...(verify ? { verify: verify as never } : {}) });
};

describe("the request's words", () => {
  it("asks for a loss when a thing falls, not for losing a heart", () => {
    expect(asksGuardedLoss(REQUEST)).toBe(true);
    expect(asksGuardedLoss("Game over if the beetles destroy the barn.")).toBe(true);
    expect(asksGuardedLoss("I lose a heart when a beetle hits me.")).toBe(false);
    expect(asksGuardedLoss("Let the beetles attack the pumpkins.")).toBe(false);
    // A mission that fails is not the game lost: an open world can have that, and it is not turned away here.
    expect(asksGuardedLoss("I lose the mission if the depot is destroyed.")).toBe(false);
    expect(guardUnsupported(FIXTURES.open_saltmarrow!, "I lose the mission if the depot is destroyed.")).toBeUndefined();
  });
});

describe("the cheap path: a game that cannot have the loss is told so before any rewrite", () => {
  it("an open world, and a game with no waves, are not supported, with the reason in plain words", () => {
    const open = FIXTURES.open_saltmarrow!;
    expect(keywordTriage(open, REQUEST).supported).toBe(false);
    const t = normalise(triageOut({ areas: ["missions"], adds: true }), open, REQUEST);
    expect(t.supported).toBe(false);
    expect(t.areas).toEqual([]);
    expect(t.reason).toBe("In an open world the whole game can't be lost when something you guard falls. Your game is unchanged.");
    const calm = clone(v2);
    for (const r of calm.regions) delete r.waves;
    expect(normalise(triageOut({ areas: ["missions"], adds: true }), calm, REQUEST).reason).toBe("Losing the game when something you guard falls needs a place where waves of enemies attack it, and this game has none. Your game is unchanged.");
  });

  it("Straw Sentinel version 2 can have it: the reading is the model's", () => {
    expect(guardUnsupported(v2, REQUEST)).toBeUndefined();
    expect(normalise(triageOut({ areas: ["enemies", "missions"], adds: true }), v2, REQUEST).supported).toBe(true);
    expect(wantsGuard(v2, REQUEST)).toBe(true);
    // Version 3's side quest defends a pumpkin, and its fall only restarts that step: the request still asks for the loss.
    expect(wantsGuard(v3, REQUEST)).toBe(true);
  });
});

describe("the guard on version 3's structure (three pumpkins, a side quest defending one, text promising the loss)", () => {
  it("adds the main quest's defend stage and the lose rule, says the rule where the text promised a loss, and moves to generator version 2", () => {
    const s = clone(v3);
    // Two lines since the defend work of wave 4 (#69): the stage that was added, and the loss on its fall.
    expect(applyGuard(s)).toHaveLength(2);
    const spec = parseSpec(s);
    const main = spec.quests.find((q) => q.main)!;
    expect(main.stages[0]!.objective).toMatchObject({ type: "defend", ref: "garden_pumpkin_1" });
    expect(main.stages[1]!.objective.type).toBe("survive");
    const rule = spec.rules.find((r) => r.on === "object_destroyed")!;
    expect(rule.ref).toBe("garden_pumpkin_1");
    expect(rule.do[0]).toMatchObject({ do: "lose", text: "The Garden Pumpkin 1 fell. Stay beside it and strike the enemies that reach it, then try again." });
    expect(spec.meta.gen).toBe(2);
    // "If all the pumpkins are smashed, you lose." is not what the rule does: it is said as the rule is.
    expect(spec.text.intro[2]).toBe("You lose if the Garden Pumpkin 1 falls while you defend it. Each wave you survive lights a jack-o'-lantern.");
    expect(spec.objects.find((o) => o.id === "patch_sign")!.text).toBe("Survive 9 waves. Beetles smash the Garden Pumpkins. You lose if the Garden Pumpkin 1 falls while you defend it.");
    // The promise detectors (the truth gate's and stream D's) find nothing certain on the text any more.
    expect(mechanicPromiseHits(spec).filter((h) => h.certain && (h.kind === "guard"))).toEqual([]);
    expect(runStatic(spec).issues.map((i) => i.code)).not.toContain("quest.unguarded");
    // Idempotent: every build of the run applies it.
    const again = clone(spec);
    expect(applyGuard(again)).toEqual([]);
    expect(again).toEqual(spec);
    expect(guardLines(v3, spec)).toEqual(["You now lose if the Garden Pumpkin 1 falls while you defend it in the Pumpkin Patch: the enemies of the waves go for it."]);
  });
});

describe("the section path on the stored version 2", () => {
  it("publishes the game with the stage and the rule when the bots prove it, and the change list names the rule", async () => {
    const r = await revise(passes);
    expect(r.debug.path).toBe("sections");
    expect(r.output.reason).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    const after = r.output.bundle!.spec;
    const main = after.quests.find((q) => q.main)!;
    expect(main.stages.map((s) => s.objective.type)).toEqual(["defend", "survive", "reach", "defeat"]);
    expect(after.rules.some((x) => x.on === "object_destroyed" && x.ref === "garden_pumpkin_1" && x.do.some((a) => a.do === "lose"))).toBe(true);
    // The first defend stage on an object: the game takes generator version 2 (the pumpkin stands in the wave arena).
    expect(v2.meta.gen).toBeUndefined();
    expect(after.meta.gen).toBe(2);
    expect(r.output.changes).toContain("You now lose if the Garden Pumpkin 1 falls while you defend it in the Pumpkin Patch: the enemies of the waves go for it.");
  }, 240_000);

  it("a rewrite that wrote nothing still builds the rule: the request is never answered as nothing to change", async () => {
    // Version 3 has the three pumpkins already (the live game the request was sent to in round B).
    const s = reviseSetup(v3, REQUEST, triageOut({ areas: ["missions"], concerns: ["garden_pumpkin_1"] }), {}, { balance: v2b.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured, storedFails: async () => false, verify: passes as never });
    expect(r.output.reason).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    expect(r.output.bundle!.spec.rules.some((x) => x.on === "object_destroyed" && x.do.some((a) => a.do === "lose"))).toBe(true);
  }, 240_000);

  it("ends unproven with the true sentence when the bots cannot finish it, and gives the edit back", async () => {
    const r = await revise(async () => {
      throw new PipelineError("could not make the game playable");
    });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toBe(GUARD_UNPROVEN);
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
  }, 240_000);

  it("ends unproven with the true sentence when the repair ladder had to cut the stage the rule hangs on", async () => {
    const r = await revise(async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]) => {
      const res = await passes(run, { ...sections, guard: false });
      res.ladder.path = "last_resort";
      return res;
    });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toBe(GUARD_UNPROVEN);
  }, 240_000);

  it.runIf(process.env.GEN_REVISE_GUARD === "1")("with the real verification: proven and published, or unproven with the true sentence", async () => {
    const r = await revise(undefined);
    console.log(`[guard] outcome ${r.output.outcome}: ${r.output.reason ?? r.output.changes.join(" | ")}\n${(r.debug.playtest ?? []).join("\n")}`);
    if (r.output.outcome === "published") {
      expect(r.output.bundle!.spec.rules.some((x) => x.on === "object_destroyed" && x.do.some((a) => a.do === "lose"))).toBe(true);
    } else {
      expect(r.output.outcome).toBe("unproven");
      expect(r.output.reason).toBe(GUARD_UNPROVEN);
    }
  }, 1_200_000);
});


/**
 * The record for stream G (the bot, packages/verify/src/dynamic/bot.ts): the guarded game as the section path builds it
 * on version 3's structure (side quest dropped). FAILS TODAY, which is why it runs only with GEN_GUARD_BOT=1: the mid
 * bot enters the sealed arena, the waves start, and it fights across the whole room (engageR 60, `within` the room)
 * while a field rat wears the Garden Pumpkin 1 (24.5,20.5, 40 hp) down from the wave spawn side; the game is lost at
 * about 13.5 s on every seed and skill tried. Started beside the pumpkin, today's bot wins two seeds of three.
 */
describe.runIf(process.env.GEN_GUARD_BOT === "1")("the bot record for stream G", () => {
  it("the mid bot wins the guarded Straw Sentinel", () => {
    const s = clone(v3);
    s.quests = s.quests.filter((q) => q.id !== "protect_the_pumpkins");
    applyGuard(s);
    const spec = parseSpec(s);
    const world = buildWorld(spec, spec.meta.seed);
    const results = [spec.meta.seed, 1, 2].map((seed) => playthrough(spec, world, { seed, skill: "mid", hints: planHints({}) }).run.result);
    console.log(results.map((r) => `${r.seed} ${r.outcome} ${r.seconds.toFixed(1)}s`).join("\n"));
    expect(results.map((r) => r.outcome)).toEqual(["won", "won", "won"]);
  }, 600_000);
});
