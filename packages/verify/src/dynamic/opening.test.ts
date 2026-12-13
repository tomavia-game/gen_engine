/**
 * The newcomer's opening (opening.ts): the low-skill bot's first minutes. Falls outside boss regions are a warning
 * naming the region; the reference games' openings are clean.
 */
import { describe, expect, it } from "vitest";
import { buildWorld } from "@gen/worldgen";
import type { GameSpec } from "@gen/spec";
import { fixture } from "../testkit";
import type { PlaytestRun } from "./bot";
import { OPENING_SECONDS, openingIssues } from "./opening";
import { playthrough } from "./playtest";

const run = (regions: PlaytestRun["regions"]): PlaytestRun => ({
  result: { seed: 1, skill: "low", outcome: "timeout", seconds: OPENING_SECONDS, deaths: 1, kills: 3, damageTaken: 120, questsDone: [], regionsVisited: [], bossFights: {} },
  regions, trace: [], log: [], trials: 0, dodges: 0, ms: 0,
});
const reg = (deaths: number) => ({ seconds: 60, damage: 100 * deaths + 20, deaths, maxHp: 100, entered: 1 });

describe("a newcomer's opening", () => {
  it("warns about a fall outside a boss region, naming it (and permadeath)", () => {
    const s = fixture("top_lanternfox");
    const boss = s.regions.find((r) => r.boss)!.id;
    const plain = s.regions.find((r) => !r.boss)!.id;
    expect(openingIssues(s, run({ [plain]: reg(0), [boss]: reg(2) }))).toEqual([]);
    const issues = openingIssues(s, run({ [plain]: reg(1) }));
    expect(issues.map((i) => [i.code, i.severity, i.path])).toEqual([["playtest.opening_hard", "warn", `regions[${s.regions.findIndex((r) => r.id === plain)}]`]]);
    expect(issues[0]!.message).not.toMatch(/permadeath/);
    const perma: GameSpec = { ...s, lose: { ...s.lose, death: "permadeath" } };
    expect(openingIssues(perma, run({ [plain]: reg(1) }))[0]!.message).toMatch(/permadeath ends the whole run/);
  });

  for (const name of ["top_lanternfox", "side_emberwake"] as const) {
    it(`${name}: the low-skill bot gets through the opening without a fall outside a boss region`, () => {
      const s = fixture(name);
      const { run: r } = playthrough(s, buildWorld(s, 1), { seed: 1, skill: "low", maxSeconds: OPENING_SECONDS, hints: { flags: new Set(), steps: [] }, maxBossAttempts: 1 });
      expect(r.result.seconds).toBeLessThanOrEqual(OPENING_SECONDS + 1);
      expect(openingIssues(s, r)).toEqual([]);
    }, 60_000);
  }
});
