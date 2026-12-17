/**
 * Round D of the playthrough study (2026-12-17, the confirming round), on the specs as stored
 * (`docs/study/2026-12-17/bundles/<slug>.json`). Issue #273: three of four heroes were drawn against their looks.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type Asset, type AssetManifest, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { allNeeds, entityNeeds, resolveNeeds, type OfflinePick } from "./offline";
import { fitsKind, kindOf } from "./kind";
import { assetCrafts, craftsOf, otherTrade, sharesTrade } from "./trade";
import { spendQueue } from "./spend";
import { offlineFit } from "./resolve";
import { baseCoverage } from "../visuals/base";
import { standInLine } from "../visuals/act";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const lib = (id: string): Asset => byId.get(id)!;
const stored = (slug: string, round = "2026-12-17"): { spec: GameSpec; slots: Record<string, { asset?: string }> } => {
  const raw = JSON.parse(readFileSync(path.join(root, "docs/study", round, "bundles", `${slug}.json`), "utf8"));
  return { spec: parseSpec(raw.spec), slots: raw.assets.slots };
};
const cache = new Map<string, Map<string, OfflinePick>>();
const picks = (slug: string) => cache.get(slug) ?? cache.set(slug, resolveNeeds(manifest, allNeeds(stored(slug).spec).needs)).get(slug)!;
const need = (spec: GameSpec, key: string) => entityNeeds(spec).find((n) => n.key === key)!;
const withHero = (spec: GameSpec, tags: string, name = spec.player.name): GameSpec => ({ ...spec, player: { ...spec.player, name, look: { ...spec.player.look, tags } } });
const hero = (spec: GameSpec) => resolveNeeds(manifest, entityNeeds(spec)).get("player")!;

describe("#273: the stored games had the wrong heroes", () => {
  it.each([["hotel-heron", "chr_line_cook"], ["hive-wardens", "chr_ranger_girl"], ["flooded-mine", "chr_dwarf_miner"]])("%s shipped %s", (slug, id) => {
    expect(stored(slug).slots.player!.asset).toBe(id);
  });
});

describe("#273: a look's trade is read from all of it, and from a title", () => {
  it("a magnifying glass and the title Inspector make a detective; a beekeeper suit a beekeeper; a pickaxe a miner", () => {
    const words = (slug: string) => kindOf(need(stored(slug).spec, "player"))!.crafts!.map((c) => c.word);
    expect(words("hotel-heron")).toEqual(["inspector"]);
    expect(words("hive-wardens")).toEqual(["beekeeper"]);
    expect(words("flooded-mine")).toEqual(["miner"]);
    expect(craftsOf("slim woman, long grey wool coat, holding a brass magnifying glass").map((c) => c.word)).toEqual(["detective"]);
  });

  it("vague callings, a bow tie, aviator goggles and an NPC's story role name no trade", () => {
    for (const look of ["Desert scout girl, short dark braid, hooked saber", "tall guard in a grey cloak", "old man in a black bow tie", "young woman, aviator goggles on her forehead",
      "woman in red parka with fur hood, goggles, holding an ice axe", "quiet young woman, brown braid suspect and thief"]) expect(craftsOf(look), look).toEqual([]);
  });

  it("a named character's story role is searched but is not its look: a shopkeeper who is a smith is drawn by a smith", () => {
    const { spec } = stored("flooded-mine");
    const juno = need(spec, "npc:juno");
    expect(juno.text).toMatch(/shopkeeper$/);
    expect(juno.look).toBe(spec.npcs.find((n) => n.id === "juno")!.look.tags);
    const npc = spec.npcs.find((n) => n.id === "juno")!;
    const smith: GameSpec = { ...spec, npcs: spec.npcs.map((n) => (n === npc ? { ...n, look: { ...n.look, tags: "burly blacksmith, leather apron, soot on both arms, hammer in hand" } } : n)) };
    expect(kindOf(need(smith, "npc:juno"))!.crafts!.map((c) => c.word)).toEqual(["blacksmith"]);
    expect(resolveNeeds(manifest, entityNeeds(smith)).get("npc:juno")!.slot.asset).toBe("npc_blacksmith");
  });

  it("art shows a trade by its name and tags, and by the tools of its description", () => {
    const of = (id: string) => assetCrafts(lib(id)).map((c) => c.word);
    expect(of("chr_detective")).toEqual(["detective"]);
    expect(of("chr_line_cook")).toContain("cook");
    expect(of("chr_ranger_girl")).toEqual(["archer"]);
    expect(of("chr_m_bartender")).not.toContain("archer");
    // People of no trade stand in for any.
    for (const id of ["chr_candy_kid", "chr_fb_parka_heroine", "chr_desert_nomad", "chr_m_neighbour"]) expect(of(id), id).toEqual([]);
  });

  it("a species other than a person keeps its own check: a scarecrow, a clockwork mouse and a bee carry no trade rule", () => {
    for (const [slug, round] of [["pumpkin-watch", "2026-12-14-b"], ["clockwork-mouse", "2026-12-14-b"]] as const) expect(kindOf(need(stored(slug, round).spec, "player"))!.crafts, slug).toBeUndefined();
    expect(kindOf(need(stored("hive-wardens").spec, "npc:bumble"))!.crafts).toBeUndefined();
  });
});

describe("#273: Inspector Wren is the Detective (Pearls in the Snow, hotel-heron)", () => {
  it("the hero resolves to chr_detective, not flagged, and the line cook is not offered at all", () => {
    const p = picks("hotel-heron").get("player")!;
    expect(p.slot.asset).toBe("chr_detective");
    expect(p.poor).toBe(false);
    expect(p.kindMismatch).toBeUndefined();
    expect(p.candidates.map((c) => c.asset.id)).not.toContain("chr_line_cook");
    const kind = kindOf(need(stored("hotel-heron").spec, "player"))!;
    expect(fitsKind(lib("chr_line_cook"), kind)).toBe(false);
    expect(otherTrade(lib("chr_line_cook"), kind.crafts!)).toBe("cook");
  });

  it("the look alone is enough (no title), and so is the title alone", () => {
    const { spec } = stored("hotel-heron");
    expect(hero(withHero(spec, spec.player.look.tags, "Wren")).slot.asset).toBe("chr_detective");
    const titled = hero(withHero(spec, "slim woman, long grey wool coat, red scarf, flat cap"));
    expect(sharesTrade(lib(titled.slot.asset), craftsOf("inspector"))).toBe(true);
    expect(titled.poor).toBe(false);
  });

  it("the hotel's owner in plum velvet is not the washerwoman", () => {
    const p = picks("hotel-heron");
    expect(stored("hotel-heron").slots["npc:odile_crane"]!.asset).toBe("chr_fb_washerwoman");
    expect(p.get("npc:odile_crane")!.slot.asset).not.toBe("chr_fb_washerwoman");
    expect(assetCrafts(lib(p.get("npc:odile_crane")!.slot.asset)).map((c) => c.word)).not.toContain("washerwoman");
    // The doctor with a doctor's bag is the Doctor.
    expect(p.get("npc:dr_ormond")!.slot.asset).toBe("chr_m_doctor");
  });
});

describe("#273: a hero whose trade the library lacks is a flagged stand-in, first in the image queue", () => {
  it.each([["hive-wardens", "chr_ranger_girl", /^a beekeeper drawn by .+ \(the library has no beekeeper that fits\)$/],
    ["flooded-mine", "chr_dwarf_miner", /^a miner drawn by .+ \(the library has no miner that fits\)$/]] as const)("%s: not %s; the stand-in shows no other trade", (slug, old, why) => {
    const { spec } = stored(slug);
    const p = picks(slug).get("player")!;
    expect(p.slot.asset).not.toBe(old);
    expect(p.kindMismatch).toMatch(why);
    expect(p.poor).toBe(true);
    expect(offlineFit(p)).toBe("wrong_kind");
    expect(assetCrafts(lib(p.slot.asset))).toEqual([]);
    // Every candidate offered to the matching model is free of another trade too, so its choice cannot bring one back.
    for (const c of p.candidates) expect(otherTrade(c.asset, kindOf(need(spec, "player"))!.crafts!), c.asset.id).toBeUndefined();
    // The plan asks for a new picture, and asks for the hero's first.
    const all = picks(slug);
    const queue = spendQueue(spec, entityNeeds(spec), (k) => (all.get(k) ? { asset: all.get(k)!.slot.asset, fit: offlineFit(all.get(k)!) } : undefined), manifest);
    expect(queue[0]!.need.key).toBe("player");
    expect(queue[0]!.how).toBe("wrong_kind");
  });

  it("the archer is refused for the beekeeper as another trade, the dwarf for the human as another folk", () => {
    const bee = kindOf(need(stored("hive-wardens").spec, "player"))!;
    expect(fitsKind(lib("chr_ranger_girl"), bee)).toBe(false);
    const miner = kindOf(need(stored("flooded-mine").spec, "player"))!;
    expect(miner.figure!.folk).toBe("human");
    expect(sharesTrade(lib("chr_dwarf_miner"), miner.crafts!)).toBe(true);
    expect(fitsKind(lib("chr_dwarf_miner"), miner)).toBe(false);
  });

  it("a miner whose look does not say human, and a dwarf, are still the Dwarf Miner", () => {
    const { spec } = stored("flooded-mine");
    for (const tags of ["Stocky miner, oilskin coat, brass helmet, iron pickaxe in hand", "Stocky dwarf miner, braided beard, brass helmet, iron pickaxe"]) {
      const p = hero(withHero(spec, tags));
      expect(p.slot.asset, tags).toBe("chr_dwarf_miner");
      expect(p.kindMismatch, tags).toBeUndefined();
    }
  });

  it("when no picture is made, the build notes say the hero is a stand-in and why; a fitting hero leaves no line", () => {
    const line = (slug: string, outcomes?: Map<string, { outcome: "allowance"; why: string }>) => {
      const { spec } = stored(slug);
      const all = picks(slug);
      const slots: ResolvedAssets["slots"] = {};
      for (const [k, p] of all) if (p.slot.asset) slots[k] = p.slot;
      const fits = new Map([...all].map(([k, p]) => [k, offlineFit(p)] as const));
      return standInLine(baseCoverage(spec, { base: "", slots, assets: {} } as ResolvedAssets, manifest, { fits, ...(outcomes ? { outcomes } : {}) }));
    };
    const spent = new Map([["player", { outcome: "allowance" as const, why: "the game's image allowance (6) went to slots ranked above it" }]]);
    expect(line("hive-wardens", spent)).toMatch(/^the hero is a stand-in: a beekeeper drawn by .+ \(the library has no beekeeper that fits\); the game's image allowance \(6\) went to slots ranked above it$/);
    expect(line("flooded-mine", spent)).toMatch(/^the hero is a stand-in: a miner drawn by /);
    expect(line("hotel-heron")).toBeUndefined();
    expect(line("last-ferry")).toBeUndefined();
  });
});

describe("#273: a named character the text calls she is not drawn by a man, and the game that fitted still fits", () => {
  it("a peddler written as she is never the Clerk in a visor (a man's sheet is refused where the text gives a sex)", () => {
    const { spec } = stored("flooded-mine");
    const juno = spec.npcs.find((n) => n.id === "juno")!;
    const she: GameSpec = { ...spec, npcs: spec.npcs.map((n) => (n === juno ? { ...n, name: "Nell", look: { ...n.look, tags: "wiry human peddler, patched oilskin cape, tray of tonics, she keeps her hair under a scarf" } } : n)) };
    const p = resolveNeeds(manifest, entityNeeds(she)).get("npc:juno")!;
    expect(p.slot.asset).not.toBe("chr_m_clerk");
    expect(kindOf(need(she, "npc:juno"))!.figure!.sex).toBe("f");
    expect(lib(p.slot.asset).desc).not.toMatch(/\b(man|his|beard|moustache)\b/);
  });

  it("last-ferry's hero, drawn for it, stays", () => {
    const p = picks("last-ferry").get("player")!;
    expect(p.slot.asset).toBe("chr_fb_ferry_mechanic");
    expect(p.poor).toBe(false);
  });
});
