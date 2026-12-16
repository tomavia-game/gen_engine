/**
 * Study issue #116 (Straw Sentinel): "bigger and bigger waves" of 3 to 7 enemies, cleared in a third of their time
 * without a scratch. Nothing measured a waves game's density: the wave region also holds the boss, which the region
 * checks leave out, and the mid-bot balance only scales fights. The human stage now judges the late waves with the
 * difficulty's profile.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN_WAVES, parseSpec, type Difficulty } from "@gen/spec";
import { verify } from "../../pipeline";
import type { WaveStat } from "../bot";
import { easeWaves, judgeWaves, waveIssues } from "./waves";

const pumpkin = () => parseSpec(JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json", import.meta.url), "utf8")).spec);

const wave = (n: number, seconds: number, hpLostPct: number, falls = 0, size = 4): WaveStat => ({
  region: "pumpkin_field", n, of: 9, size, limit: 35, seconds, hpLostPct, falls, cleared: seconds < 35, start: n * 100, dmg0: 0, deaths0: 0,
});
/** The practised profile's waves on the study bundle (tough, the bundle's seed). */
const practised = [wave(1, 7.5, 0, 0, 3), wave(2, 35, 0), wave(3, 15.7, 0), wave(4, 31.6, 0, 0, 5), wave(5, 15.7, 0, 0, 5), wave(6, 14, 0, 0, 6), wave(7, 7.3, 0, 0, 6)];

describe("waves judged with the difficulty's profile (#116)", () => {
  it("are thin when the late waves are quick and harmless for the difficulty", () => {
    const at = (d: Difficulty) => judgeWaves(practised, d)[0]!;
    expect(at("tough")).toMatchObject({ region: "pumpkin_field", met: 7, clear: 0.4, hpLost: 0, falls: 0, verdict: "thin" });
    // The same waves are fine for a newcomer: a relaxed game may be cleared quickly.
    expect(at("relaxed").verdict).toBe("ok");
    expect(at("standard").verdict).toBe(0.4 < HUMAN_WAVES.standard.clear[0] ? "thin" : "ok");
  });

  it("are not thin when they hurt, even when quick", () => {
    expect(judgeWaves(practised.map((w) => ({ ...w, hpLostPct: 20 })), "tough")[0]!.verdict).toBe("ok");
  });

  it("are too hard with falls or heavy losses, and the wave enemies' damage is eased once", () => {
    const hard = practised.map((w, i) => ({ ...w, hpLostPct: 70, falls: i === 6 ? 2 : 0 }));
    const r = judgeWaves(hard, "standard")[0]!;
    expect(r.verdict).toBe("hard");
    const spec = pumpkin();
    const ease = easeWaves(spec, r, "standard", { "field_rat.damage": 0.5 }, 0.35);
    // The region's own enemies, never what its boss summons (#260): those go by `<boss>.minions`.
    const summons = new Set(spec.bosses.find((b) => b.id === spec.regions[0]!.boss)?.phases.flatMap((p) => p.attacks.map((a) => a.minion)).filter(Boolean) ?? []);
    expect(Object.keys(ease).sort()).toEqual(spec.regions[0]!.enemies.filter((e) => !summons.has(e.enemy)).map((e) => `${e.enemy}.damage`).sort());
    expect(summons.has("field_rat")).toBe(true);
    expect(ease["field_rat.damage"]).toBeUndefined();
    for (const v of Object.values(ease)) expect(v).toBeLessThan(1);
    const issues = waveIssues(spec, [r], "standard", "average", { pumpkin_field: ease });
    expect(issues).toMatchObject([{ code: "human.waves_hard", severity: "warn", path: "regions[0].waves" }]);
    expect(issues[0]!.message).toMatch(/fell 2 times/);
  });

  it("leaves out a region with fewer than two waves met", () => {
    expect(judgeWaves([wave(1, 5, 0)], "tough")).toEqual([]);
  });
});

describe("Straw Sentinel verified (#116)", () => {
  it("is reported thin at tough and not at relaxed; nothing measured it before", async () => {
    const found = async (difficulty: Difficulty) => {
      const s = pumpkin();
      s.meta.difficulty = difficulty;
      const { report } = await verify(s);
      expect(report.human, `${difficulty}: ${report.issues.filter((i) => i.severity === "error").map((i) => i.code).join(", ")}`).toBeDefined();
      return report.issues.filter((i) => i.code.startsWith("human.waves"));
    };
    const tough = await found("tough");
    expect(tough.map((i) => `${i.code}:${i.path}`)).toEqual(["human.waves_thin:regions[0].waves"]);
    expect(tough[0]!.message).toMatch(/practised profile met \d of its 9 waves \(3, 4/);
    expect(await found("relaxed")).toEqual([]);
  }, 180_000);
});
