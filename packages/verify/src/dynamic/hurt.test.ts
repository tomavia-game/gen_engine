import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HAZARD_EASE, HUMAN, parseSpec, type GameSpec } from "@gen/spec";
import { verify } from "../pipeline";
import { balanceRegions } from "./balance";
import { humanLine } from "./human/stage";
import { easeHazards, type Fall, type RegionHurt } from "./hurt";

const study = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`../../../../docs/study/2026-12-23/data/${slug}/bundle.json`, import.meta.url), "utf8")).spec);

const spikes = (n: number): Fall[] => Array.from({ length: n }, () => ({ enemies: 0, by: {}, hazard: "spikes", fight: false }));
const region = (deaths: number, damage: number, hurt: RegionHurt, seconds = 60) => ({ seconds, damage, deaths, maxHp: 100, entered: 1, hurt });
const run = (regions: Record<string, unknown>) => ({ result: { bossFights: {} }, regions }) as unknown as Parameters<typeof balanceRegions>[1];
const none = (): RegionHurt => ({ enemies: {}, hazards: {}, boss: 0, other: 0, falls: [] });

describe("what caused the falls is what gets eased (#301)", () => {
  const spec = study("ronin-bridge");

  it("a place whose every fall was on spikes leaves its enemies' numbers alone", () => {
    expect(balanceRegions(spec, run({ maple_pass: region(4, 420, { ...none(), hazards: { spikes: 420 }, falls: spikes(4) }) }))).toEqual({});
  });

  it("eases only the enemies that did the damage", () => {
    const falls: Fall[] = [{ enemies: 1, by: { bandit_archer: 100 }, fight: false }, ...spikes(2)];
    const out = balanceRegions(spec, run({ maple_pass: region(3, 330, { ...none(), enemies: { bandit_archer: 110, leaf_ambusher: 5 }, hazards: { spikes: 215 }, falls }) }));
    expect(out).toEqual({ "bandit_archer.damage": 0.5 });
  });

  it("an enemy of a place that spikes made costly is not made harder for being harmless elsewhere", () => {
    const quiet = structuredClone(spec);
    quiet.regions.find((r) => r.id === "kaede_village")!.enemies = [{ enemy: "bandit_archer", weight: 1 }];
    const calm = region(0, 0, none());
    expect(balanceRegions(quiet, run({ kaede_village: calm }))).toEqual({ "bandit_archer.damage": 1.25 });
    expect(balanceRegions(quiet, run({ kaede_village: calm, maple_pass: region(2, 200, { ...none(), hazards: { spikes: 200 }, falls: spikes(2) }) }))).toEqual({});
  });

  it("the creator's line names what the falls were on", () => {
    const line = (hazards: { spikes?: number; pits?: number }) => humanLine(spec, "standard", HUMAN.average, [], 5, "unproven", "", [], [], [], [{ id: "maple_pass", falls: 3, verdict: "hard", hazards }]);
    expect(line({ spikes: 3 })).toContain("fell 3 times on spikes in Maple Pass");
    expect(line({ spikes: 1, pits: 1 })).toContain("fell 3 times (1 on spikes and 1 into pits) in Maple Pass");
    expect(line({})).toContain("fell 3 times in Maple Pass");
  });

  it.each([["pharaoh-tiles", "jackal_statue"], ["museum-night", "night_guard"]])("%s: its falls are on spikes, so %s keeps its number", async (slug, enemy) => {
    const spec = study(slug);
    for (const c of spec.dialogues.flatMap((d) => d.nodes.flatMap((n) => n.choices))) if (c.next === "ines_keep") c.do.push({ do: "win", ref: "", n: 0, at: "", text: "You kept the painting." });
    const { report } = await verify(spec);
    expect(report.balance[`${enemy}.damage`] ?? 1).toBeGreaterThanOrEqual(1);
    for (const r of report.human!.regions) if (r.verdict === "hard") expect(Object.values(r.hazards ?? {}).reduce((x, y) => x + y, 0), r.id).toBe(r.falls);
    for (const i of report.issues) if (i.code === "human.region_hard") expect(i.message).toContain("its enemies keep their numbers");
  }, 300_000);

  it("ronin-bridge: the falls to enemies still ease the enemies that dealt them", async () => {
    const { report } = await verify(study("ronin-bridge"));
    expect(report.balance["shield_bearer.damage"]).toBeLessThan(1);
    expect(report.balance["spear_rusher.damage"]).toBeUndefined();
  }, 300_000);
});

describe("falls on hazards ease the hazards from simulation version 4 (#301)", () => {
  const key = HAZARD_EASE.key;
  const at = (sim: number, difficulty: "relaxed" | "standard" | "tough" = "tough", one = false): GameSpec => {
    const s = structuredClone(study("ronin-bridge"));
    s.meta.sim = sim;
    s.meta.difficulty = difficulty;
    if (one) s.lose.death = "permadeath";
    return s;
  };
  const fell = (n: number, fight = false) => run({ maple_pass: region(n, 100 * n, { ...none(), hazards: { spikes: 100 * n }, falls: spikes(n).map((f) => ({ ...f, fight })) }) });

  it("lowers the hazards and no enemy, once the falls are more than the difficulty allows", () => {
    expect(balanceRegions(at(4), fell(2))).toEqual({});
    expect(balanceRegions(at(4), fell(3))).toEqual({ [key]: 0.5 });
    expect(balanceRegions(at(4, "relaxed"), fell(1))).toEqual({ [key]: 0.67 });
    expect(balanceRegions(at(4, "tough", true), fell(1))).toEqual({ [key]: 0.5 });
    expect(balanceRegions(at(3), fell(9))).toEqual({});
  });

  it("leaves falls inside a boss fight to the fight", () => {
    expect(balanceRegions(at(4), fell(5, true))).toEqual({});
  });

  it("never raises the number and never goes under its floor", () => {
    expect(easeHazards(at(4), 9, { spikes: 9 }, 1)).toBe(HAZARD_EASE.floor);
    expect(easeHazards(at(4), 9, { spikes: 9 }, HAZARD_EASE.floor)).toBe(HAZARD_EASE.floor);
    expect(easeHazards(at(4), 0, {}, 0.7)).toBe(0.7);
    expect(easeHazards(at(4), 5, {}, 0.7)).toBe(0.7);
  });

  it.each([["pharaoh-tiles", "jackal_statue"], ["museum-night", "night_guard"]])("%s at version 4: nobody falls on spikes any more, so neither the hazards nor %s is eased", async (slug, enemy) => {
    const spec = study(slug);
    spec.meta.sim = 4;
    for (const c of spec.dialogues.flatMap((d) => d.nodes.flatMap((n) => n.choices))) if (c.next === "ines_keep") c.do.push({ do: "win", ref: "", n: 0, at: "", text: "You kept the painting." });
    const { report } = await verify(spec);
    expect(report.human!.regions.every((r) => r.falls === 0)).toBe(true);
    expect(report.balance[key]).toBeUndefined();
    expect(report.balance[`${enemy}.damage`] ?? 1).toBeGreaterThanOrEqual(1);
  }, 300_000);

  it("flooded-mine, world seed 15838: the one life lost to a pit is lost for good at version 3 and won at version 4", async () => {
    const played = async (sim: number) => {
      const spec = parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-17/bundles/flooded-mine.json", import.meta.url), "utf8")).spec);
      spec.meta.sim = sim;
      spec.meta.seed = 15838;
      return (await verify(spec)).report;
    };
    const before = await played(3);
    expect(before.balance).toEqual({});
    expect(before.issues.some((i) => i.code === "balance.failed")).toBe(true);
    const now = await played(4);
    expect(now.balance).toEqual({ [key]: 0.5 });
    expect(now.playtests.at(-1)!.outcome).toBe("won");
    expect(now.issues.some((i) => i.code === "balance.failed")).toBe(false);
  }, 300_000);
});
