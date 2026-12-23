import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";
import { balanceRegions } from "../balance";

const raw = JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-16/data/sunken-library/bundle.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };

describe("the rooms of a boss's region (#260)", () => {
  it("sunken-library: the Blot Cellar is judged for the average profile, and its own enemies only are eased", async () => {
    const spec = parseSpec(raw.spec);
    const cellar = spec.regions.find((r) => r.id === "blot_cellar")!;
    expect(cellar.boss).toBe("the_great_blot");
    const { report } = await verify(spec);
    const judged = report.human!.regions.find((r) => r.id === "blot_cellar");
    expect(judged, JSON.stringify(report.human!.regions)).toBeDefined();
    expect(judged!.falls).toBeGreaterThan(1);
    expect(judged!.verdict).toBe("hard");
    {
      const said = report.issues.find((i) => i.code === "human.region_hard" && i.path === `regions[${spec.regions.indexOf(cellar)}]`)!;
      expect(said.message).toContain("outside its boss fight");
      for (const e of cellar.enemies) expect(report.balance[`${e.enemy}.damage`] ?? 1, e.enemy).toBeLessThan(1);
    }
    expect(report.issues.find((i) => i.code === "human.region_hard")!.message).not.toContain("the_great_blot");
    for (const [k, v] of Object.entries(report.balance)) if (k in raw.balance) expect(v, k).toBeLessThanOrEqual(raw.balance[k]!);
  }, 600_000);
});

describe("the mid bot's balance: the rooms of a boss's region (#260)", () => {
  const spec = parseSpec(raw.spec);
  const cellar = spec.regions.find((r) => r.id === "blot_cellar")!;
  const run = (deaths: number, attempts: number, won: boolean) => ({
    result: { bossFights: { the_great_blot: { won, seconds: 60, hpLostPct: 50, attempts } } },
    regions: { blot_cellar: { seconds: 200, damage: 500, deaths, maxHp: 100, entered: 1 } },
  }) as unknown as Parameters<typeof balanceRegions>[1];
  it("eases the region's own enemies for falls outside the fight, never for the fight's own", () => {
    const out = balanceRegions(spec, run(6, 3, true));
    for (const e of cellar.enemies) expect(out[`${e.enemy}.damage`], e.enemy).toBe(0.35);
    expect(Object.keys(out).some((k) => k.startsWith("the_great_blot."))).toBe(false);
  });
  it("a region whose only falls were in the fight, or whose rooms were easy, is left as it is (never made harder)", () => {
    expect(balanceRegions(spec, run(2, 3, true))).toEqual({});
    expect(balanceRegions(spec, run(3, 3, false))).toEqual({});
    const easy = { ...run(0, 1, true), regions: { blot_cellar: { seconds: 200, damage: 0, deaths: 0, maxHp: 100, entered: 1 } } } as unknown as Parameters<typeof balanceRegions>[1];
    expect(balanceRegions(spec, easy)).toEqual({});
  });
});
