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
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won" } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: spec.regions.length },
  };
};

/** The game as published (its art resolved), and the revision that retunes one enemy. */
async function retune(spec: GameSpec, enemy: string, verify?: typeof staticVerify) {
  const s = reviseSetup(spec, `Make the ${enemy} tougher`, triageOut({ areas: ["balance"], balance: [{ target: "enemy", ref: enemy, direction: "harder", amount: "a_little" }] }));
  const art = await reviseAssets(runFor(s), s.input.bundle, spec);
  const before: GameBundle = { ...s.input.bundle, spec: art.spec, assets: art.resolved };
  s.input.bundle = structuredClone(before);
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, ...(verify ? { verify } : {}) });
  // The same game rebuilt with no change at all (decompile -> build): what drifts without any request.
  const run = runFor(s);
  const noop = build(run, sectionsOf(before.spec)).spec;
  return { r, before, noop };
}

const CASES = [["side_emberwake", "rime_boar", undefined], ["open_sundered_vale", "ash_hound", staticVerify]] as const;

describe("a revision changes only what it was asked to", () => {
  for (const [name, enemy, verify] of CASES) {
    it(`${name}: retuning ${enemy} changes that enemy and what a no-op rebuild changes, nothing else`, async () => {
      const { r, before, noop } = await retune(FIXTURES[name]!, enemy, verify);
      expect(r.output.outcome).toBe("published");
      const after = r.output.bundle!.spec;
      const i = before.spec.enemies.findIndex((e) => e.id === enemy);
      const paths = diffPaths(before.spec, after);
      expect(paths.filter((p) => p.startsWith(`enemies[${i}].`))).toEqual(expect.arrayContaining([`enemies[${i}].toughness`]));
      const drift = new Set(diffPaths(before.spec, noop));
      const outside = paths.filter((p) => !p.startsWith(`enemies[${i}].`) && !drift.has(p));
      expect(outside).toEqual([]);
    });

    // Untouched things keep their art. Fails while revise/assets.ts is the placeholder that resolves every slot again
    // (W2 fills it); turn `it.fails` into `it` then.
    it.fails(`${name}: every slot of an untouched thing keeps its art (waits for revise/assets.ts)`, async () => {
      const { r, before } = await retune(FIXTURES[name]!, enemy, verify);
      const slots = r.output.bundle!.assets.slots;
      const lost = Object.entries(before.assets.slots).filter(([k, v]) => !k.includes(enemy) && JSON.stringify(slots[k]) !== JSON.stringify(v)).map(([k]) => k);
      if (lost.length) console.log(`${name}: art changed for ${lost.join(", ")}`);
      expect(lost).toEqual([]);
    });

    // Strict form of row 3.2: fails today because decompile -> build drifts on untouched parts (listed in the stream
    // E report; revise/pin.ts and the round-trip fixes of W2 address it). Turn `it.fails` into `it` once they land.
    it.fails(`${name}: strictly, only ${enemy} differs (waits for the round-trip fixes)`, async () => {
      const { r, before } = await retune(FIXTURES[name]!, enemy, verify);
      const i = before.spec.enemies.findIndex((e) => e.id === enemy);
      const outside = diffPaths(before.spec, r.output.bundle!.spec).filter((p) => !p.startsWith(`enemies[${i}].`));
      if (outside.length) console.log(`${name}: drift outside enemies[${i}]: ${outside.join(", ")}`);
      expect(outside).toEqual([]);
    });
  }
});
