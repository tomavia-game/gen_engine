import { describe, expect, expectTypeOf, it } from "vitest";
import type { PackArt, PackSprite, ReferenceBoss, ReferenceCard, ReferenceEnemy, ReferenceOpen, ReferencePack, ReferenceRegion, ReferenceWorldArt } from "@gen/spec";
import { closest, lookMatch, REFERENCE_TUNING, similarity } from "./similarity";
import { buildPack, queryOf } from "./pack";
import { allVocab } from "./vocab.testutil";
import { FIXTURE_REQUESTS, fixtureCard } from "./testkit";

const ids = ["side_emberwake", "top_lanternfox", "open_saltmarrow", "open_sundered_vale"];
const CARDS = Object.fromEntries(ids.map((id) => [id, fixtureCard(id)]));

const SIDE_PLATFORMER = queryOf({
  axes: { view: "side", genre: "action_platformer", combat: "close", structure: "stages", progression: "abilities", tone: "heroic" },
  prompt: "A side-scrolling platformer where a little knight climbs a frozen mountain through pine forests to relight a beacon and fight a frost giant",
  mature: false,
});
const SIDE_SHOOTER = queryOf({
  axes: { view: "side", genre: "run_and_gun", combat: "ranged", structure: "stages", progression: "level_ups", tone: "retro_scifi" },
  prompt: "A run and gun shooter on a neon space station full of robots",
  mature: false,
});
const TOP_LANTERN = queryOf({
  axes: { view: "top", genre: "top_down_adventure", combat: "mixed", structure: "connected", progression: "abilities", tone: "mysterious" },
  prompt: "A top-down adventure where a fox courier carries a lantern through a haunted marsh and an old mill full of ink monsters",
  mature: false,
});
const DUNGEON = queryOf({
  axes: { view: "top", genre: "dungeon_crawler", combat: "close", structure: "town_and_dungeons", progression: "gear", tone: "spooky" },
  prompt: "A dungeon crawl through a crypt full of skeletons and traps",
  mature: false,
});
const CITY = (mature: boolean) => queryOf({
  axes: { view: "top", genre: "city_sandbox", combat: "ranged", structure: "open_world", progression: "gear", tone: "intense" },
  open: "city", prompt: "An open world crime city where a courier pays off a debt to a syndicate, steals cars and escapes the police", mature,
});
const SURVIVAL = queryOf({
  axes: { view: "top", genre: "survival_sandbox", combat: "close", structure: "open_world", progression: "gear", tone: "mysterious" },
  open: "survival", prompt: "An open world survival game: chop trees, mine ore, craft tools and build a home in a wild valley and survive dangerous nights", mature: true,
});

/** The card of a request, as the query sees it, to score fixture pairs. */
const asQuery = (c: ReferenceCard) => ({ what: c.what, mature: true });

describe("similarity", () => {
  it("separates similar from dissimilar games offline (the measurements in REFERENCE_TUNING)", () => {
    const at = REFERENCE_TUNING.useAt;
    expect(similarity(SIDE_PLATFORMER, CARDS.side_emberwake!)).toBeGreaterThanOrEqual(at);
    expect(similarity(TOP_LANTERN, CARDS.top_lanternfox!)).toBeGreaterThanOrEqual(at);
    expect(similarity(CITY(true), CARDS.open_saltmarrow!)).toBeGreaterThanOrEqual(at);
    expect(similarity(SURVIVAL, CARDS.open_sundered_vale!)).toBeGreaterThanOrEqual(at);
    expect(similarity(SIDE_SHOOTER, CARDS.side_emberwake!)).toBeLessThan(at);
    expect(similarity(DUNGEON, CARDS.top_lanternfox!)).toBeLessThan(at);
    expect(similarity(SURVIVAL, CARDS.open_saltmarrow!)).toBeLessThan(at);
    expect(similarity(CITY(true), CARDS.open_sundered_vale!)).toBeLessThan(at);
    for (const a of ids) for (const b of ids) if (a !== b) expect(similarity(asQuery(CARDS[a]!), CARDS[b]!), `${a} ~ ${b}`).toBeLessThan(at);
    expect(similarity(asQuery(CARDS.side_emberwake!), CARDS.side_emberwake!)).toBe(1);
  });

  it("is 0 across kinds and views", () => {
    expect(similarity(SIDE_PLATFORMER, CARDS.top_lanternfox!)).toBe(0);
    expect(similarity(SIDE_PLATFORMER, CARDS.open_saltmarrow!)).toBe(0);
    expect(similarity(TOP_LANTERN, CARDS.open_sundered_vale!)).toBe(0);
  });

  it("with embeddings: cosine is rescaled so the shared template counts for nothing", () => {
    const vec = (seed: number, mix = 0) => Array.from({ length: 256 }, (_, i) => Math.cos(i * 0.37 + seed) + mix * Math.sin(i * 1.3));
    const e = (v: number[]) => ({ model: "text-embedding-3-small", vector: v });
    const card = { ...CARDS.side_emberwake!, what: { ...CARDS.side_emberwake!.what, embedding: e(vec(1)) } };
    const same = { ...SIDE_PLATFORMER, what: { ...SIDE_PLATFORMER.what, embedding: e(vec(1)) } };
    const far = { ...SIDE_SHOOTER, what: { ...SIDE_SHOOTER.what, embedding: e(vec(4)) } };
    expect(similarity(same, card)).toBeGreaterThan(similarity(SIDE_PLATFORMER, card));
    expect(similarity(far, card)).toBeLessThan(REFERENCE_TUNING.useAt);
    // A different embedding model is not comparable: the offline score is used.
    const other = { ...same, what: { ...same.what, embedding: { model: "other", vector: vec(1) } } };
    expect(similarity(other, card)).toBe(similarity(SIDE_PLATFORMER, card));
  });

  it("closest: threshold, order, cap and ties", () => {
    const twin = (id: string, verified: boolean, rounds: number): ReferenceCard => ({
      ...CARDS.side_emberwake!, gameId: id, outcome: { ...CARDS.side_emberwake!.outcome, verified, repairRounds: rounds },
    });
    const got = closest(SIDE_PLATFORMER, [twin("d", false, 0), twin("c", true, 3), twin("b", true, 1), twin("a", true, 1), CARDS.top_lanternfox!]);
    expect(got.map((x) => x.card.gameId)).toEqual(["a", "b", "c"]);
    expect(closest(SIDE_SHOOTER, Object.values(CARDS))).toEqual([]);
  });

  it("lookMatch is token overlap with plural stemming", () => {
    expect(lookMatch("green swamp slime", "slimes of the green swamp")).toBe(1);
    expect(lookMatch("green swamp slime", "large green slime blob dripping")).toBeCloseTo(0.5, 5);
    expect(lookMatch("brass lantern", "iron sword")).toBe(0);
    expect(lookMatch("", "iron sword")).toBe(0);
  });
});

describe("the mature rule", () => {
  it("a mature card is never used for a request without the 18+ confirmation", () => {
    const card = CARDS.open_saltmarrow!;
    expect(card.mature).toBe(true);
    expect(similarity(CITY(false), card)).toBe(0);
    expect(buildPack(CITY(false), [card])).toBeNull();
    const e = { model: "text-embedding-3-small", vector: Array.from({ length: 256 }, (_, i) => (i % 7) - 3) };
    const withE = { ...card, what: { ...card.what, embedding: e } };
    expect(similarity({ ...CITY(false), what: { ...CITY(false).what, embedding: e } }, withE)).toBe(0);
    expect(similarity({ ...CITY(true), what: { ...CITY(true).what, embedding: e } }, withE)).toBeGreaterThanOrEqual(REFERENCE_TUNING.useAt);
    expect(buildPack(CITY(true), [card])?.sources.map((s) => s.gameId)).toEqual(["open_saltmarrow"]);
  });

  it("a card made without it can serve a mature request", () => {
    expect(CARDS.open_sundered_vale!.mature).toBe(false);
    expect(buildPack(SURVIVAL, [CARDS.open_sundered_vale!])).not.toBeNull();
  });
});

describe("packs", () => {
  it("dissimilar games reuse nothing", () => {
    const library = [CARDS.open_saltmarrow!, CARDS.top_lanternfox!];
    expect(closest(SIDE_PLATFORMER, library)).toEqual([]);
    expect(buildPack(SIDE_PLATFORMER, library)).toBeNull();
    expect(buildPack(SIDE_SHOOTER, Object.values(CARDS))).toBeNull();
    expect(buildPack(SIDE_PLATFORMER, [])).toBeNull();
  });

  it("a similar game gets the proven art and combinations, tagged with their source", () => {
    const pack = buildPack(SIDE_PLATFORMER, Object.values(CARDS))!;
    const card = CARDS.side_emberwake!;
    expect(pack.sources).toEqual([{ gameId: "side_emberwake", score: similarity(SIDE_PLATFORMER, card), kind: "regional", genre: "action_platformer" }]);
    expect(pack.art.map((a) => a.asset)).toEqual(card.used.art.map((a) => a.asset).slice(0, REFERENCE_TUNING.packCaps.art));
    expect(pack.art.every((a) => a.from === "side_emberwake" && a.score === pack.sources[0]!.score)).toBe(true);
    expect(pack.enemies.map((e) => e.archetype)).toEqual(card.made.enemies.map((e) => e.archetype));
    expect(pack.bosses).toHaveLength(card.made.bosses.length);
    expect(pack.regions).toHaveLength(card.made.regions.length);
    for (const r of pack.regions) {
      for (const m of r.mix) expect(pack.enemies[m.enemy]).toBeDefined();
      if (r.boss >= 0) expect(pack.bosses[r.boss]).toBeDefined();
    }
    expect(pack.sprites.map((s) => s.asset.id)).toEqual(["ref:side_emberwake:0", "ref:side_emberwake:1"]);
    expect(pack.world.length).toBeGreaterThan(0);
    expect(pack.open).toBeUndefined();
  });

  it("several close cards: deduped, capped, closest first, indexes remapped", () => {
    const a = CARDS.side_emberwake!;
    const b: ReferenceCard = { ...a, gameId: "z_copy", outcome: { ...a.outcome, repairRounds: 5 } };
    const pack = buildPack(SIDE_PLATFORMER, [b, a])!;
    expect(pack.sources.map((s) => s.gameId)).toEqual(["side_emberwake", "z_copy"]);
    expect(pack.art).toHaveLength(Math.min(a.used.art.length, REFERENCE_TUNING.packCaps.art));
    expect(pack.enemies).toHaveLength(a.made.enemies.length);
    expect(pack.regions).toHaveLength(a.made.regions.length);
    expect(pack.sprites).toHaveLength(2);
    expect(pack.enemies.every((e) => e.from === "side_emberwake")).toBe(true);
  });

  it("region indexes point into the pack's own enemies and bosses, with the archetypes they had on their card", () => {
    const a = CARDS.side_emberwake!;
    // Copies with different enemy and boss tiers, so nothing dedupes and the caps bite.
    const copy = (id: string, bump: number): ReferenceCard => ({
      ...a, gameId: id,
      made: {
        ...a.made,
        enemies: a.made.enemies.map((e) => ({ ...e, aggression: ((e.aggression + bump) % 5) + 1, toughness: ((e.toughness + bump) % 5) + 1 })),
        bosses: a.made.bosses.map((b) => ({ ...b, toughness: ((b.toughness + bump) % 5) + 1, movement: bump % 2 ? "teleport" : b.movement })),
      },
    });
    const cards = [a, copy("y_copy", 1), copy("z_copy", 2)];
    const pack = buildPack(SIDE_PLATFORMER, cards)!;
    expect(pack.sources).toHaveLength(3);
    expect(pack.enemies).toHaveLength(Math.min(REFERENCE_TUNING.packCaps.enemies, 3 * a.made.enemies.length));
    let checked = 0;
    for (const r of pack.regions) {
      const card = cards.find((c) => c.gameId === r.from)!;
      const i = pack.regions.filter((x) => x.from === r.from).indexOf(r);
      const orig = card.made.regions[i]!;
      // Every remaining mix entry names the same archetype (and tiers) as on its card; entries capped away are dropped.
      const want = orig.mix.map((m) => card.made.enemies[m.enemy]!);
      for (const m of r.mix) {
        const { from, ...e } = pack.enemies[m.enemy]!;
        expect(want).toContainEqual(e);
        expect(e.archetype).toBe(want.find((w) => JSON.stringify(w) === JSON.stringify(e))!.archetype);
        checked++;
      }
      if (r.boss >= 0) {
        const { from, ...b } = pack.bosses[r.boss]!;
        expect(b).toEqual(card.made.bosses[orig.boss]);
      } else if (orig.boss >= 0) expect(pack.bosses.length).toBe(REFERENCE_TUNING.packCaps.bosses);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("an open-world pack carries the sandbox set-up of the best open card", () => {
    const pack = buildPack(CITY(true), Object.values(CARDS))!;
    expect(pack.open).toMatchObject({ family: "city", from: "open_saltmarrow" });
    expect(pack.regions.some((r) => r.district)).toBe(true);
  });

  it("entry types have no field that could hold a name or a line", () => {
    type Forbidden = "name" | "title" | "text" | "dialogue" | "id" | "desc" | "intro" | "lines";
    expectTypeOf<Extract<keyof PackArt, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof PackSprite, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof (ReferenceWorldArt & { from: string }), Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof ReferenceEnemy, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof ReferenceBoss, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof ReferenceRegion, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof ReferenceOpen, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof ReferencePack["sources"][number], Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<keyof ReferencePack, Forbidden>>().toEqualTypeOf<never>();
  });

  it("every string in a pack is an id, an asset id, a URL, a look from the cards or a game id", () => {
    const vocab = allVocab();
    const cards = Object.values(CARDS);
    const looks = new Set(cards.flatMap((c) => [...c.used.art, ...c.used.sprites].map((x) => x.look)));
    const lookTokens = new Set([...looks].flatMap((l) => l.split(/[^a-z0-9]+/)));
    const gameIds = new Set(cards.map((c) => c.gameId));
    const packs = [buildPack(SIDE_PLATFORMER, cards), buildPack(TOP_LANTERN, cards), buildPack(CITY(true), cards), buildPack(SURVIVAL, cards)];
    expect(packs.every(Boolean)).toBe(true);
    const ok = (path: string, v: string): boolean => {
      if (vocab.has(v) || gameIds.has(v) || looks.has(v)) return true;
      if (/^https:\/\//.test(v)) return true;
      if (/\.(asset|slot)$/.test(path)) return /^[a-z]{3}_[a-z0-9_]+$/.test(v) || /^(terrain|prop|objtype|backdrop|cap|poi)(:[a-z0-9_]+)+$/.test(v);
      if (/\.asset\.id$/.test(path)) return /^ref:[a-z0-9_]+:\d+$/.test(v);
      if (/\.asset\.tags\[\d+\]$/.test(path)) return lookTokens.has(v);
      if (/\.asset\.(colors\[\d+\]|light\.color)$/.test(path)) return /^#[0-9a-f]{6}$/i.test(v);
      return false;
    };
    for (const pack of packs) {
      const walk = (v: unknown, path: string) => {
        if (typeof v === "string") expect(ok(path, v), `${path} = "${v}"`).toBe(true);
        else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
        else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
          if (path.endsWith(".balance")) expect(["hp", "damage"]).toContain(k);
          walk(x, `${path}.${k}`);
        }
      };
      walk(pack, "pack");
    }
  });

  it("queryOf reads the request like a card does", () => {
    const req = FIXTURE_REQUESTS.open_saltmarrow!;
    const q = queryOf(req);
    expect(q.what).toMatchObject({ kind: "open", view: "top", render: "3d", family: "city" });
    // The card's keywords are the request's minus the game's own names (which a query cannot know yet).
    expect(q.what.keywords).toEqual(expect.arrayContaining(CARDS.open_saltmarrow!.what.keywords));
    expect(q.what.embedding).toBeUndefined();
    expect(queryOf({ axes: { view: "side" }, prompt: "", mature: false }).what).toMatchObject({ kind: "regional", view: "side", keywords: [] });
  });
});
