import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { checklistStage, createVerify, staticStage, verify, type VerifyStage } from "./pipeline";
import { DYNAMIC_STAGES, registerDynamicStage } from "./dynamic";
import { fixture } from "./testkit";

/** The default stage list without the registered dynamic stages (tests plug in their own). */
const staticOnlyStages = () => [staticStage(), checklistStage];

describe("verify", () => {
  it("runs static checks and the checklist on a clean fixture", async () => {
    const { spec, report } = await verify(FIXTURES.top_lanternfox!, { staticOnly: true });
    expect(report.ok).toBe(true);
    expect(report.playtests).toEqual([]);
    expect(report.balance).toEqual({});
    expect(report.checklist.map((c) => c.id)).toEqual(["c_deliver", "c_shop", "c_choice", "c_dungeon", "c_boss"]);
    expect(report.checklist.every((c) => c.pass)).toBe(true);
    expect(report.issues.some((i) => i.code === "verify.playtests_skipped")).toBe(true);
    expect(report.ms).toBeGreaterThan(0);
    expect(spec).toEqual(FIXTURES.top_lanternfox);
  });

  it("is not ok when static errors remain, and returns the fixed spec", async () => {
    const s = fixture("side_emberwake");
    s.bosses[0]!.phases[1]!.untilHpPct = 10; // fixable
    s.regions[1]!.connections = []; // not fixable
    const { spec, report } = await verify(s, { staticOnly: true });
    expect(report.ok).toBe(false);
    expect(spec.bosses[0]!.phases[1]!.untilHpPct).toBe(0);
  });

  it("runs dynamic stages after static ones, skips them when staticOnly, and contains failures", async () => {
    const seen: string[] = [];
    const playtest: VerifyStage = {
      name: "playtest", kind: "dynamic",
      run(ctx) {
        seen.push(`playtest:${ctx.ran.join(",")}`);
        expect(ctx.static?.notes.get("progress")).toBeDefined();
        ctx.report.playtests.push({ seed: 1, skill: "mid", outcome: "won", seconds: 300, deaths: 0, kills: 10, damageTaken: 40, questsDone: [], regionsVisited: [], bossFights: {} });
      },
    };
    const balance: VerifyStage = {
      name: "balance", kind: "dynamic", skip: (ctx) => !!ctx.options.noBalance,
      run(ctx) { ctx.report.balance.enemyHp = 0.9; },
    };
    const broken: VerifyStage = { name: "inject", kind: "dynamic", run() { throw new Error("boom"); } };
    const v = createVerify({ stages: [...staticOnlyStages(), playtest, broken, balance] });

    const full = await v(FIXTURES.top_lanternfox!);
    expect(seen).toEqual(["playtest:static,checklist"]);
    expect(full.report.balance).toEqual({ enemyHp: 0.9 });
    expect(full.report.issues.find((i) => i.code === "verify.stage_failed")?.message).toMatch(/inject threw: boom/);
    expect(full.report.crashes).toEqual([{ stage: "inject", message: "boom", frames: expect.arrayContaining([expect.stringMatching(/^at .*pipeline\.test\.ts/)]) }]);
    expect(full.report.ok).toBe(false);
    expect(full.report.issues.some((i) => i.code === "verify.playtests_skipped")).toBe(false);

    const noBal = await v(FIXTURES.top_lanternfox!, { noBalance: true });
    expect(noBal.report.balance).toEqual({});

    const quick = await v(FIXTURES.top_lanternfox!, { staticOnly: true });
    expect(quick.report.playtests).toEqual([]);
    expect(quick.report.ok).toBe(true);
  });

  it("needs a winning playtest once playtests exist", async () => {
    const lost: VerifyStage = {
      name: "playtest", kind: "dynamic",
      run(ctx) { ctx.report.playtests.push({ seed: 1, skill: "mid", outcome: "softlock", seconds: 90, deaths: 0, kills: 1, damageTaken: 0, questsDone: [], regionsVisited: [], bossFights: {} }); },
    };
    const v = createVerify({ stages: [...staticOnlyStages(), lost] });
    expect((await v(FIXTURES.top_lanternfox!)).report.ok).toBe(false);
  });

  it("notes a bot win on a game the solver calls unwinnable (verify.solver_disagrees)", async () => {
    const won: VerifyStage = {
      name: "playtest", kind: "dynamic",
      run(ctx) { ctx.report.playtests.push({ seed: 3, skill: "mid", outcome: "won", seconds: 90, deaths: 0, kills: 1, damageTaken: 0, questsDone: [], regionsVisited: [], bossFights: {} }); },
    };
    // A win quest nothing ever starts: the solver's win.unreachable, while the stand-in bot "wins".
    const s = fixture("top_lanternfox");
    s.quests.find((q) => q.id === s.win.ref)!.auto = false;
    const v = createVerify({ stages: [...staticOnlyStages(), won] });
    const { report } = await v(s);
    expect(report.issues.some((i) => i.code === "win.unreachable")).toBe(true);
    const note = report.issues.find((i) => i.code === "verify.solver_disagrees");
    expect(note).toMatchObject({ severity: "info", path: "win" });
    expect(note!.message).toMatch(/mid-skill bot won \(seed 3\)/);
    // No note when the solver and the bot agree.
    const agree = await v(FIXTURES.top_lanternfox!);
    expect(agree.report.issues.some((i) => i.code === "verify.solver_disagrees")).toBe(false);
  });

  it("registers dynamic stages by name", () => {
    const before = DYNAMIC_STAGES.length;
    const stage: VerifyStage = { name: "test_only", kind: "dynamic", run() {} };
    registerDynamicStage(stage);
    registerDynamicStage(stage);
    expect(DYNAMIC_STAGES.length).toBe(before + 1);
    DYNAMIC_STAGES.splice(DYNAMIC_STAGES.indexOf(stage), 1);
    expect(() => registerDynamicStage({ ...stage, kind: "static" })).toThrow();
  });
});
