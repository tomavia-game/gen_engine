/**
 * One life (#222, study 2026-12-16, paper-fox): in a permadeath game the human verdict is about the whole run. The
 * stored game shipped although its average profile lost the run in the Ink Study (one fall, which the "balanced"
 * region limit of one fall let pass) and the ladder softened a boss nobody struggled with. Now a single fall outside
 * a boss fight is too many: that place's enemies are eased, the whole run is played again, and a run that still does
 * not finish is not shipped as proven (human.run_lost, an error). Also #235 (oasis-keepers): the waves of a boss's
 * arena that are too hard for the relaxed newcomer are eased, not only the boss.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type VerifyReport } from "@gen/spec";
import { verify } from "../../pipeline";

const stored = (name: string) => JSON.parse(readFileSync(new URL(`../../../../../docs/study/2026-12-16/data/${name}/bundle.json`, import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
const codes = (r: VerifyReport) => r.issues.map((i) => i.code);

describe("one life: the run, not the boss (#222)", () => {
  it("paper-fox: the run lost in the Ink Study eases the Ink Study's enemies and is played again; still lost, it is not shipped as proven; the boss is untouched", async () => {
    const raw = stored("paper-fox");
    const spec = parseSpec(raw.spec);
    expect(spec.lose.death).toBe("permadeath");
    const { report } = await verify(spec);
    const ink = report.human!.regions.find((r) => r.id === "ink_study")!;
    // One fall in one life is too many.
    expect(ink.falls).toBe(1);
    expect(ink.verdict).toBe("hard");
    // Played again with the Ink Study eased once, the run either finishes (human.run_eased, verdict ok) or does not
    // (human.run_lost, an error: not shipped as proven; on the integration tree of 16 December it does not). Never both,
    // and never a warning that lets it ship.
    const eased = codes(report).includes("human.run_eased");
    expect(eased).not.toBe(codes(report).includes("human.run_lost"));
    // As the tree plays it today (deterministic): still lost.
    expect(eased).toBe(false);
    expect(codes(report)).not.toContain("human.stuck");
    for (const e of spec.regions.find((r) => r.id === "ink_study")!.enemies) expect(report.balance[`${e.enemy}.damage`] ?? 1, e.enemy).toBeLessThan(1);
    // The Shredder, beaten on the first try, keeps its numbers.
    expect(Object.keys(report.balance).filter((k) => k.startsWith("the_shredder."))).toEqual([]);
    if (eased) {
      expect(report.human!.verdict).toBe("ok");
      expect(report.human!.line).not.toMatch(/lost the game/);
    } else {
      expect(report.issues.find((i) => i.code === "human.run_lost")!.severity).toBe("error");
      expect(report.human!.verdict).toBe("hard");
      // The replay is on the report.
      expect(report.playtests.filter((p) => p.profile === "average").length).toBe(2);
    }
  }, 600_000);
});

describe("waves in a boss's arena (#235)", () => {
  it("oasis-keepers: waves too hard for the relaxed newcomer are eased in the boss's arena too", async () => {
    const raw = stored("oasis-keepers");
    const spec = parseSpec(raw.spec);
    const { report } = await verify(spec);
    const waves = report.issues.find((i) => i.code === "human.waves_hard")!;
    expect(waves.message).toContain("Its enemies' damage is now");
    const region = spec.regions.find((r) => r.id === "signal_tower_dunes")!;
    expect(region.boss).toBeTruthy();
    // The arena's own enemies are eased; what Simoom summons is its fight's (never eased here, #260).
    const summons = new Set(spec.bosses.find((b) => b.id === region.boss)!.phases.flatMap((p) => p.attacks.map((a) => a.minion)).filter(Boolean));
    for (const e of region.enemies.filter((x) => !summons.has(x.enemy))) expect(report.balance[`${e.enemy}.damage`] ?? 1, e.enemy).toBeLessThan(1);
    for (const m of summons) expect(report.balance[`${m}.damage`] ?? 1, m).toBe(1);
    // Never harder: no key above what the stored game shipped, the boss's own included.
    for (const [k, v] of Object.entries(report.balance)) if (k in raw.balance) expect(v, k).toBeLessThanOrEqual(raw.balance[k]!);
  }, 600_000);
});
