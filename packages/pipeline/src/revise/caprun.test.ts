/**
 * The change list is capped once, at the end, with the lines that say what was not done and the settles first and
 * never folded (review of round C, B2 and M1), proved in a real run through runRevisionDetailed on the section path
 * with verification replaced (as settle.test.ts does). Before the fix the not-done line sat after the diff lines and
 * fell into "And N more changes.", and the section path sliced the capped list again to make room for the settles,
 * losing lines and the fold line itself.
 */
import { describe, expect, it } from "vitest";
import { STORED_SETTLES, build, type RepairResult } from "../stages/repair";
import { runRevisionDetailed } from "./run";
import { keyEarlyVale } from "./known.fixture";
import { reviseSetup, triageOut } from "./testkit";
import type { CheckBossFight } from "./confirm";

const KEY_LINE = STORED_SETTLES.find((x) => x.code === "open.key_early")!.line;
const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });
const passes = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const out = build(run, sections).spec;
  return {
    spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
  } as unknown as RepairResult;
};

/** Every entry of a table under a new name, as the rewrite would return it. */
const renamed = (xs: unknown, word: string) => ((xs ?? []) as { name: string }[]).map((x, i) => ({ ...x, name: `${word} ${String.fromCharCode(65 + i)}` }));

describe("a long change list from a real run keeps what was not done and the settles, first", () => {
  it("every character renamed, a setting the game lacks, and the stored game's settle", async () => {
    const stored = keyEarlyVale();
    const s = reviseSetup(stored, "Give every character a new name, look at the enemies too, and make guards quicker to notice me", triageOut({ areas: ["text", "enemies"], rename: true, missing: ["how quickly guards notice you"] }), {
      revise_skeleton_people_text: (cur) => ({ npcs: renamed(cur.npcs, "Person"), items: renamed(cur.items, "Thing") }),
      revise_skeleton_fighters_text: (cur) => ({ enemies: renamed(cur.enemies, "Foe") }),
      revise_skeleton_fighters: (cur) => ({ enemies: renamed(cur.enemies, "Foe") }),
    });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: passes as never, check: unmeasured, storedFails: async () => false });
    expect(r.debug.path).toBe("sections");
    expect(r.output.outcome).toBe("published");
    const c = r.output.changes;
    const missing = c.findIndex((l) => /^This game has no setting for /.test(l));
    const settle = c.indexOf(KEY_LINE);
    expect(missing).toBeGreaterThanOrEqual(0);
    expect(settle).toBeGreaterThanOrEqual(0);
    // First: before every ordinary line.
    const firstOrdinary = c.findIndex((l) => / is now called /.test(l));
    expect(firstOrdinary).toBeGreaterThan(Math.max(missing, settle));
    // More than eight ordinary lines were made: one fold line, counting them.
    expect(c.filter((l) => /^And \d+ more changes\.$/.test(l)).length).toBe(1);
    expect(c[c.length - 1]).toMatch(/^And \d+ more changes\.$/);
  }, 240_000);
});
