import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { ofSetting, originsOf, thinArtNote } from "./culture";
import { allNeeds, rank, resolveAssetsOffline, resolveNeeds } from "./offline";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const byId = new Map(library.assets.map((a) => [a.id, a]));
const stored = (slug: string, day = "2026-12-23"): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`docs/study/${day}/bundles/${slug}.json`, root), "utf8")).spec);
const MARKS = ["egyptian", "east_asian"];
const draw = (spec: GameSpec) => {
  const picks = resolveNeeds(library, allNeeds(spec).needs);
  const one = (key: string): Asset => byId.get(picks.get(key)!.slot.asset)!;
  return { keys: [...picks.keys()], one, seen: (key: string): Asset[] => [picks.get(key)!.slot.asset, ...(picks.get(key)!.slot.alts ?? []).slice(0, 4)].filter(Boolean).map((id) => byId.get(id)!) };
};

describe("ancient Egypt is drawn with Egyptian art (#298)", () => {
  const spec = stored("pharaoh-tiles");
  const game = draw(spec);

  it("draws the halls and the tomb with Egyptian structures, walls and columns", () => {
    for (const key of ["prop:temple:structure", "prop:temple:wall", "prop:temple:tall", "prop:crypt:structure", "prop:crypt:tall"]) expect(game.one(key).roles, key).toContain("egyptian");
    for (const a of game.seen("prop:temple:structure")) expect(a.roles, a.id).toEqual(expect.arrayContaining(["egyptian", "structure"]));
  });

  it("draws the Great Pyramid Door as an Egyptian door, and the doors one opens with an open frame", () => {
    const sight = game.one("landmark:great_pyramid_door");
    expect(sight.roles).toContain("egyptian");
    expect(sight.name).toMatch(/door$/i);
    for (const id of ["pyramid_door", "glyph_door", "jackal_door", "sun_gate_door"]) {
      const a = game.one(`object:${id}`);
      expect(a.roles, id).toEqual(expect.arrayContaining(["egyptian", "door"]));
      expect(a.frames.open?.length, id).toBeGreaterThan(0);
      expect(a.frames.closed?.length, id).toBeGreaterThan(0);
    }
  });

  it("draws the hero as a child scribe of Egypt", () => {
    const hero = game.one("player");
    expect(hero.roles).toEqual(expect.arrayContaining(["egyptian", "hero", "child"]));
    expect(hero.tags).toContain("scribe");
    expect(hero.desc).not.toMatch(/cardigan|glasses/i);
  });

  it("draws Miu as a grey cat, and the others as people of Egypt", () => {
    expect(game.one("npc:miu").kind).toBe("creature");
    expect(game.one("npc:miu").roles).toEqual(expect.arrayContaining(["egyptian", "cat"]));
    expect(game.one("npc:miu").tags).toContain("grey");
    for (const id of ["master_senu", "tia", "the_sun_keeper"]) expect(game.one(`npc:${id}`).roles, id).toContain("egyptian");
  });

  it("no longer tells the creator that pictures are missing", () => expect(thinArtNote(spec, resolveAssetsOffline(spec, library, "/"), library)).toBeUndefined());
});

describe("feudal Japan is drawn with Japanese art (#317, #55)", () => {
  const spec = stored("ronin-bridge");
  const game = draw(spec);

  it("draws the bandit lord as a lord of old Japan without a gun", () => {
    const { roles } = game.one("boss:kuroda");
    expect(roles).toEqual(expect.arrayContaining(["east_asian", "boss", "humanoid"]));
    for (const r of ["gun", "western", "frontier"]) expect(roles).not.toContain(r);
  });

  it("draws the village as Japanese houses", () => {
    const seen = game.seen("prop:village:structure");
    for (const a of seen) expect(a.roles, a.id).toEqual(expect.arrayContaining(["east_asian", "building"]));
    expect(seen.filter((a) => /house$/i.test(a.name)).length).toBeGreaterThan(1);
  });

  it("draws the Tribute Shrine as a torii shrine", () => {
    const a = game.one("landmark:tribute_shrine");
    expect(a.roles).toContain("east_asian");
    expect(a.name).toMatch(/torii/i);
  });

  it("draws the house, the forge and the cellar as three different buildings of their own kind", () => {
    const kinds: [string, RegExp][] = [["elders_house", /house$/i], ["tomoes_forge", /forge$/i], ["dark_cellars", /cellar$/i]];
    for (const [id, name] of kinds) for (const a of game.seen(`landmark:${id}`)) expect(a.name, id).toMatch(name);
    expect(new Set(kinds.map(([id]) => game.one(`landmark:${id}`).id)).size).toBe(3);
  });

  it("draws every named character and every bandit as people of old Japan", () => {
    const cast = game.keys.filter((k) => /^(npc|enemy):/.test(k));
    expect(cast.length).toBeGreaterThan(8);
    for (const key of cast) expect(originsOf(game.one(key)), key).toContain("east_asian");
  });

  it("no longer tells the creator that pictures are missing", () => expect(thinArtNote(spec, resolveAssetsOffline(spec, library, "/"), library)).toBeUndefined());
});

describe("Egyptian and Japanese art stays in games of that setting", () => {
  const marked = library.assets.filter((a) => a.roles.some((r) => MARKS.includes(r)));
  const kept = library.assets.filter((a) => a.roles.some((r) => [...MARKS, "african_savanna"].includes(r)));

  it("is there to be kept apart", () => {
    for (const r of MARKS) expect(marked.filter((a) => a.roles.includes(r)).length).toBeGreaterThan(40);
  });

  it("is never drawn, nor offered as an alternate, in a game with no culture", () => {
    for (const [slug, day] of [["museum-night", "2026-12-23"], ["oasis-keepers", "2026-12-16"], ["tide-knight", "2026-12-16"], ["drowned-archive", "2026-12-14"]] as const) {
      const game = draw(stored(slug, day));
      for (const key of game.keys) for (const a of game.seen(key)) for (const r of MARKS) expect(a.roles, `${slug} ${key} ${a.id}`).not.toContain(r);
    }
  });

  it("leaves the pool of such a game exactly as it was, unless a look names the culture", () => {
    const need = { key: "prop:desert:tall", kind: "prop" as const, role: "tall", biome: "desert" as const, text: "desert tall", prefer: ["tall"], world: true, genPriority: 0 };
    expect(ofSetting(library, need).assets).toEqual(library.assets.filter((a) => !kept.includes(a)));
    expect(rank(library, need).some((c) => kept.includes(c.asset))).toBe(false);
    expect(ofSetting(library, { text: "a small glowing paper lantern" }).assets.some((a) => a.roles.includes("east_asian"))).toBe(false);
    const visitor = ofSetting(library, { text: "a visiting samurai" }).assets;
    expect(visitor.some((a) => a.roles.includes("east_asian"))).toBe(true);
    expect(visitor.some((a) => a.roles.includes("egyptian"))).toBe(false);
    expect(ofSetting(library, { culture: "egyptian", text: "" })).toBe(library);
  });
});
