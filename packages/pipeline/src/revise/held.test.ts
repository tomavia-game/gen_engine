/**
 * Second reading of the tip (docs/feedback/reviews/m2-revise-tip2.md), items owed a test:
 * 1. numbers put back UP on a "harder" request are played once more before they ship, or the edit stops;
 * M5. when the rewrite made no change the creator is not told the game "already works that way", and the edit is
 *     given back;
 * M7. a stored game is fed unparsed, as the server reads it: a default the spec gained since the game was made is
 *     not a change outside the request.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { build, type RepairResult } from "../stages/repair";
import { runRevisionDetailed } from "./run";
import { reviseSetup, settle, triageOut } from "./testkit";
import type { CheckBossFight, confirmBalance } from "./confirm";

const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

describe("on a harder request, numbers the playtest lowered are never put back up", () => {
  const spec = settle(FIXTURES.side_emberwake!);
  const boss = spec.bosses.find((b) => b.id === spec.win.ref) ?? spec.bosses[spec.bosses.length - 1]!;
  // Far above anything verification finds for this game: the playtest's numbers come out lower than the stored ones.
  const stored = Object.fromEntries(spec.bosses.map((b) => [`${b.id}.hp`, 3]));
  /** A confirming playtest by the mid-skill bot that always wins: it must not be what publishes held numbers. */
  const botWins = (calls: { n: number }) => (async () => {
    calls.n++;
    return { won: true, note: "fake: the bot won" };
  }) as unknown as typeof confirmBalance;

  it("the whole game: the edit stops with the true sentence; no bot's win publishes the stored numbers", async () => {
    const calls = { n: 0 };
    const s = reviseSetup(spec, "Make the game harder", triageOut({ areas: ["balance"], balance: [{ target: "game", ref: "", direction: "harder", amount: "a_little" }] }), {}, { balance: stored });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured, confirm: botWins(calls) });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toBe("We could not make the game harder: our test player could not get through it any stronger than it is now, so we did not publish it. Your game is unchanged.");
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
    expect(r.debug.balance.confirm!.some((l) => /^not harder than stored after the playtest/.test(l))).toBe(true);
  }, 300_000);

  it("the rebuilt path, with a named boss: the sentence names the boss the request asked to make harder", async () => {
    const calls = { n: 0 };
    const wolf = { revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf with frosted fur", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }) };
    const other = spec.enemies[0]!;
    const tri = triageOut({ areas: ["enemies", "balance"], adds: true, balance: [{ target: "enemy", ref: other.id, direction: "easier", amount: "a_little" }, { target: "boss", ref: boss.id, direction: "harder", amount: "a_little" }] });
    const s = reviseSetup(spec, `Add a frost wolf, make ${other.name} easier and ${boss.name} harder`, tri, wolf as never, { balance: stored });
    // Verification replaced: the rebuilt game passes with fresh numbers (none), far below the stored ones.
    const verify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
      const out = build(run, sections).spec;
      return {
        spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
        report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((x) => x.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
        ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
      } as unknown as RepairResult;
    };
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured, confirm: botWins(calls), verify: verify as never, storedFails: async () => false });
    expect(r.debug.path).toBe("sections");
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(new RegExp(`^We could not make (the )?${boss.name.replace(/^The /, "")} harder: our test player could not get through it any stronger than it is now`));
    expect(r.output.reason).not.toContain(other.name);
    expect(r.output.bundle).toBeUndefined();
  }, 300_000);
});

describe("M5: when the rewrite made no change", () => {
  it("the creator reads that nothing was changed, not that the game already works that way, and the edit is given back", async () => {
    const spec = settle(FIXTURES.side_emberwake!);
    const s = reviseSetup(spec, "Make the story sadder", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [], renames: [] }) });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.reason).toBe("We did not find a change to make for that request, so nothing was changed.");
    expect(r.output.reason).not.toMatch(/already works/);
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
  });
});

describe("M7: a stored game as the server reads it, unparsed", () => {
  it("a default the spec gained since the game was made is not a change outside the request", async () => {
    const raw = (JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-14-b/bundles/clockwork-mouse.json"), "utf8")) as { spec: Record<string, unknown>; balance: Record<string, number> });
    // An older game: fields today's spec fills with a default are not in its stored JSON.
    const old = JSON.parse(JSON.stringify(raw.spec)) as { lose: Record<string, unknown>; meta: Record<string, unknown>; text: { goal: string } };
    delete old.lose.timeLimit;
    delete old.meta.camera;
    const parsed = parseSpec(JSON.parse(JSON.stringify(old)));
    expect(JSON.stringify(parsed)).not.toBe(JSON.stringify(old));
    const goal = `${old.text.goal.replace(/\.$/, "")} now.`;
    const s = reviseSetup(old as unknown as GameSpec, "Reword the goal", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: goal }], renames: [] }) }, { balance: raw.balance });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.debug.outside).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes.some((l) => /goal/i.test(l))).toBe(true);
    expect(r.output.changes.join(" ")).not.toMatch(/time|camera/i);
  }, 300_000);
});
