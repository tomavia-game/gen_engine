import { describe, expect, it } from "vitest";
import type { Asset } from "@gen/spec";
import { libraryManifest, matchGames } from "./games";
import { loadGold } from "./index";
import { agreementOf, bothGold, cleanReply, diffGold, labelSlots, loadAgreement, loadSecond, pairsFromFiles, secondRequest, type LabelSlot } from "./labelling";
import { agreement } from "./score";

describe("agreement between two labellers", () => {
  it("computes overlap, Jaccard and Cohen's kappa on a hand-made example", () => {
    const pairs = [
      // Slot 1: candidates a b c d; first accepts a b, second accepts b c. Overlap yes, Jaccard 1/3.
      { first: ["a", "b"], second: ["b", "c"], candidates: ["a", "b", "c", "d"] },
      // Slot 2: both accept none of x y. Overlap yes (both empty), Jaccard 1.
      { first: [], second: [], candidates: ["x", "y"] },
      // Slot 3: first accepts p, second accepts q. No overlap, Jaccard 0.
      { first: ["p"], second: ["q"], candidates: ["p", "q", "r", "s"] },
    ];
    // Decisions over 10 candidates: both accept b (1); only first a, p (2); only second c, q (2); both reject d, x, y, r, s (5).
    // po = 6/10; pa = 3/10, pb = 3/10; pe = 0.09 + 0.49 = 0.58; kappa = (0.6 - 0.58) / 0.42 = 0.047619.
    const a = agreementOf(pairs);
    expect(a).toEqual({ slots: 3, overlap: 0.667, jaccard: 0.444, kappa: 0.048, decisions: 10 });
    expect(agreementOf([{ first: ["a"], second: ["a"], candidates: ["a", "b"] }])).toMatchObject({ overlap: 1, jaccard: 1, kappa: 1 });
    // Everything rejected by both: perfect agreement, chance agreement 1; kappa is defined as 1.
    expect(agreementOf([{ first: [], second: [], candidates: ["a"] }]).kappa).toBe(1);
  });

  it("keeps only known slots and shortlist ids, at most five, and says what it dropped", () => {
    const asset = (id: string) => ({ id }) as Asset;
    const slots: LabelSlot[] = [{ key: "enemy:a", kind: "enemy", text: "", prefer: [], candidates: ["e1", "e2", "e3", "e4", "e5", "e6"].map(asset) }, { key: "npc:b", kind: "character", text: "", prefer: [], candidates: [asset("n1")] }];
    const r = cleanReply({ slots: [{ slot: "enemy:a", ok: ["e1", "zz", "e1", "e2", "e3", "e4", "e5", "e6"], why: "w" }, { slot: "nope", ok: [] }] }, slots);
    expect(r.slots["enemy:a"]!.ok).toEqual(["e1", "e2", "e3", "e4", "e5"]);
    expect(r.dropped.join("|")).toMatch(/zz is not on its shortlist.*nope.*npc:b: not answered/);
  });

  it("scores against both labellers only where they share an acceptable asset", () => {
    const first = { slots: { s1: { ok: ["a", "b"], why: "" }, s2: { ok: ["c"], why: "" } } };
    const second = { slots: { s1: { ok: ["b"], why: "" }, s2: { ok: ["d"], why: "" } } };
    const both = bothGold(first, second);
    expect(both.slots.s1!.ok).toEqual(["b"]);
    expect(both.slots.s2!.ok).toEqual([]);
    const asked = [{ key: "s1", kind: "enemy", text: "", candidates: [] }, { key: "s2", kind: "enemy", text: "", candidates: [] }];
    // s2 has no shared id, so only s1 counts: picking a (first labeller only) is a miss, b a hit.
    expect(agreement({ s1: { asset: "a" }, s2: { asset: "c" } } as never, both, asked)).toBe(0);
    expect(agreement({ s1: { asset: "b" }, s2: { asset: "zz" } } as never, both, asked)).toBe(1);
  });
});

describe("diffing the gold set after a library change", () => {
  const asset = (id: string) => ({ id }) as Asset;
  const slot = (key: string, ids: string[]): LabelSlot => ({ key, kind: "enemy", text: "", prefer: [], candidates: ids.map(asset) });

  it("compares recorded shortlists exactly, as sets", () => {
    const gold = { slots: {
      a: { ok: ["x"], why: "", shortlist: ["x", "y"] },
      b: { ok: ["x"], why: "", shortlist: ["x", "y"] },
      gone: { ok: [], why: "", shortlist: ["x"] },
    } };
    const d = diffGold(gold, [slot("a", ["y", "x"]), slot("b", ["x", "z"]), slot("new", ["x", "y"])], undefined);
    expect(d).toMatchObject({ removed: ["gone"], added: ["new"], changed: ["b"], unchanged: ["a"] });
    expect(d.why.b).toMatch(/new on the shortlist: z; left the shortlist: y/);
  });

  it("without a recorded shortlist, flags new library ids and acceptable ids that left", () => {
    const gold = { slots: { a: { ok: ["x"], why: "" }, b: { ok: ["x"], why: "" }, c: { ok: ["w"], why: "" } } };
    const d = diffGold(gold, [slot("a", ["x", "y"]), slot("b", ["x", "fresh"]), slot("c", ["x", "y"])], new Set(["w", "x", "y"]));
    expect(d).toMatchObject({ changed: ["b", "c"], unchanged: ["a"] });
    expect(() => diffGold(gold, [slot("a", ["x"])], undefined)).toThrow(/--since/);
  });
});

describe("the second labeller's files", () => {
  const m = libraryManifest();

  // These hold under any library: they compare the two labellers' files with each other, never with today's shortlists.
  it("answer exactly the first labeller's slots, with 0 to 5 ids from the shortlist it labelled, by a model that is not Claude", () => {
    for (const g of matchGames()) {
      const s = loadSecond(g.id);
      expect(s, g.id).toBeDefined();
      expect(s!.labelledBy).toMatch(/^openai:/);
      const first = loadGold(g.id);
      expect(Object.keys(s!.slots).sort(), g.id).toEqual(Object.keys(first.slots).sort());
      for (const [key, slot] of Object.entries(s!.slots)) {
        expect(slot.ok.length, `${g.id} ${key}`).toBeLessThanOrEqual(5);
        for (const id of slot.ok) expect(first.slots[key]!.shortlist, `${g.id} ${key}`).toContain(id);
      }
    }
  });

  it("match agreement.json, recomputed from the two sets of files", () => {
    const file = loadAgreement()!;
    const all = matchGames().flatMap((g) => pairsFromFiles(loadGold(g.id), loadSecond(g.id)!));
    for (const g of matchGames()) expect(file.games[g.id], g.id).toEqual(agreementOf(pairsFromFiles(loadGold(g.id), loadSecond(g.id)!)));
    expect(file.overall).toEqual(agreementOf(all));
    expect(file.overall.slots).toBe(Object.values(file.games).reduce((n, a) => n + a.slots, 0));
  });

  it("never shows the second labeller the first labeller's answers", () => {
    const g = matchGames()[0]!;
    const text = secondRequest(g, labelSlots(g, m));
    const gold = loadGold(g.id);
    for (const s of Object.values(gold.slots)) if (s.why.length > 30) expect(text).not.toContain(s.why);
    expect(text).not.toMatch(/first labeller|gold set/i);
  });
});
