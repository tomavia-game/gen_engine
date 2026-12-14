import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle, GameSpec } from "@gen/spec";
import { buildReferenceCard, cardStrings, cleanLook, properNames } from "./card";
import { inferAxes } from "./axes";
import { keywordsOf, stem } from "./keywords";
import { allVocab } from "./vocab.testutil";
import { FIXTURE_REQUESTS, fakeAssets, fakeReport, fixtureCard } from "./testkit";

const VOCAB = allVocab();

/** Keys of spec fields that hold story text (names, lines, descriptions, the bible). */
const TEXT_KEYS = new Set([
  "title", "tagline", "synopsis", "tone", "name", "role", "desc", "text", "intro", "bark", "defeat", "goal", "loop", "fantasy", "twist",
  "personality", "voice", "wants", "lines",
]);

/** Tables whose ids name logic, not things (rules, behaviour states, dialogue nodes, checklist entries). */
const LOGIC_TABLES = new Set(["rules", "behaviors", "states", "nodes", "checklist"]);

/** Every story string of a spec and every entity id longer than three characters. */
function storyStrings(spec: GameSpec): string[] {
  const out = new Set<string>();
  const walk = (v: unknown, key: string, table: string) => {
    if (typeof v === "string") {
      if (TEXT_KEYS.has(key) || (key === "id" && v.length > 3 && !LOGIC_TABLES.has(table))) out.add(v);
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key, key));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k, table);
  };
  walk(spec, "", "");
  // A story string that is itself a vocabulary id ("chest", "tense") is not story; it may rightly appear.
  return [...out].filter((s) => s.trim().length >= 4 && !VOCAB.has(s.toLowerCase()));
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whole-word, case-insensitive containment. */
const holds = (value: string, s: string) => new RegExp(`(^|[^a-z0-9])${escape(s.toLowerCase())}($|[^a-z0-9])`).test(value.toLowerCase());

const nameTokens = (spec: GameSpec) =>
  new Set(properNames(spec).flatMap((n) => n.toLowerCase().split(/[^a-z0-9]+/)).filter((t) => t.length >= 4 && !VOCAB.has(t)).map(stem));

describe("reference cards carry no story text", () => {
  for (const id of Object.keys(FIXTURES)) {
    it(`${id}: no name, line or id reaches the card`, () => {
      const spec = FIXTURES[id]!;
      const card = fixtureCard(id);
      const story = storyStrings(spec);
      const names = properNames(spec);
      // Every string, `taken` included, so the exemption below is the only one (ruling 21: names kept only to be avoided).
      const strings = cardStrings(card, { withTaken: true });
      expect(strings.some((s) => s.path.startsWith("taken."))).toBe(true);
      for (const { path, value } of strings) {
        const v = value.toLowerCase();
        if (/^taken(\.|$)/.test(path)) continue;
        if (/\.(url|file)$/.test(path)) continue; // sprite URLs are storage keys (REFERENCE_TEXT_FIELDS)
        if (path === "gameId") continue; // set by the test to the fixture's id; a real one is the server's random id
        if (/\.look$|\.name$|\.desc$|\.tags\[\d+\]$/.test(path)) {
          // Look tags may share an ordinary word with an enemy's or item's name; never a proper name.
          for (const n of names) expect(holds(v, n), `${path} = "${value}" holds the name "${n}"`).toBe(false);
          continue;
        }
        if (VOCAB.has(value)) continue;
        for (const s of story) expect(holds(v, s), `${path} = "${value}" holds "${s}"`).toBe(false);
      }
      const tokens = nameTokens(spec);
      for (const k of card.what.keywords) expect(tokens.has(stem(k)), `keyword ${k}`).toBe(false);
      for (const t of card.what.concept.toLowerCase().split(/[^a-z0-9]+/)) if (t.length >= 4) expect(tokens.has(stem(t)), `concept word ${t}`).toBe(false);
    });
  }

  it("records art by role and vocabulary, never by slot key; skips landmark, block and title slots", () => {
    const card = fixtureCard("open_saltmarrow");
    const spec = FIXTURES.open_saltmarrow!;
    expect(card.used.art.length).toBeGreaterThan(10);
    expect(card.used.art.find((a) => a.role === "enemy")?.vocab).toBe(spec.enemies[0]!.archetype);
    expect(card.used.art.some((a) => a.role === "vehicle" && a.vocab)).toBe(true);
    for (const w of card.used.world) expect(w.slot).toMatch(/^(terrain|prop|objtype|backdrop|cap|poi):/);
    expect(card.used.world.some((w) => w.slot.startsWith("landmark:"))).toBe(false);
    expect(JSON.stringify(card)).not.toContain("titlecard");
  });

  it("generated sprites are rewritten: positional id, look as name, no name-derived tags", () => {
    const card = fixtureCard("side_emberwake");
    expect(card.used.sprites.map((s) => s.role)).toEqual(["player", "boss"]);
    const [hero, boss] = card.used.sprites;
    expect(hero!.asset.id).toBe("ref:0");
    expect(boss!.asset.id).toBe("ref:1");
    expect(hero!.asset.name).toBe(hero!.look);
    expect(hero!.asset.tags.join(" ")).not.toContain("pim");
    expect(boss!.asset.source).toEqual({ model: "generated", sheet: "", batch: "" });
    expect(boss!.asset.roles).toEqual([FIXTURES.side_emberwake!.bosses[0]!.movement]);
    expect(hero!.url).toMatch(/^https:\/\//);
  });

  it("made and outcome: tiers, indexes and balance without ids", () => {
    const spec = FIXTURES.side_emberwake!;
    const card = fixtureCard("side_emberwake");
    expect(card.made.enemies).toHaveLength(spec.enemies.length);
    expect(card.made.bosses).toHaveLength(spec.bosses.length);
    expect(card.made.bosses[0]!.balance).toEqual({ hp: 0.8, damage: 0.9 });
    expect(card.made.bosses[0]!.fight).toEqual({ seconds: 40, hpLostPct: 36, attempts: 1 });
    expect(Object.keys(card.made.balance).every((k) => /^(enemy|boss|weapon|player)(:\d+)?\.[a-z_]+$/.test(k))).toBe(true);
    expect(card.made.balance["boss:0.hp"]).toBe(0.8);
    for (const r of card.made.regions) {
      for (const m of r.mix) expect(card.made.enemies[m.enemy]).toBeDefined();
      if (r.boss >= 0) expect(card.made.bosses[r.boss]).toBeDefined();
    }
    expect(card.outcome).toMatchObject({ verified: true, repairRounds: 1, openCodes: ["text.wordy", "pacing.long"], playtest: { seconds: 413, deaths: 1, skill: "mid" } });
  });

  it("open worlds: family, systems, vehicles, recipes and missions", () => {
    const city = fixtureCard("open_saltmarrow");
    expect(city.what).toMatchObject({ kind: "open", view: "top", render: "3d", family: "city" });
    expect(city.mature).toBe(true);
    expect(city.made.open!.systems).toEqual(expect.arrayContaining(["explore", "life", "story", "wanted", "vehicles"]));
    expect(city.made.open!.missions.some((m) => m.story)).toBe(true);
    const vale = fixtureCard("open_sundered_vale");
    expect(vale.made.open!.recipes.some((r) => r.tier > 0 && r.station === "station")).toBe(true);
  });

  it("uses the tone axis, never the spec's tone prose; inferred axes for old games", () => {
    const card = fixtureCard("side_emberwake");
    expect(card.what.axes.tone).toBe("heroic");
    expect(JSON.stringify(card)).not.toContain(FIXTURES.side_emberwake!.meta.tone);
    const old = fixtureCard("open_saltmarrow", { withRequest: false });
    expect(old.what.axes).toMatchObject({ genre: "city_sandbox", structure: "open_world", view: "top" });
    expect(old.what.keywords.length).toBeGreaterThan(3);
    expect(inferAxes(FIXTURES.side_emberwake!)).toMatchObject({ view: "side", structure: "stages" });
  });

  it("is deterministic and reads no clock or randomness", () => {
    const random = vi.spyOn(Math, "random").mockImplementation(() => { throw new Error("Math.random"); });
    const now = vi.spyOn(Date, "now").mockImplementation(() => { throw new Error("Date.now"); });
    try {
      for (const id of Object.keys(FIXTURES)) expect(fixtureCard(id)).toEqual(fixtureCard(id));
      const spec = FIXTURES.top_lanternfox!;
      const bundle: GameBundle = { spec, assets: fakeAssets(spec), balance: {} };
      const a = buildReferenceCard({ bundle, report: fakeReport(spec) });
      expect(a).toEqual(buildReferenceCard({ bundle, report: fakeReport(spec) }));
      expect(a).toMatchObject({ gameId: "", version: 0, at: 0 });
      expect(a.what.embedding).toBeUndefined();
    } finally {
      random.mockRestore();
      now.mockRestore();
    }
  });
});

describe("keywords", () => {
  it("drops stopwords, mid-sentence capitals and protected names", () => {
    expect(keywordsOf("Make a game where Juno Vale steals cars in a neon city, like Grand Theft Auto.")).toEqual(["steals", "cars", "neon", "city"]);
    expect(keywordsOf("I want a Mario platformer with mushrooms. Mario jumps!")).toEqual(["platformer", "mushrooms", "jumps"]);
    expect(keywordsOf("Knights. A knight, knights and dragons")).toEqual(["knights", "knight", "dragons"]);
    expect(keywordsOf("")).toEqual([]);
    expect(keywordsOf("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen dragons").length).toBeLessThanOrEqual(16);
  });

  it("the fixture requests lose every name", () => {
    expect(fixtureCard("open_saltmarrow").what.keywords).not.toContain("saltmarrow");
    expect(fixtureCard("open_saltmarrow").what.keywords).not.toContain("rook");
    expect(fixtureCard("top_lanternfox").what.keywords).not.toContain("zelda");
    expect(FIXTURE_REQUESTS.side_emberwake!.prompt).toContain("Emberwake");
    expect(fixtureCard("side_emberwake").what.keywords).not.toContain("emberwake");
  });

  it("cleanLook removes proper names and capitalised words", () => {
    expect(cleanLook("Small armoured knight in the colours of Emberwake, red plume", ["Emberwake"])).toBe("small armoured knight in the colours of, red plume");
    expect(cleanLook("A tall fox with Rook's coat", [])).toBe("a tall fox with coat");
  });

  it("cleanLook strips two- and three-letter names as whole words only", () => {
    expect(cleanLook("fen the otter by a wooden fence", ["Fen"])).toBe("the otter by a wooden fence");
    expect(cleanLook("nib's tiny quill, bo staff, boat", ["Nib", "Bo"])).toBe("tiny quill, staff, boat");
    expect(cleanLook("FEN in a fen-green cloak", ["Fen"])).toBe("in a -green cloak");
  });
});

describe("where a card's subject comes from (so a republished game can be a reference)", () => {
  const spec = FIXTURES.side_emberwake!;
  const bundleOf = (s: GameSpec): GameBundle => ({ spec: s, assets: fakeAssets(s, "g"), balance: {} });

  it("with the creator's request: the request's words", () => {
    const card = buildReferenceCard({ bundle: bundleOf(spec), prompt: FIXTURE_REQUESTS.side_emberwake!.prompt });
    expect(card.what.subject).toBe("request");
  });

  it("from a bundle alone: the game's own fantasy line, tagline and synopsis, never its look tags, and no name", () => {
    const card = buildReferenceCard({ bundle: bundleOf(spec) });
    expect(card.what.subject).toBe("text");
    const brief = (spec as { brief?: { fantasy?: string; twist?: string } }).brief;
    const text = `${brief?.fantasy ?? ""} ${spec.meta.tagline} ${spec.meta.synopsis ?? ""} ${brief?.twist ?? ""}`.toLowerCase();
    // Every keyword is a word of the game's text.
    for (const k of card.what.keywords) expect(text, `keyword ${k}`).toContain(k);
    const names = nameTokens(spec);
    for (const k of card.what.keywords) expect(names.has(stem(k)), `keyword ${k} is not a name`).toBe(false);
    // And it is close to a request about the same game, which the look-tag form never was.
    const asked = keywordsOf(FIXTURE_REQUESTS.side_emberwake!.prompt);
    expect(asked.filter((k) => card.what.keywords.map(stem).includes(stem(k))).length).toBeGreaterThan(0);
  });

  it("a game whose text says too little falls back to its look, and says so", () => {
    const bare = { ...spec, meta: { ...spec.meta, tagline: "Go.", synopsis: "" }, brief: undefined } as unknown as GameSpec;
    expect(buildReferenceCard({ bundle: bundleOf(bare) }).what.subject).toBe("look");
  });

  it("a republish keeps what the replaced card says the game is when that came from the request", () => {
    const written = { ...buildReferenceCard({ bundle: bundleOf(spec), prompt: "a lantern fox crossing a frozen marsh at night" }), gameId: "g", version: 1, at: 1 };
    const kept = buildReferenceCard({ bundle: bundleOf(spec), previous: written });
    expect(kept.what).toEqual({ ...written.what, subject: "request" });
    // A card written before the field existed, by the job that made the game: still the request's.
    const { subject: _s, ...old } = written.what;
    expect(buildReferenceCard({ bundle: bundleOf(spec), previous: { ...written, what: old } }).what.keywords).toEqual(written.what.keywords);
  });

  it("a republish replaces a look-derived subject (a card rebuilt from the bundle before this change) with the game's text", () => {
    const bare = { ...spec, meta: { ...spec.meta, tagline: "Go.", synopsis: "" }, brief: undefined } as unknown as GameSpec;
    const look = buildReferenceCard({ bundle: bundleOf(bare) });
    const { subject: _s, ...old } = look.what;
    const rebuilt = buildReferenceCard({ bundle: bundleOf(spec), previous: { ...look, what: old, gameId: "g", version: 1, at: 1 } });
    expect(rebuilt.what.subject).toBe("text");
    expect(rebuilt.what.keywords).not.toEqual(look.what.keywords);
    // The same for a card that says it is look-derived.
    expect(buildReferenceCard({ bundle: bundleOf(spec), previous: { ...look, gameId: "g", version: 1, at: 1 } }).what.subject).toBe("text");
  });
});
