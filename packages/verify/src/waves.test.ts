/** Wave games and defend stages: static checks and code fixes (#9, #11, #12), and the permadeath warning (#10). */
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { runStatic } from "./static";
import { fixture, make } from "./testkit";
import { permadeathIssues } from "./dynamic/permadeath";
import type { PlaytestRun } from "./dynamic/bot";

function waveGame(mut?: (s: GameSpec) => void): GameSpec {
  const s = fixture("top_lanternfox");
  const r = s.regions.find((x) => x.id === "marsh_road")!;
  r.waves = { count: 9, seconds: 45 };
  r.beats.push({ beat: "waves", ref: "" });
  mut?.(s);
  return s;
}

const survive = (n: number) => ({ text: `Survive ${n} waves`, objective: { type: "survive" as const, ref: "", to: "", n }, then: [] });

describe("wave text and survive stages (#12)", () => {
  it("corrects a wrong wave count in text when the game has one wave count", () => {
    const ctx = runStatic(waveGame((s) => {
      s.dialogues[0]!.nodes[0]!.text = "Hold the line for all 10 waves, Wren. Do not fall before wave 10.";
    }));
    expect(ctx.spec.dialogues[0]!.nodes[0]!.text).toBe("Hold the line for all 9 waves, Wren. Do not fall before wave 9.");
    expect(ctx.issues.some((i) => i.code === "text.wave_count" && i.fixed && i.path === "dialogues[0].nodes[0].text")).toBe(true);
  });

  it("keeps counts the spec has: a region count and survive targets", () => {
    const ctx = runStatic(waveGame((s) => {
      s.quests.push(make.quest({ id: "hold", title: "Hold the road", auto: true, stages: [survive(3), survive(6)] }));
      s.dialogues[0]!.nodes[0]!.text = "Survive 3 waves, then 6 more: 9 waves in all.";
    }));
    expect(ctx.spec.dialogues[0]!.nodes[0]!.text).toBe("Survive 3 waves, then 6 more: 9 waves in all.");
    expect(ctx.issues.filter((i) => i.code === "text.wave_count")).toEqual([]);
    expect(ctx.issues.filter((i) => i.code === "quest.survive_waves" || i.code === "quest.survive_time")).toEqual([]);
  });

  it("reports survive stages that ask for more waves than the game runs", () => {
    const ctx = runStatic(waveGame((s) => {
      s.quests.push(make.quest({ id: "hold", title: "Hold the road", auto: true, stages: [survive(5), survive(5), survive(9)] }));
    }));
    const hits = ctx.issues.filter((i) => i.code === "quest.survive_waves");
    expect(hits.map((i) => i.path)).toEqual([
      `quests[${ctx.spec.quests.findIndex((q) => q.id === "hold")}].stages[1].objective.n`,
      `quests[${ctx.spec.quests.findIndex((q) => q.id === "hold")}].stages[2].objective.n`,
    ]);
  });
});

describe("defend targets (#9)", () => {
  it("warns when the target is not something enemies can damage", () => {
    const ctx = runStatic(waveGame((s) => {
      s.objects.push(make.object({ id: "lamp_switch", type: "switch", name: "Lamp Switch", region: "marsh_road", flag: "lamp_on" }));
      s.quests.push(make.quest({ id: "guard", title: "Guard the lamp", auto: true, stages: [{ text: "Protect the Lamp Switch", objective: { type: "defend", ref: "lamp_switch", n: 30 }, then: [] }] }));
    }));
    expect(ctx.issues.some((i) => i.code === "quest.defend_unthreatened" && i.severity === "warn")).toBe(true);
  });

  it("accepts a pylon in a game with enemies", () => {
    const ctx = runStatic(waveGame((s) => {
      s.objects.push(make.object({ id: "lamp_pylon", type: "pylon", name: "Lamp Pylon", region: "marsh_road" }));
      s.quests.push(make.quest({ id: "guard", title: "Guard the lamp", auto: true, stages: [{ text: "Protect the Lamp Pylon", objective: { type: "defend", ref: "lamp_pylon", n: 30 }, then: [] }] }));
    }));
    expect(ctx.issues.filter((i) => i.code === "quest.defend_unthreatened")).toEqual([]);
  });
});

describe("wave 1 against the starting weapon (#11)", () => {
  it("warns when wave 1 can only field shooters the melee start cannot answer", () => {
    const ctx = runStatic(waveGame((s) => { s.regions.find((x) => x.id === "marsh_road")!.enemies = [{ enemy: "paper_wraith", weight: 1 }]; }));
    expect(ctx.issues.some((i) => i.code === "fair.wave_outrange" && /paper_wraith/.test(i.message))).toBe(true);
  });

  it("is quiet when the mix has a close-range enemy for wave 1", () => {
    const ctx = runStatic(waveGame((s) => { s.regions.find((x) => x.id === "marsh_road")!.enemies = [{ enemy: "paper_wraith", weight: 3 }, { enemy: "mill_rat", weight: 1 }]; }));
    expect(ctx.issues.filter((i) => i.code === "fair.wave_outrange")).toEqual([]);
  });
});

describe("permadeath against the bot's run (#10)", () => {
  const run = (over: Partial<PlaytestRun["result"]>, regions: PlaytestRun["regions"] = {}): PlaytestRun => ({
    result: { seed: 1, skill: "mid", outcome: "won", seconds: 300, deaths: 0, kills: 10, damageTaken: 50, questsDone: [], regionsVisited: [], bossFights: {}, ...over },
    regions, trace: [], log: [], trials: 0, dodges: 0, ms: 0,
  });
  const perma = (): GameSpec => { const s = fixture("top_lanternfox"); s.lose.death = "permadeath"; return s; };

  it("warns when the mid-skill bot fell or nearly fell", () => {
    expect(permadeathIssues(perma(), run({ deaths: 1, outcome: "lost" })).map((i) => i.code)).toEqual(["playtest.permadeath_harsh"]);
    expect(permadeathIssues(perma(), run({}, { marsh_road: { seconds: 60, damage: 90, deaths: 0, maxHp: 100, entered: 1 } })).map((i) => i.code)).toEqual(["playtest.permadeath_harsh"]);
  });

  it("is quiet for an easy run, and for games that respawn", () => {
    expect(permadeathIssues(perma(), run({}, { marsh_road: { seconds: 60, damage: 20, deaths: 0, maxHp: 100, entered: 1 } }))).toEqual([]);
    expect(permadeathIssues(fixture("top_lanternfox"), run({ deaths: 2 }))).toEqual([]);
  });
});
