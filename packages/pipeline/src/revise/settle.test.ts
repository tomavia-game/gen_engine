/**
 * Stream K's compile-settled conditions on the section path (settle.ts): a stored open world with one of them is
 * settled first, the settled game is the baseline of the rebuild gate and the confinement guard, and the change list
 * names each settle that changed the game. A game without any of the conditions is untouched by all this.
 *
 * Verification of the rebuilt game is replaced (bundles.test.ts does the same): the question is the path, the gate,
 * the guard and the change list, not the playtests.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { decompile } from "../compile/decompile";
import { runVerify } from "../adapters/verify";
import { blocking } from "../stages/fixes";
import { build, STORED_SETTLES, type RepairResult } from "../stages/repair";
import { rebuildGate, runRevisionDetailed, sectionsOf } from "./run";
import { settleStored } from "./settle";
import { keyEarlyVale } from "./known.fixture";
import { reviseSetup, settle, triageOut } from "./testkit";
import type { CheckBossFight } from "./confirm";
import { PipelineError } from "../errors";

const KEY_LINE = STORED_SETTLES.find((x) => x.code === "open.key_early")!.line;
const LINES = new Set(STORED_SETTLES.map((x) => x.line));
const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

/** Verification replaced: the game as built, one won playtest, no repair. */
const passes = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const out = build(run, sections).spec;
  return {
    spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
  } as unknown as RepairResult;
};
/** The same, but the ladder had to repair the game. */
const laddered = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const r = await passes(run, sections);
  return { ...r, ladder: { ...r.ladder, path: "ladder", steps: ["cut a side mission"] } } as unknown as RepairResult;
};

/** A text edit forced onto the section path: Bramble renamed, with the enemies also triaged (a structural area). */
const renameBramble = (spec: GameSpec, verify = passes) => {
  const s = reviseSetup(spec, "Give Bramble a new name, and look at the enemies too", triageOut({ areas: ["text", "enemies"], rename: true }), {
    revise_skeleton_people_text: (cur) => ({ npcs: (cur.npcs as { id: string; name: string }[]).filter((n) => n.id === "bramble").map((n) => ({ ...n, name: "Thistle" })) }),
  });
  return runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: verify as never, check: unmeasured, storedFails: async () => false });
};
const codesOf = async (spec: GameSpec) => blocking((await runVerify(spec, { staticOnly: true })).report).map((i) => i.code);

describe("a stored open world with a key handed out early, on the section path", () => {
  const stored = keyEarlyVale();

  it("is settled from its own static report only, and the settled game rebuilds to itself", async () => {
    expect(await codesOf(stored)).toContain("open.key_early");
    const s = await settleStored(stored);
    expect(s.codes).toEqual(["open.key_early"]);
    expect(s.lines).toEqual([KEY_LINE]);
    expect(s.paths.length).toBeGreaterThan(0);
    expect(await codesOf(s.spec)).not.toContain("open.key_early");
    const gate = await rebuildGate({ seed: s.spec.meta.seed, axes: decompile(s.spec).axes }, s.spec, sectionsOf(s.spec));
    expect(gate.paths.filter(() => !gate.ok)).toEqual([]);
  }, 120_000);

  it("a text edit is published, its change list names the settle, and the settle's paths do not trip the guard", async () => {
    const r = await runRevision(stored);
    expect(r.debug.path).toBe("sections");
    expect(r.debug.engine).toBeUndefined();
    expect(r.debug.outside).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes).toContain(KEY_LINE);
    const after = r.output.bundle!.spec;
    expect(after.npcs.find((n) => n.id === "bramble")!.name).toBe("Thistle");
    expect(await codesOf(after)).not.toContain("open.key_early");
  }, 240_000);

  it("when the settled game needed the ladder, nothing is published and the edit is not counted", async () => {
    const r = await renameBramble(stored, laddered);
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.preexisting).toBe(true);
    expect(r.output.bundle).toBeUndefined();
  }, 240_000);

  it("verification that threw: the creator reads that the test player could not finish it, with or without an addition", async () => {
    const throws = async () => { throw new PipelineError("We could not make the story playable: the test player could not finish it."); };
    const plain = await renameBramble(stored, throws as never);
    expect(plain.output.outcome).toBe("unproven");
    expect(plain.output.reason).toMatch(/^Our test player could not finish the game with that change in it/);
    // The same game, and the rewrite adds an enemy: the sentence is about the test player, not the engine's repair.
    const s = reviseSetup(stored, "Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
    });
    const added = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: throws as never, check: unmeasured, storedFails: async () => false });
    expect(added.output.outcome).toBe("unproven");
    expect(added.output.reason).toMatch(/^Our test player could not finish the game with that change in it/);
    expect(added.output.reason).not.toMatch(/engine's checks/);
    expect(added.output.uncounted).toBe(true);
    expect(added.output.bundle).toBeUndefined();
  }, 240_000);

  async function runRevision(spec: GameSpec) {
    return renameBramble(spec);
  }
});

describe("a game without any of the conditions is untouched", () => {
  it("nothing is settled and the change list has no settle line", async () => {
    const plain = settle(parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!)));
    const s = await settleStored(plain);
    expect(s.spec).toBe(plain);
    expect(s.codes).toEqual([]);
    const r = await renameBramble(plain);
    expect(r.debug.path).toBe("sections");
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes.filter((l) => LINES.has(l))).toEqual([]);
  }, 240_000);
});

describe("round B's stored open worlds with conditions: settled, they rebuild to themselves", () => {
  const dir = path.join(__dirname, "../../../../docs/study/2026-12-14-b/bundles");
  for (const f of ["cannery-row.json", "ice-shelf.json", "ringside-couriers.json"]) {
    it(f, async () => {
      const spec = parseSpec((JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { spec: unknown }).spec);
      const s = await settleStored(spec);
      expect(s.codes.length).toBeGreaterThan(0);
      const gate = await rebuildGate({ seed: s.spec.meta.seed, axes: decompile(s.spec).axes }, s.spec, sectionsOf(s.spec));
      expect(gate.paths.filter(() => !gate.ok)).toEqual([]);
      expect(gate.ok).toBe(true);
    }, 120_000);
  }
});
