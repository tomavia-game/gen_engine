/**
 * Nothing the request did not touch is regenerated (acceptance matrix row 3.2): after a
 * published revision that changes one thing, the spec paths that differ from the game
 * before are confined to that thing, and untouched things keep their art.
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle, GameSpec } from "@gen/spec";
import { runRevisionDetailed, sectionsOf } from "./run";
import { reviseSetup, runFor, triageOut } from "./testkit";
import { reviseAssets } from "./assets";
import { carryOver, pinText } from "./pin";
import { build, type RepairResult } from "../stages/repair";

vi.setConfig({ testTimeout: 240_000 });

/** Every leaf path where two JSON values differ. */
export function diffPaths(a: unknown, b: unknown, p = ""): string[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) {
    const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
    return [...keys].flatMap((k) => diffPaths((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], Array.isArray(a) ? `${p}[${k}]` : p ? `${p}.${k}` : k));
  }
  return [p];
}

const staticVerify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const spec = build(run, sections).spec;
  return {
    spec, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: spec.quests.map((q) => q.id), regionsVisited: spec.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: spec.regions.length },
  };
};

/** A fixture after one build, as a published game is: decompile, build with its text pinned, carry over. */
function settle(fixture: GameSpec): GameSpec {
  const s = reviseSetup(fixture, "", null);
  const run = runFor(s);
  const sec = sectionsOf(fixture);
  return carryOver(fixture, build(run, pinText(fixture, sec, build(run, sec).spec)).spec);
}

/** The game as published (its art resolved), and the revision that retunes one enemy. */
async function retune(spec: GameSpec, enemy: string, verify?: typeof staticVerify) {
  // The hand-written fixtures settle what compile owns in one build (revise/roundtrip.test.ts): start from that.
  spec = settle(spec);
  const s = reviseSetup(spec, `Make the ${enemy} tougher`, triageOut({ areas: ["balance"], balance: [{ target: "enemy", ref: enemy, direction: "harder", amount: "a_little" }] }));
  const art = await reviseAssets(runFor(s), s.input.bundle, spec);
  const before: GameBundle = { ...s.input.bundle, spec: art.spec, assets: art.resolved };
  s.input.bundle = structuredClone(before);
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, ...(verify ? { verify } : {}) });
  return { r, before };
}

const CASES = [["side_emberwake", "rime_boar", undefined], ["open_sundered_vale", "ash_hound", staticVerify]] as const;

describe("a revision changes only what it was asked to", () => {
  for (const [name, enemy, verify] of CASES) {
    it(`${name}: retuning ${enemy} changes that enemy and nothing else, and untouched things keep their art`, async () => {
      const { r, before } = await retune(FIXTURES[name]!, enemy, verify);
      expect(r.output.outcome).toBe("published");
      const i = before.spec.enemies.findIndex((e) => e.id === enemy);
      const paths = diffPaths(before.spec, r.output.bundle!.spec);
      expect(paths).toEqual(expect.arrayContaining([`enemies[${i}].toughness`]));
      expect(paths.filter((p) => !p.startsWith(`enemies[${i}].`))).toEqual([]);
      const slots = r.output.bundle!.assets.slots;
      const lost = Object.entries(before.assets.slots).filter(([k, v]) => !k.includes(enemy) && JSON.stringify(slots[k]) !== JSON.stringify(v)).map(([k]) => k);
      expect(lost).toEqual([]);
    });
  }
});
