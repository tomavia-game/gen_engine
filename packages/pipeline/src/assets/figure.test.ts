/**
 * The cast is drawn as what its look tags say it is (issue #7), and named characters are
 * told apart (issue #27), against the real library.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameSpec } from "@gen/spec";
import { figureOf, fitsFigure } from "./figure";
import { allNeeds, resolveNeeds } from "./offline";
import { heroLine } from "./resolve";
import { entitySlots } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;
const top = FIXTURES.top_lanternfox!;

/** The hero of a copy of the side fixture with these look tags, resolved offline. */
function hero(tags: string) {
  const spec: GameSpec = { ...side, player: { ...side.player, look: { tags } } };
  return resolveNeeds(manifest, entitySlots(spec)).get("player")!;
}

describe("figureOf: what the look tags say the character is", () => {
  it("reads the species from the head noun, not from a companion, a mask or a possessive", () => {
    expect(figureOf("small grey tabby cat, yellow raincoat, tiny glowing brass lantern on collar, bright green eyes").species).toBe("cat");
    expect(figureOf("rusty little robot with a dented antenna").species).toBe("robot");
    expect(figureOf("a girl with a fox mask and a red scarf")).toEqual({ species: "human", sex: "f" });
    expect(figureOf("young knight with his loyal dog").species).toBe("human");
    expect(figureOf("the lighthouse keeper's cat").species).toBe("cat");
    expect(figureOf("lean young driver, dark hooded jacket with teal neon trim")).toEqual({ species: "human" });
    expect(figureOf("glowing blue crystal")).toEqual({});
  });

  it("an elder druid woman is not a cat, and a cat rogue is", () => {
    const cat = figureOf("small grey tabby cat");
    expect(fitsFigure(byId.get("chr_druid")!, cat)).toBe(false);
    expect(fitsFigure(byId.get("chr_cat_rogue")!, cat)).toBe(true);
    expect(fitsFigure(byId.get("chr_cat_rogue")!, figureOf("a young woman courier"))).toBe(false);
    expect(fitsFigure(byId.get("chr_m_detective")!, figureOf("broad old man in a trench coat"))).toBe(false);
  });
});

describe("the hero matches the prompt", () => {
  it("a grey cat hero is a cat, not the grey-haired druid (the shipped case)", () => {
    const p = hero("small grey tabby cat, yellow raincoat, tiny glowing brass lantern on collar, bright green eyes");
    expect(p.slot.asset).not.toBe("chr_druid");
    expect(byId.get(p.slot.asset)!.tags).toContain("cat");
    // Rematches never swap in a person either.
    for (const id of p.slot.alts ?? []) expect(fitsFigure(byId.get(id)!, figureOf("cat")), id).toBe(true);
  });

  it("a hero whose tags start with a non-human species never resolves to a human asset", () => {
    for (const species of ["cat", "dog", "fox", "rabbit", "owl", "frog", "robot", "ghost", "mouse", "bear", "dragon", "slime"]) {
      const tags = `small brave ${species} hero with a red scarf`;
      const p = hero(tags);
      const a = byId.get(p.slot.asset)!;
      // Either the library has one of that species, or the pick is poor and a sprite is made from the tags.
      if (!p.poor) expect(fitsFigure(a, figureOf(tags)), `${species} -> ${a.id}`).toBe(true);
      expect(figureOf(`${a.name}. ${a.desc}`).species === "human" && !p.poor, `${species} -> ${a.id}`).toBe(false);
    }
  });

  it("the title card describes the library hero the game shows", () => {
    expect(heroLine(byId.get("chr_cat_rogue")!)).toMatch(/^a black cat rogue in a purple hood with two small daggers\. \(cat, rogue,/);
  });
});

describe("named characters are told apart", () => {
  it("no two named characters of a game share an asset while the library has a fitting other", () => {
    for (const spec of [...Object.values(FIXTURES), ...Object.values(OPEN_FIXTURES)] as GameSpec[]) {
      const picks = resolveNeeds(manifest, entitySlots(spec));
      const keys = ["player", ...spec.npcs.map((n) => `npc:${n.id}`)];
      const seen = new Map<string, string>();
      for (const k of keys) {
        const s = picks.get(k)!.slot;
        const key = `${s.asset}|${s.hue ?? 0}`;
        expect(seen.get(key), `${spec.meta.title}: ${k} and ${seen.get(key)} both ${key}`).toBeUndefined();
        seen.set(key, k);
      }
    }
  });

  it("two characters with the same look get different assets, or a hue turn when the library has run out", () => {
    const npc = side.npcs[0]!;
    const twins: GameSpec = { ...side, npcs: [0, 1, 2].map((i) => ({ ...npc, id: `twin_${i}`, look: { tags: "old fisherman with a grey beard and a yellow coat" } })) };
    const picks = resolveNeeds(manifest, entitySlots(twins));
    const slots = [0, 1, 2].map((i) => picks.get(`npc:twin_${i}`)!.slot);
    expect(new Set(slots.map((s) => `${s.asset}|${s.hue ?? 0}`)).size).toBe(3);
    // Portraits follow their character, hue included.
    expect(picks.get("portrait:twin_1")!.slot).toEqual({ asset: slots[1]!.asset, ...(slots[1]!.hue ? { hue: slots[1]!.hue } : {}) });
  });
});

describe("props and streets fit the place", () => {
  it("generic furniture leaves out pieces made for one kind of place (no hospital bed in a noodle bar)", () => {
    const need = { key: "prop:downtown:furniture", kind: "prop" as const, text: "downtown furniture", biome: "downtown", role: "furniture", prefer: ["furniture"], world: true, genPriority: 0 };
    const pick = resolveNeeds(manifest, [need]).get(need.key)!;
    const ids = [pick.slot.asset, ...(pick.slot.alts ?? [])];
    expect(ids).not.toContain("prop_hospital_bed");
    expect(ids).not.toContain("prop_shop_counter");
    expect(ids.length).toBeGreaterThan(1);
  });

  it("a neon or sci-fi regional game draws its city from the modern downtown set; an old-town game keeps the old town", () => {
    const city = (title: string, tone: string): GameSpec => ({ ...top, meta: { ...top.meta, title, tone }, regions: top.regions.map((r) => ({ ...r, biome: "city" as const })) });
    const neon = allNeeds(city("Neon Bulwark", "neon sci-fi siege")).needs.filter((n) => n.world && n.biome === "city");
    expect(neon.length).toBeGreaterThan(0);
    expect(neon.every((n) => n.artBiome === "downtown")).toBe(true);
    const r = resolveNeeds(manifest, neon);
    const ground = neon.find((n) => n.key.startsWith("terrain:city:"))!;
    expect(byId.get(r.get(ground.key)!.slot.asset)!.biomes).toContain("downtown");
    const old = allNeeds(city("Lantern Lanes", "cosy gaslit mystery")).needs.filter((n) => n.world && n.biome === "city");
    expect(old.some((n) => n.artBiome)).toBe(false);
  });
});
