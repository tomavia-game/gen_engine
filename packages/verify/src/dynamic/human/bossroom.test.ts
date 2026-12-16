/**
 * #260 (study 2026-12-16, sunken-library): the rooms on the way to a boss inside the boss's own region were never
 * judged for the test player (the region holds a boss, so the stage skipped it), and the Blot Cellar's guarded rooms
 * shipped in a "balanced" game. Now they are judged like any other place: falls outside the boss fight against the
 * difficulty's limit, the region's own enemies eased when too many (never the boss's keys or its summons).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";

const raw = JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-16/data/sunken-library/bundle.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };

describe("the rooms of a boss's region (#260)", () => {
  it("sunken-library: the Blot Cellar is judged for the average profile, and its own enemies only are eased", async () => {
    const spec = parseSpec(raw.spec);
    const cellar = spec.regions.find((r) => r.id === "blot_cellar")!;
    expect(cellar.boss).toBe("the_great_blot");
    const { report } = await verify(spec);
    const judged = report.human!.regions.find((r) => r.id === "blot_cellar");
    expect(judged, JSON.stringify(report.human!.regions)).toBeDefined();
    // The guarded rooms cost the average profile falls well past the balanced limit (9 on the spec seed).
    expect(judged!.falls).toBeGreaterThan(1);
    expect(judged!.verdict).toBe("hard");
    {
      const said = report.issues.find((i) => i.code === "human.region_hard" && i.path === `regions[${spec.regions.indexOf(cellar)}]`)!;
      expect(said.message).toContain("outside its boss fight");
      for (const e of cellar.enemies) expect(report.balance[`${e.enemy}.damage`] ?? 1, e.enemy).toBeLessThan(1);
    }
    // The boss keeps the numbers its fights were steered to: no key of its own is eased for the rooms.
    expect(report.issues.find((i) => i.code === "human.region_hard")!.message).not.toContain("the_great_blot");
    // Never the boss's own numbers above what it shipped with, and never harder than stored anywhere.
    for (const [k, v] of Object.entries(report.balance)) if (k in raw.balance) expect(v, k).toBeLessThanOrEqual(raw.balance[k]!);
  }, 600_000);
});
