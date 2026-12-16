/**
 * The gate for one fault class (the study's first live revisions, 2026-12-14): a game made on the current
 * engine was told it "was made with an older version of the engine" and could take no addition, because what
 * the repair ladder or compile changed after the sections were written did not survive a rebuild. Every stored
 * bundle of the study's round B takes one request of each kind here, under fake models, and none may end at
 * the rebuild check.
 *
 * The playtests of the rebuilt game are replaced (the question here is whether the game reaches them, and an
 * open world's full verification takes minutes). GEN_REVISE_BUNDLES=1 also runs a plain difficulty request
 * with the real verification on every bundle.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { build, STORED_SETTLES, type RepairResult } from "../stages/repair";
import { decompile } from "../compile/decompile";
import { diffById, areasOfPath } from "./confine";
import { settleStored } from "./settle";
import { rebuildGate, runRevisionDetailed, sectionsOf } from "./run";
import { reviseSetup, triageOut, type EditAnswer } from "./testkit";
import { normalise } from "./triage";
import { isDirect } from "./direct";
import type { CheckBossFight } from "./confirm";

const dir = path.join(__dirname, "../../../../docs/study/2026-12-14-b/bundles");
const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const load = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { spec: unknown; balance?: Record<string, number> };
const SETTLE_LINES = new Set(STORED_SETTLES.map((x) => x.line));
const CLOSED = /add or remove things in this game|older version of the engine/;
const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

/** Verification replaced: the game as built, with one won playtest and no repair. */
const passes = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const out = build(run, sections).spec;
  return {
    spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
  } as unknown as RepairResult;
};

const wolf: Record<string, EditAnswer> = {
  revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf with frosted fur", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
};

describe("round B's stored games take every kind of request (no game ends at the rebuild check)", () => {
  expect(files.length).toBeGreaterThanOrEqual(6);
  for (const f of files) {
    const b = load(f);
    const spec: GameSpec = parseSpec(b.spec);
    const enemy = spec.enemies[0]!;
    const go = async (prompt: string, tri: Parameters<typeof reviseSetup>[2], edits: Record<string, EditAnswer> = {}) => {
      const s = reviseSetup(spec, prompt, tri, edits, { balance: b.balance ?? {} });
      return runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: passes as never, check: unmeasured, storedFails: async () => false });
    };

    describe(f, () => {
      it("the unedited rebuild, with what the stored game keeps, is the stored game", async () => {
        const gate = await rebuildGate({ seed: spec.meta.seed, axes: decompile(spec).axes }, spec, sectionsOf(spec));
        expect(gate.paths.filter(() => !gate.ok)).toEqual([]);
        expect(gate.ok).toBe(true);
      }, 120_000);

      it("text: a reworded goal", async () => {
        const r = await go("Reword the goal", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: `${spec.text.goal.replace(/\.$/, "")} now.` }], renames: [] }) });
        expect(r.output.reason ?? "").not.toMatch(CLOSED);
        expect(r.output.outcome).not.toBe("unsupported");
      }, 240_000);

      it("difficulty, read as the live reader read it (difficulty and the enemies themselves), is a direct edit", () => {
        // Dials are direct edits (dials.test.ts): it never reaches the rebuild check, and noticing is named as missing.
        const t = normalise(triageOut({ areas: ["balance", "enemies"], concerns: [enemy.id], balance: [{ target: "enemy", ref: enemy.id, direction: "harder", amount: "a_little" }] }), spec, `Make ${enemy.name} tougher and quicker to notice me`);
        expect(isDirect(t)).toBe(true);
        expect(t.missing).toEqual(["how quickly enemies notice you"]);
      });

      it("add: a new enemy, and nothing else in the game moves", async () => {
        const r = await go("Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), wolf);
        expect(r.output.reason ?? "").not.toMatch(CLOSED);
        expect(r.output.outcome).not.toBe("unsupported");
        expect(r.debug.engine).toBeUndefined();
        expect(r.output.outcome).toBe("published");
        {
          const after = r.output.bundle!.spec;
          expect(after.enemies.some((e) => e.id === "frost_wolf")).toBe(true);
          // Everything the ladder or compile had changed in the stored game is still as stored, except what the
          // settles of the stored game's own compile-settled conditions wrote (settle.ts), each named in the change list.
          const settled = await settleStored(spec);
          const wrote = new Set(settled.paths);
          const moved = diffById(spec, after).map((d) => d.path).filter((p) => areasOfPath(p) !== "any" && !wrote.has(p) && !/^enemies\{frost_wolf\}/.test(p) && !/^regions\{[^}]+\}\.(enemies|waves)/.test(p));
          expect(moved).toEqual([]);
          expect(r.output.changes.filter((l) => SETTLE_LINES.has(l))).toEqual(settled.lines);
        }
      }, 240_000);

      it("remove: a request to take something out reaches the rewrite", async () => {
        const r = await go(`Remove ${enemy.name}`, triageOut({ areas: ["enemies"] }));
        expect(r.output.reason ?? "").not.toMatch(CLOSED);
        expect(r.output.outcome).not.toBe("unsupported");
        expect(r.debug.engine).toBeUndefined();
      }, 240_000);

      it.runIf(process.env.GEN_REVISE_BUNDLES === "1")("difficulty alone, with the real verification", async () => {
        const s = reviseSetup(spec, `Make ${enemy.name} easier`, triageOut({ areas: ["balance"], balance: [{ target: "enemy", ref: enemy.id, direction: "easier", amount: "a_little" }] }), {}, { balance: b.balance ?? {} });
        const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
        expect(r.debug.path).toBe("direct");
        expect(r.output.reason ?? "").not.toMatch(CLOSED);
        expect(["published", "unproven", "unchanged"]).toContain(r.output.outcome);
      }, 1_200_000);
    });
  }
});
