/**
 * The second attempt (again.ts, run.ts; GitHub #192): when the playtest could not finish the first rewrite, the
 * same rewrite calls run once more on the first rewrite's sections, told what the playtest found, and the result is
 * proved like a first one. Fake models and a fake verification: the first build "needs the ladder", the second not.
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { JsonRequest } from "../providers/types";
import { build, type RepairResult } from "../stages/repair";
import { PipelineError } from "../errors";
import { feedbackParagraph, playtestFinding } from "./again";
import { runRevisionDetailed } from "./run";
import { reviseSetup, settle, triageOut, type EditAnswer } from "./testkit";

vi.setConfig({ testTimeout: 240_000 });

const ember = settle(FIXTURES.side_emberwake!);
const FOUND = "What the playtest found";
const RUN_LINE = "first: 12.4s, playtests lost/lost, fail: nav.unreachable the Frozen Stair cannot be reached";

const wolf = (toughness: number) => ({ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf", toughness, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] });
/** The first rewrite adds a wolf; a rewrite told the playtest's finding answers with a weaker one. */
const edits: Record<string, EditAnswer> = {
  revise_skeleton_fighters: (_cur, req) => ({ enemies: [wolf(req.user.includes(FOUND) ? 1 : 3)] }),
};

type Build = Parameters<typeof build>;
const won = (out: ReturnType<typeof build>["spec"]) => ({ ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} }], balance: {}, checklist: [], ms: 0 });
const lost = (out: ReturnType<typeof build>["spec"]) => ({ ...won(out), ok: false, playtests: [{ ...won(out).playtests[0]!, outcome: "lost", questsDone: [] }] });
const clean = (run: Build[0], sections: Build[1]): RepairResult => {
  const out = build(run, sections).spec;
  return { spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [], report: won(out), ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: out.regions.length } } as unknown as RepairResult;
};
/** The ladder had to simplify the game and the side quest "Old Flames" asks for more shards, which the request never named. */
const strays = (run: Build[0], sections: Build[1]): RepairResult => {
  const r = clean(run, sections);
  const st = r.spec.quests.find((q) => q.id === "old_flames")!.stages[0]!;
  st.objective = { ...st.objective, n: (st.objective.n ?? 1) + 1 };
  r.ladder = { ...r.ladder, path: "simplified", fullRuns: 2, runs: [RUN_LINE, "trim: 9.1s, playtests won, pass"], steps: ["trim"], cut: ["side quest old_flames (Old Flames): fewer shards asked"] };
  return r;
};

function setup(verify: (n: number, run: Build[0], sections: Build[1]) => RepairResult | Promise<RepairResult>, o: { deadlineMs?: number } = {}) {
  const s = reviseSetup(ember, "Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), edits);
  let n = 0;
  const go = () => runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: (async (run: Build[0], sec: Build[1]) => verify(++n, run, sec)) as never, storedFails: async () => false, ...(o.deadlineMs ? { deadlineMs: o.deadlineMs } : {}) });
  const rewrites = () => (s.models.requests as JsonRequest[]).filter((r) => r.label.startsWith("revise_") && r.label !== "revise_triage");
  return { s, go, rewrites, verifies: () => n };
}

describe("a second attempt when the playtest could not finish the edit", () => {
  it("the ladder strayed on the first build: one more rewrite, told the finding, and the second build is published", async () => {
    const t = setup((n, run, sec) => (n === 1 ? strays(run, sec) : clean(run, sec)));
    const frozen = JSON.stringify(t.s.input.bundle);
    const r = await t.go();
    expect(r.output.outcome).toBe("published");
    expect(t.verifies()).toBe(2);
    const calls = t.rewrites().filter((x) => x.label === "revise_skeleton_fighters");
    expect(calls).toHaveLength(2);
    // The first call is a first attempt's prompt; the second carries the playtest's own lines, without the times.
    expect(calls[0]!.user).not.toContain(FOUND);
    expect(calls[1]!.user).toContain(FOUND);
    expect(calls[1]!.user).toContain("nav.unreachable the Frozen Stair cannot be reached");
    expect(calls[1]!.user).toContain("The repair cut: side quest old_flames (Old Flames)");
    expect(r.output.bundle!.spec.quests.find((q) => q.id === "old_flames")!.stages[0]!.objective.n).toBe(ember.quests.find((q) => q.id === "old_flames")!.stages[0]!.objective.n);
    expect(calls[1]!.user).toContain("Change only what this request added");
    expect(calls[1]!.user).not.toMatch(/12\.4s/);
    // The second rewrite started from the first rewrite's sections: its wolf is already there.
    expect(calls[1]!.user).toContain("frost_wolf");
    expect(r.output.bundle!.spec.enemies.find((e) => e.id === "frost_wolf")).toBeDefined();
    expect(r.debug.second).toMatchObject({ ran: true, outcome: "published" });
    expect(r.debug.second!.first).toMatch(/^Our playtest could not finish the game with that change/);
    expect(r.output.stats!.editCalls).toBe(t.rewrites().length);
    expect(JSON.stringify(t.s.input.bundle)).toBe(frozen);
  });

  it("when the second build fails too, the creator reads the first failure's sentence, and there were exactly two rewrites", async () => {
    const t = setup((_n, run, sec) => strays(run, sec));
    const r = await t.go();
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/^Our playtest could not finish the game with that change, and the repairs/);
    expect(r.output.reason!.startsWith(r.debug.second!.first)).toBe(true);
    expect(t.verifies()).toBe(2);
    expect(t.rewrites().filter((x) => x.label === "revise_skeleton_fighters")).toHaveLength(2);
    expect(r.debug.second).toMatchObject({ ran: true, outcome: "unproven" });
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
  });

  it("the ladder cut exactly what the request added: a second attempt, and its own ending when that fails too", async () => {
    const cutsWolf = (run: Build[0], sec: Build[1]) => {
      const r = clean(run, sec);
      r.spec.enemies = r.spec.enemies.filter((e) => e.id !== "frost_wolf");
      for (const g of r.spec.regions) g.enemies = g.enemies.filter((e) => e.enemy !== "frost_wolf");
      r.ladder = { ...r.ladder, path: "simplified", runs: [RUN_LINE], steps: ["trim"], cut: ["enemy frost_wolf"] };
      return r;
    };
    const t = setup((_n, run, sec) => cutsWolf(run, sec));
    const r = await t.go();
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/^Our playtest could not finish what you asked to add/);
    const second = t.rewrites().filter((x) => x.label === "revise_skeleton_fighters")[1]!;
    expect(second.user).toContain("What this change added and the repair had to cut: Frost Wolf (frost_wolf).");
    expect(t.verifies()).toBe(2);
  });

  it("the repairs removed a side quest of the published game whole: never published, and a second attempt is made", async () => {
    const cutsQuest = (run: Build[0], sec: Build[1]) => {
      const r = clean(run, sec);
      r.spec.quests = r.spec.quests.filter((q) => q.id !== "old_flames");
      r.report = won(r.spec) as never;
      r.ladder = { ...r.ladder, path: "simplified", runs: [RUN_LINE], steps: ["trim"], cut: ["side quest old_flames (Old Flames)"] };
      return r;
    };
    // Both builds lose the quest: nothing is published and the creator reads the playtest sentence.
    const twice = setup((_n, run, sec) => cutsQuest(run, sec));
    const r = await twice.go();
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/^Our playtest could not finish the game with that change, and the repairs/);
    expect(r.output.bundle).toBeUndefined();
    expect(r.output.uncounted).toBe(true);
    expect(twice.verifies()).toBe(2);
    // The second build keeps it: published with the quest.
    const once = setup((n, run, sec) => (n === 1 ? cutsQuest(run, sec) : clean(run, sec)));
    const ok = await once.go();
    expect(ok.output.outcome).toBe("published");
    expect(ok.output.bundle!.spec.quests.some((q) => q.id === "old_flames")).toBe(true);
  });

  it("verification that threw: the failure's own lines are the finding", async () => {
    const t = setup((n, run, sec) => {
      if (n > 1) return clean(run, sec);
      const e = new PipelineError("We couldn't make that game playable this time.");
      e.detail = { issues: ["quest.unreachable quests[1]: the ember shards cannot all be reached"], ladder: { runs: [RUN_LINE], steps: ["trim", "plain"], cut: [] } };
      throw e;
    });
    const r = await t.go();
    expect(r.output.outcome).toBe("published");
    const second = t.rewrites().filter((x) => x.label === "revise_skeleton_fighters")[1]!;
    expect(second.user).toContain("Problem found: quest.unreachable quests[1]: the ember shards cannot all be reached");
    expect(second.user).toContain("the repair had to take these steps: trim, plain");
  });

  it("no time left for another rewrite and a full verification: no second attempt", async () => {
    // The first verification takes most of the job's time: what is left holds no rewrite and full verification.
    const t = setup(async (_n, run, sec) => {
      await (run as unknown as { clock: { sleep(ms: number): Promise<void> } }).clock.sleep(70_000);
      const r = clean(run, sec);
      r.report = lost(r.spec) as never;
      return r;
    }, { deadlineMs: 100_000 });
    const r = await t.go();
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/could not be finished by our playtest/);
    expect(t.verifies()).toBe(1);
    expect(t.rewrites().filter((x) => x.label === "revise_skeleton_fighters")).toHaveLength(1);
    expect(r.debug.second).toMatchObject({ ran: false });
  });

  it("an ending that is not the playtest's (a change outside the request with no ladder work) is not tried again", async () => {
    const t = setup((_n, run, sec) => {
      const r = clean(run, sec);
      const q = r.spec.quests.find((x) => x.id === "old_flames")!;
      q.stages[0]!.objective = { ...q.stages[0]!.objective, n: (q.stages[0]!.objective.n ?? 1) + 1 };
      return r;
    });
    const r = await t.go();
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/did not ask about/);
    expect(t.verifies()).toBe(1);
    expect(r.debug.second).toBeUndefined();
  });
});

describe("the finding", () => {
  it("is the engine's own lines without times or decimal measurements, and the paragraph asks to change only what was added", () => {
    const lines = playtestFinding({ error: Object.assign(new PipelineError("x"), { detail: { ladder: { runs: ["first: 3.5s, playtests lost, fail: geo.jump gap of 6.25 tiles"], steps: [], cut: [] }, issues: [] } }) });
    expect(lines).toEqual(["Playtest run first: playtests lost, fail: geo.jump gap of tiles"]);
    // A playtest's timeout line, as the real Tick Tock Climb run wrote it: no seed, place figures or seconds.
    const t = playtestFinding({ error: Object.assign(new PipelineError("x"), { detail: { ladder: { runs: ["first: 120.4s, playtests timeout, fail: playtest.timeout Playtest (seed 651536832) ran out of time after 720.3s of play, at region gear_works at x 41.5, y 12, while working on: climb_the_clock"], steps: [], cut: [] }, issues: [] } }) });
    expect(t).toEqual(["Playtest run first: playtests timeout, fail: playtest.timeout Playtest ran out of time, at region gear_works, while working on: climb_the_clock"]);
    const p = feedbackParagraph(lines);
    expect(p).toContain("- Playtest run first");
    expect(p).toMatch(/Change only what this request added/);
  });
});

describe("a difficulty request on named things that moved nothing", () => {
  it("is answered with their names, not as a request we could not read", async () => {
    const npc = ember.npcs[0]!;
    const s = reviseSetup(ember, `Make ${npc.name} faster.`, triageOut({ areas: ["balance"], balance: [{ target: "enemy", ref: npc.id, direction: "harder", amount: "a little", aspect: "speed" }] }), {});
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, storedFails: async () => false });
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.reason).toBe(`This game has no setting we could move to make that change to ${npc.name}, or the setting is already as far as it goes. Nothing was changed.`);
    expect(r.output.uncounted).toBe(true);
  });
});
