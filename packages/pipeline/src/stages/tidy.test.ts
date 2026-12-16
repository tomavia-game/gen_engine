import { describe, expect, it } from "vitest";
import { parseSpec, WorldObject, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { evaluateChecklist, staticSupply, unkeptPromiseHits } from "@gen/verify";
import { refreshText } from "../text/stale";
import { creatorChanges } from "./changes";
import { spineFix } from "./fixes";
import { dedupeShops, tidyAfterCut } from "./tidy";

const side = (): GameSpec => parseSpec(FIXTURES.side_emberwake!);
const top = (): GameSpec => parseSpec(FIXTURES.top_lanternfox!);

/** Emberwake with the dash boots moved into the middle region, which the spine cuts, and text that sells them. */
function bootsInTheMiddle(): GameSpec {
  const s = side();
  s.regions[0]!.beats = s.regions[0]!.beats.filter((b) => b.ref !== "ember_boots");
  s.regions[1]!.beats.splice(1, 0, { beat: "treasure", ref: "ember_boots" });
  s.meta.tagline = "Earn the air dash with the Ember Boots and relight the beacon.";
  s.meta.synopsis = "Sir Pim climbs to the summit. Win the Ember Boots and dash over the frozen stair, then beat the Rime Warden.";
  return parseSpec(s);
}

describe("text after a cut keeps no promise the game cannot keep (#3)", () => {
  it("the spine cuts the dash boots: tagline and synopsis stop selling the dash, and the creator is told", () => {
    const authored = bootsInTheMiddle();
    const final = spineFix(false).apply(authored).spec;
    expect(evaluateChecklist(final).find((r) => r.id === "c_dash")!.pass).toBe(false);
    const res = refreshText(final, authored, { restructured: true });
    expect(res.unkept).toEqual(expect.arrayContaining(["Ember Boots", "dash"]));
    expect(final.meta.tagline).not.toMatch(/dash|Ember Boots/i);
    expect(final.meta.tagline.length).toBeGreaterThan(0);
    expect(final.meta.synopsis).toBe("Sir Pim climbs to the summit.");
    expect(unkeptPromiseHits(final)).toEqual([]);
    expect(res.left.filter((i) => i.severity === "error")).toEqual([]);
    const changes = creatorChanges(authored, final);
    expect(changes).toContain(`You asked for "The player earns an air dash partway through"; you cannot get the dash in the game, because the playtest could not finish the game with it.`);
    expect(changes.some((c) => /The Frozen Stair/.test(c))).toBe(true);
  });

  it("the ladder's tidy step keeps the ability the prompt asked for: its item goes to a chest in the start region", () => {
    const before = bootsInTheMiddle();
    const cut = spineFix(false).apply(before).spec;
    const t = tidyAfterCut(before, cut);
    expect(t.changes).toContain("ember_boots (dash), which the prompt asked for, kept: now in a chest in pinewood");
    expect(t.spec.regions[0]!.beats.some((b) => b.beat === "treasure" && b.ref === "ember_boots")).toBe(true);
    expect(evaluateChecklist(t.spec).find((r) => r.id === "c_dash")!.pass).toBe(true);
  });
});

describe("leftovers after a cut (#20)", () => {
  it("a shop sells each item once", () => {
    const s = top();
    const fen = s.npcs.find((n) => n.shop.length)!;
    fen.shop.push({ ...fen.shop[0]! });
    expect(dedupeShops(s)).toEqual([`shop of ${fen.id}: 1 rows selling an item twice removed`]);
    expect(new Set(fen.shop.map((r) => r.item)).size).toBe(fen.shop.length);
  });

  it("a side quest asks for no more than the game holds, an altar nothing uses goes, a quest item is in one chest", () => {
    const before = top();
    const s = structuredClone(before);
    // A side quest for five letters, of which the game places one.
    s.items.push({ ...s.items.find((i) => i.id === "letter_fen")!, id: "lost_shell", name: "Lost Shell" });
    s.regions[0]!.beats.push({ beat: "treasure", ref: "lost_shell" }, { beat: "treasure", ref: "lost_shell" });
    s.quests.push({ id: "shells", title: "Find the Lost Shells", desc: "Find 5 Lost Shells.", main: false, auto: true, stages: [{ text: "Find 5 Lost Shells", objective: { type: "collect", ref: "lost_shell", to: "", n: 5 }, then: [] }], rewards: [], next: "" });
    // An altar whose quest was cut.
    s.objects.push(WorldObject.parse({ id: "lamp_altar", type: "altar", name: "Lamp Altar", region: s.regions[0]!.id, item: "letter_fen" }));
    // A quest item placed twice.
    s.regions[1]!.beats.push({ beat: "treasure", ref: "last_letter" }, { beat: "treasure", ref: "last_letter" });
    const had = staticSupply(parseSpec(s), "last_letter").finite;
    const t = tidyAfterCut(before, parseSpec(s));
    expect(t.spec.quests.find((q) => q.id === "shells")!.stages[0]!.objective.n).toBe(2);
    expect(t.spec.objects.some((o) => o.id === "lamp_altar")).toBe(false);
    expect(staticSupply(t.spec, "last_letter").finite).toBeLessThan(had);
    expect(staticSupply(t.spec, "last_letter").finite).toBeGreaterThanOrEqual(1);
    // The quest's own line follows its count once the text is refreshed.
    refreshText(t.spec, before);
    expect(t.spec.quests.find((q) => q.id === "shells")!.desc).toBe("Find 2 Lost Shells.");
  });

  it("changes nothing in a game that lost nothing", () => {
    for (const s of [side(), top()]) {
      const t = tidyAfterCut(s, structuredClone(s));
      expect(t.changes).toEqual([]);
    }
  });
});

describe("no cut takes the last source of an item the game still asks for (round B hotel)", () => {
  it("a step that removes every chest of a quest item gets one back, and only then", async () => {
    const { FIXTURES } = await import("@gen/spec/fixtures");
    const { staticSupply } = await import("@gen/verify");
    const before = structuredClone(FIXTURES.side_emberwake!);
    expect(staticSupply(before, "beacon_key").sources).toBeGreaterThan(0);
    const cut = structuredClone(before);
    for (const r of cut.regions) r.beats = r.beats.filter((b) => !(b.beat === "treasure" && b.ref === "beacon_key"));
    expect(staticSupply(cut, "beacon_key").sources).toBe(0);
    const t = tidyAfterCut(before, cut);
    expect(staticSupply(t.spec, "beacon_key").sources).toBeGreaterThan(0);
    expect(t.changes.some((c) => /^beacon_key: the step took its last source/.test(c))).toBe(true);
    expect(tidyAfterCut(before, structuredClone(before)).changes).toEqual([]);
  });
  it("a stage that wants three of the item gets three chests back, not one", async () => {
    const { FIXTURES } = await import("@gen/spec/fixtures");
    const { staticSupply } = await import("@gen/verify");
    const before = structuredClone(FIXTURES.side_emberwake!);
    // Three chests of the beacon key, and a stage that collects all three.
    const home = before.regions.find((r) => r.beats.some((b) => b.beat === "treasure" && b.ref === "beacon_key"))!;
    const i = home.beats.findIndex((b) => b.beat === "treasure" && b.ref === "beacon_key");
    home.beats.splice(i, 0, { beat: "treasure", ref: "beacon_key" }, { beat: "treasure", ref: "beacon_key" });
    before.quests[0]!.stages.unshift({ text: "Find the three beacon keys", objective: { type: "collect", ref: "beacon_key", n: 3 } } as never);
    const b = parseSpec(before);
    expect(staticSupply(b, "beacon_key").finite).toBe(3);
    const cut = structuredClone(b);
    for (const r of cut.regions) r.beats = r.beats.filter((x) => !(x.beat === "treasure" && x.ref === "beacon_key"));
    const t = tidyAfterCut(b, cut);
    expect(staticSupply(t.spec, "beacon_key").finite).toBe(3);
    expect(t.changes.some((c) => /^beacon_key: .*3 chests with it are back/.test(c))).toBe(true);
  });
});
