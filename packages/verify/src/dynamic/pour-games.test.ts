import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "..";
import { FIRE_SEASON, LOW_WATER } from "./pour-games";

describe("two whole games that need what the player throws", () => {
  for (const [name, written, combo] of [["Low Water", LOW_WATER, "flood_and_charge"], ["Fire Season", FIRE_SEASON, "long_fuse"]] as const)
    it(`${name}: the bots win it, solve every chamber on the way and cannot do it without`, async () => {
      const { report } = await verify(parseSpec(written), { seeds: [1, 2] });
      if (process.env.POUR_LOG) (await import("node:fs")).appendFileSync(process.env.POUR_LOG, `${JSON.stringify({ issues: report.issues.map((i) => `${i.severity} ${i.code} ${i.message}`), signature: report.signature, plays: report.playtests.map((p) => [p.seed, p.outcome, p.seconds, p.deaths, p.stuck]) }, null, 1)}\n`);
      expect(report.issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
      expect(report.playtests.length).toBeGreaterThan(1);
      for (const p of report.playtests) expect(p.outcome).toBe("won");
      expect(report.signature).toMatchObject({ finale: true, without: "blocked", regions: 3 });
      expect(report.signature!.passed).toBe(report.signature!.sites);
      expect(combo.length).toBeGreaterThan(0);
    }, 600_000);
});
