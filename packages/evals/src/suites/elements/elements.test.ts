import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { behaviorElementById } from "@gen/design";
import type { GameSpec, VerifyReport } from "@gen/spec";
import { compile } from "@gen/pipeline/compile/compile";
import { runSuite } from "../../runner";
import { findSubject } from "../../subjects";
import type { Roots } from "../../store";
import { elementsGames } from "./games";
import { dryReply, makeSuite, request, suite, type VerifyFn } from "./index";
import { scorePicks, withoutPicks } from "./score";

const roots = (): Roots => {
  const results = mkdtempSync(path.join(tmpdir(), "evals-elements-"));
  return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
};

/** A verifier that passes a game unless it carries a library behaviour, and counts its calls. */
function stubVerify(failWithPicks: boolean): VerifyFn & { calls: number } {
  const f = (async (spec: GameSpec) => {
    f.calls++;
    const ok = !(failWithPicks && spec.behaviors.length > 0);
    return { spec, report: { ok, issues: ok ? [] : [{ code: "softlock", severity: "error", message: "stuck", fixed: false }], playtests: [{ outcome: ok ? "won" : "stuck" }] } as unknown as VerifyReport };
  }) as VerifyFn & { calls: number };
  f.calls = 0;
  return f;
}

describe("elements games and request", () => {
  it("has four games, each offered library elements, and a dry answer with one valid pick", () => {
    const games = elementsGames();
    expect(games.map((g) => g.id)).toEqual(["side_emberwake", "top_lanternfox", "stored_fox_courier", "stored_lighthouse_cat"]);
    for (const g of games) {
      const r = request(g);
      expect(r.offered.length, g.id).toBeGreaterThan(0);
      for (const id of r.offered) expect(behaviorElementById(id)).toBeTruthy();
      const d = dryReply(g);
      expect(d.behaviors).toHaveLength(1);
      expect(r.offered).toContain(d.behaviors[0]!.id);
    }
  });
});

describe("elements metrics", () => {
  const g = elementsGames()[0]!;
  const base = g.dryEncounters;
  const plain = compile({ seed: 7, axes: g.axes, ...g.sections, encounters: base, elements: true }).spec;
  const good = dryReply(g).behaviors[0]!;
  const wrongArch = plain.enemies.find((e) => !behaviorElementById(good.id)!.archetypes.includes(e.archetype))!;

  it("scores valid picks, archetype fit and what compile kept", () => {
    const reply = { ...base, behaviors: [good, { id: "made_up_element", enemy: plain.enemies[0]!.id, states: [] }, { ...good, enemy: wrongArch.id }] };
    const picked = compile({ seed: 7, axes: g.axes, ...g.sections, encounters: reply, elements: true });
    const s = scorePicks(reply, picked.spec, plain, g.axes.view);
    expect(s.picks).toBe(3);
    expect(s.validPicks).toBeCloseTo(2 / 3);
    expect(s.archetypeFit).toBeCloseTo(1 / 3);
    expect(s.kept).toBe(1);
    expect(s.picksKept).toBeCloseTo(1 / 3);
    expect(picked.repairs.filter((r) => r.startsWith("behaviour ")).length).toBe(2);
  });

  it("reports no shares without picks and removes only picks for the control", () => {
    const custom = { id: "own", enemy: plain.enemies[0]!.id, states: [{ id: "a", enter: [], tick: [], every: 1, transitions: [] }] };
    const reply = { ...base, behaviors: [custom, good] };
    expect(withoutPicks(reply).behaviors).toEqual([custom]);
    const s = scorePicks(withoutPicks(reply), plain, plain, g.axes.view);
    expect(s).toEqual({ picks: 0, customBehaviors: 1, kept: 0 });
  });
});

describe("elements suite", () => {
  const opts = { dry: true, reps: 1, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234" };

  it("runs every game in a dry run with a stubbed verifier, the same twice", async () => {
    const a = await runSuite(makeSuite({ verify: stubVerify(false) }), findSubject("gpt-6-luna"), { ...opts, roots: roots() });
    const b = await runSuite(makeSuite({ verify: stubVerify(false) }), findSubject("gpt-6-luna"), { ...opts, roots: roots() });
    expect(readFileSync(a.file, "utf8")).toBe(readFileSync(b.file, "utf8"));
    expect(a.run.items).toHaveLength(4);
    for (const it of a.run.items) {
      expect(it.ok, it.item).toBe(true);
      expect(it.metrics).toMatchObject({ picks: 1, validPicks: 1, archetypeFit: 1, picksKept: 1, verified: 1, controlVerified: 1, unproven: 0, picksProven: 1, schemaValid: 1 });
    }
  }, 60_000);

  it("counts a game the picks broke as unproven, verifying the control too", async () => {
    const verify = stubVerify(true);
    const { run } = await runSuite(makeSuite({ verify }), findSubject("gpt-6-luna"), { ...opts, roots: roots(), items: ["top_lanternfox"] });
    expect(run.items[0]!.metrics).toMatchObject({ verified: 0, controlVerified: 1, unproven: 1, picksProven: 0 });
    expect(run.items[0]!.tallies?.verifyErrors).toEqual({ softlock: 1 });
    expect(verify.calls).toBe(2);
  });

  it("reports a model failure as a failed item with validity 0", async () => {
    const s = makeSuite({ verify: stubVerify(false) });
    const { run } = await runSuite({ ...s, run: (ctx, item, rep) => s.run({ ...ctx, models: (meter) => ({ ...ctx.models(meter, {}), json: async () => { throw new Error("invalid JSON") } }) }, item, rep) }, findSubject("gpt-6-luna"), { ...opts, roots: roots(), items: ["side_emberwake"] });
    expect(run.items[0]).toMatchObject({ ok: false, error: "model failed: invalid JSON", metrics: { validPicks: 0, verified: 0, schemaValid: 0 } });
  });

  it("verifies a fixture with the real verifier and its playtests", async () => {
    const { run } = await runSuite(suite, findSubject("gpt-6-luna"), { ...opts, roots: roots(), items: ["side_emberwake"] });
    const it0 = run.items[0]!;
    expect(it0.ok).toBe(true);
    expect(it0.metrics.picksKept).toBe(1);
    expect(it0.flags?.playtests).toMatch(/won|stuck|lost|timeout|died/);
    expect([0, 1]).toContain(it0.metrics.verified);
  }, 240_000);
});
