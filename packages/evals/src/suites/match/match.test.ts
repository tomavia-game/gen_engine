import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Asset } from "@gen/spec";
import { runSuite } from "../../runner";
import { findSubject } from "../../subjects";
import type { Roots } from "../../store";
import { askedSlots, libraryManifest, matchGames } from "./games";
import { loadGold, suite } from "./index";
import { agreement, duplicateSprites, eraMismatch, firstCandidates, jaccard, scoreMatch, words, type AskedLite, type Gold } from "./score";

const asset = (id: string, kind: string, extra: Partial<Asset> = {}): Asset => ({ id, kind, tags: [], biomes: [], roles: [], ...extra }) as unknown as Asset;

const gold: Gold = {
  game: "toy", labelledBy: "test", eras: ["fantasy"], biomes: ["forest"],
  slots: { player: { ok: ["hero_a"], why: "" }, "npc:a": { ok: ["npc_x"], why: "" }, "npc:b": { ok: [], why: "" }, "enemy:e": { ok: ["enm_ok"], why: "" } },
};
const asked: AskedLite[] = [
  { key: "player", kind: "character", text: "small knight red plume", candidates: ["hero_a", "hero_b"] },
  { key: "npc:a", kind: "character", text: "old baker", candidates: ["npc_x", "npc_y"] },
  { key: "npc:b", kind: "character", text: "young baker", candidates: ["npc_x", "npc_y"] },
  { key: "enemy:e", kind: "enemy", text: "forest bat", candidates: ["enm_ok", "enm_cop"] },
];
const byId = new Map([
  asset("hero_a", "character", { tags: ["knight", "red", "plume"], biomes: ["forest"] }),
  asset("hero_b", "character"),
  asset("npc_x", "character", { tags: ["baker"] }),
  asset("npc_y", "character"),
  asset("enm_ok", "enemy", { tags: ["bat", "forest"], biomes: ["forest"] }),
  asset("enm_cop", "enemy", { tags: ["police", "modern"], biomes: ["downtown"] }),
].map((a) => [a.id, a]));

describe("match metrics", () => {
  it("counts valid ids, agreement, shared sprites and wrong-era picks", () => {
    const slots = { player: { asset: "hero_a" }, "npc:a": { asset: "npc_x" }, "npc:b": { asset: "npc_x" }, "enemy:e": { asset: "enm_cop" } };
    const baseline = { player: { asset: "hero_a" }, "npc:a": { asset: "npc_x" }, "npc:b": { asset: "npc_y" }, "enemy:e": { asset: "enm_ok" } };
    const s = scoreMatch({
      asked, slots, baseline, byId, gold,
      // A made-up id, an id of the wrong kind and a slot left out are all invalid.
      picks: [{ slot: "player", asset: "hero_a" }, { slot: "npc:a", asset: "nope" }, { slot: "npc:b", asset: "enm_ok" }],
    });
    expect(s.validIds).toBe(0.25);
    expect(s.goldAgreement).toBeCloseTo(2 / 3);
    expect(s.baselineAgreement).toBe(1);
    expect(s.duplicateSprites).toBe(2);
    expect(s.eraMismatch).toBe(1);
    expect(s.mismatches).toBe(3);
    expect(s.changed).toBe(2);
    expect(s.tagOverlap).toBeGreaterThan(0);
  });

  it("treats assets without era tags or biomes as neutral, and leaves unlabelled games out of agreement", () => {
    expect(eraMismatch(asset("x", "item"), gold)).toBe(false);
    expect(eraMismatch(asset("x", "item", { tags: ["scifi"] }), gold)).toBe(true);
    expect(eraMismatch(asset("x", "enemy", { biomes: ["forest", "lab"] }), gold)).toBe(false);
    expect(agreement({}, { ...gold, slots: {} }, asked)).toBeUndefined();
    expect(duplicateSprites({ "enemy:e": { asset: "a" }, "boss:b": { asset: "a" } }, [{ ...asked[3]!, key: "enemy:e" }])).toBe(0);
    expect(jaccard(words("red knight plume"), words("knight red"))).toBeCloseTo(2 / 3);
  });

  it("reads the first candidate of every slot from a request", () => {
    const user = "Game: X.\nSlots (...):\n## player: small knight (suits: hero)\n- chr_a | A | hero | desc | hue 3\n- chr_b | B | hero | desc | hue 4\n## npc:old_tamsin: elderly woman: keeper\n- npc_c | C | npc | d | hue 0";
    expect(firstCandidates(user).picks.map((p) => [p.slot, p.asset])).toEqual([["player", "chr_a"], ["npc:old_tamsin", "npc_c"]]);
  });
});

describe("match gold set", () => {
  it("labels every slot the job asks about, with 0 to 5 ids from that slot's shortlist", () => {
    const m = libraryManifest();
    let labelled = 0;
    for (const g of matchGames()) {
      const gs = loadGold(g.id);
      expect(gs.labelledBy).toBe("agent, from library descriptions");
      expect(gs.eras.length && gs.biomes.length).toBeTruthy();
      const slots = askedSlots(g.spec, m);
      expect(Object.keys(gs.slots).sort()).toEqual(slots.map((s) => s.need.key).sort());
      for (const s of slots) {
        const ok = gs.slots[s.need.key]!.ok;
        expect(ok.length, s.need.key).toBeLessThanOrEqual(5);
        for (const id of ok) expect(s.candidates.map((c) => c.asset.id), `${g.id} ${s.need.key}`).toContain(id);
        expect(gs.slots[s.need.key]!.why.length).toBeGreaterThan(5);
        // The shortlist it was labelled against is recorded and is still the job's, so a library change shows up here and in scripts/gold-diff.ts.
        expect(gs.slots[s.need.key]!.shortlist, `${g.id} ${s.need.key}`).toEqual(s.candidates.map((c) => c.asset.id));
        if (ok.length) labelled++;
      }
    }
    expect(labelled).toBeGreaterThan(150);
  });
});

describe("match suite", () => {
  const roots = (): Roots => {
    const results = mkdtempSync(path.join(tmpdir(), "evals-match-"));
    return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
  };

  it("runs the asset job end to end in a dry run, the same twice", async () => {
    const opts = { dry: true, items: ["side_emberwake", "open_saltmarrow"], reps: 1, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234" };
    const a = await runSuite(suite, findSubject("gpt-6-luna"), { ...opts, roots: roots() });
    const b = await runSuite(suite, findSubject("gpt-6-luna"), { ...opts, roots: roots() });
    expect(readFileSync(a.file, "utf8")).toBe(readFileSync(b.file, "utf8"));
    expect(a.run.items.every((i) => i.ok)).toBe(true);
    const side = a.run.items.find((i) => i.item === "side_emberwake")!;
    expect(side.metrics.validIds).toBe(1);
    expect(side.metrics.schemaValid).toBe(1);
    expect(side.metrics.slots).toBe(17);
    expect(side.metrics.goldAgreement).toBeGreaterThan(0.5);
    expect(side.metrics.baselineAgreement).toBeGreaterThan(0.5);
    // Scored against the second labeller and against both, with the labellers' agreement on the item and the run.
    expect(side.metrics.goldAgreementSecond).toBeGreaterThan(0.3);
    expect(side.metrics.goldAgreementBoth).toBeGreaterThan(0.3);
    expect(side.flags?.labellers).toMatch(/kappa/);
    expect(a.run.notes.some((n) => n.includes("Cohen's kappa"))).toBe(true);
    expect(suite.limits.some((l) => l.includes("not a Claude model"))).toBe(true);
    expect(suite.defaultReps).toBe(3);
    expect(side.excerpt).toContain("player ->");
  }, 120_000);

  it("reports a model failure as a failed item with validity 0, not a crash", async () => {
    const failing = { ...suite };
    const subject = findSubject("gpt-6-luna");
    const { run } = await runSuite({
      ...failing,
      run: (ctx, item, rep) => suite.run({ ...ctx, models: (meter) => ({ ...ctx.models(meter, {}), json: async () => { throw new Error("timeout"); } }) }, item, rep),
    }, subject, { dry: true, roots: roots(), items: ["side_emberwake"], reps: 1 });
    const it0 = run.items[0]!;
    expect(it0.ok).toBe(false);
    expect(it0.error).toMatch(/^model failed, offline picks used: timeout/);
    expect(it0.metrics.validIds).toBe(0);
    expect(it0.flags?.fallback).toBe("offline picks");
  }, 60_000);
});
