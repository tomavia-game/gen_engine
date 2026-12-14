import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Asset } from "@gen/spec";
import { runSuite } from "../../runner";
import { findSubject } from "../../subjects";
import type { Roots } from "../../store";
import { askedSlots, matchGames } from "./games";
import { loadGold, suite } from "./index";
import { goldFreshness, staleSentence } from "./labelling";
import { agreement, duplicateSprites, eraMismatch, firstCandidates, goldCoverage, jaccard, scoreMatch, words, type AskedLite, type Gold } from "./score";

const asset = (id: string, kind: string, extra: Partial<Asset> = {}): Asset => ({ id, kind, tags: [], biomes: [], roles: [], ...extra }) as unknown as Asset;

const gold: Gold = {
  game: "toy", labelledBy: "test", eras: ["fantasy"], biomes: ["forest"],
  slots: {
    player: { ok: ["hero_a"], why: "", shortlist: ["hero_a", "hero_b"] },
    "npc:a": { ok: ["npc_x"], why: "", shortlist: ["npc_x", "npc_y"] },
    "npc:b": { ok: [], why: "", shortlist: ["npc_x", "npc_y"] },
    "enemy:e": { ok: ["enm_ok"], why: "", shortlist: ["enm_ok", "enm_cop"] },
  },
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
    expect(s).toMatchObject({ goldSlots: 4, staleSlots: 0, goldCoverage: 1 });
  });

  it("scores agreement only over slots whose label still answers the job's question", () => {
    const slots = { player: { asset: "hero_a" }, "npc:a": { asset: "npc_y" }, "npc:b": { asset: "npc_x" }, "enemy:e": { asset: "enm_cop" }, "npc:c": { asset: "nope" } };
    const now: AskedLite[] = [
      // The same shortlist in another order: still valid.
      { ...asked[0]!, candidates: ["hero_b", "hero_a"] },
      asked[1]!,
      // npc:b is no longer asked: its label is ignored, neither scored nor stale.
      // The enemy's shortlist gained an asset since labelling: stale, left out of agreement although the pick is wrong.
      { ...asked[3]!, candidates: ["enm_ok", "enm_cop", "enm_new"] },
      // A slot the gold set never labelled: stale.
      { key: "npc:c", kind: "character", text: "baker's boy", candidates: ["npc_x", "npc_y"] },
    ];
    const cov = goldCoverage(gold, now);
    expect(cov.fresh.map((a) => a.key)).toEqual(["player", "npc:a"]);
    expect(cov.stale).toEqual(["enemy:e", "npc:c"]);
    expect(cov.coverage).toBe(0.5);
    const s = scoreMatch({ asked: now, picks: now.map((a) => ({ slot: a.key, asset: slots[a.key as keyof typeof slots].asset })), slots, baseline: slots, byId, gold });
    // player is a hit, npc:a a miss; the stale enemy pick (wrong) does not count.
    expect(s.goldAgreement).toBe(0.5);
    expect(s).toMatchObject({ goldSlots: 2, staleSlots: 2, goldCoverage: 0.5 });
    // Validity and era still cover every asked slot, stale or not: the made-up id on the new slot counts, as does the stale wrong-era enemy.
    expect(s.validIds).toBe(0.75);
    expect(s.eraMismatch).toBe(1);
    // A label with no recorded shortlist cannot be checked and is stale; with nothing fresh there is no agreement.
    const unrecorded = { slots: { player: { ok: ["hero_a"], why: "" } } };
    expect(goldCoverage(unrecorded, [asked[0]!]).stale).toEqual(["player"]);
    expect(agreement(slots, unrecorded, goldCoverage(unrecorded, [asked[0]!]).fresh)).toBeUndefined();
    expect(goldCoverage(gold, []).coverage).toBe(1);
    expect(staleSentence([{ game: "toy", asked: 4, stale: [], coverage: 1 }])).toBeUndefined();
    expect(staleSentence([{ game: "toy", asked: 4, stale: ["enemy:e", "npc:c"], coverage: 0.5 }])).toMatch(/2 of the 4 slots .*toy 2 of 4.*left out/);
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

/**
 * Below this share of asked slots with a valid label, a game's agreement rests on too few slots (and
 * on the slots a library change happened to leave alone) to compare models: the gold set must be
 * relabelled before the suite measures much. Above it, staleness is reported but does not fail CI,
 * because the art stream changes the library more often than anyone relabels.
 */
const MIN_COVERAGE = 0.5;

describe("match gold set", () => {
  it("is consistent with itself: 0 to 5 ids per slot, each from the shortlist it was labelled against", () => {
    let labelled = 0;
    for (const g of matchGames()) {
      const gs = loadGold(g.id);
      expect(gs.labelledBy).toBe("agent, from library descriptions");
      expect(gs.eras.length && gs.biomes.length).toBeTruthy();
      expect(Object.keys(gs.slots).length, g.id).toBeGreaterThan(0);
      for (const [key, slot] of Object.entries(gs.slots)) {
        // Every label records its shortlist, or a library change could not be told from a good label.
        expect(slot.shortlist?.length, `${g.id} ${key}`).toBeGreaterThan(1);
        expect(new Set(slot.shortlist).size, `${g.id} ${key}`).toBe(slot.shortlist!.length);
        expect(slot.ok.length, `${g.id} ${key}`).toBeLessThanOrEqual(5);
        expect(new Set(slot.ok).size, `${g.id} ${key}`).toBe(slot.ok.length);
        for (const id of slot.ok) expect(slot.shortlist, `${g.id} ${key}`).toContain(id);
        expect(slot.why.length).toBeGreaterThan(5);
        if (slot.ok.length) labelled++;
      }
    }
    expect(labelled).toBeGreaterThan(150);
  });

  it(`still covers at least ${MIN_COVERAGE * 100}% of the slots the job asks with today's library in every game (warns about the rest)`, () => {
    const fresh = goldFreshness();
    expect(fresh.map((f) => f.game)).toEqual(matchGames().map((g) => g.id));
    for (const f of fresh.filter((x) => x.stale.length)) {
      console.warn(`match gold set: ${f.game} has ${f.stale.length} of ${f.asked} slots stale (coverage ${f.coverage.toFixed(2)}); relabel: pnpm --filter @gen/evals exec tsx scripts/gold-diff.ts ${f.game} --json /tmp/gold-diff.json (README, "The match gold set")`);
    }
    for (const f of fresh) expect(f.coverage, `${f.game}: ${f.stale.length} of ${f.asked} slots stale; relabel the gold set`).toBeGreaterThanOrEqual(MIN_COVERAGE);
    // The suite's own staleness agrees with the slots the job asks.
    for (const g of matchGames()) expect(fresh.find((f) => f.game === g.id)!.asked).toBe(askedSlots(g.spec).length);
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
    const fresh = goldFreshness();
    for (const it of a.run.items) {
      const m = it.metrics;
      expect(m.validIds, it.item).toBe(1);
      expect(m.schemaValid, it.item).toBe(1);
      // Every asked slot is either scored against the gold set or counted stale; nothing is lost or counted twice.
      const g = matchGames().find((x) => x.id === it.item)!;
      expect(m.slots, it.item).toBe(askedSlots(g.spec).length);
      expect(m.goldSlots! + m.staleSlots!, it.item).toBe(m.slots);
      expect(m.goldCoverage, it.item).toBeGreaterThanOrEqual(0);
      expect(m.goldCoverage, it.item).toBeLessThanOrEqual(1);
      expect(m.staleSlots, it.item).toBe(fresh.find((f) => f.game === it.item)!.stale.length);
      expect(!!it.flags?.stale, it.item).toBe(m.staleSlots! > 0);
      // Agreement columns are shares when there is anything to score.
      for (const k of ["goldAgreement", "baselineAgreement", "goldAgreementSecond", "goldAgreementBoth"]) {
        if (m[k] !== undefined) expect(m[k]! >= 0 && m[k]! <= 1, `${it.item} ${k}`).toBe(true);
      }
      // The labellers' agreement on the item.
      expect(it.flags?.labellers).toMatch(/kappa/);
    }
    const side = a.run.items.find((i) => i.item === "side_emberwake")!;
    // A run says in plain words when slots were left out because the library changed.
    expect(a.run.notes.some((n) => n.startsWith("The art library changed"))).toBe(fresh.some((f) => f.stale.length > 0));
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
