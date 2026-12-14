/**
 * Storylines are always new (ruling 21): the names close published games took reach the naming
 * stages as names to avoid, never through a pack, never across the mature rule, and a name the
 * finished game still shares is reported.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, ReferenceCard } from "@gen/spec";
import { prepareRun, runPipelineDetailed } from "../run";
import { intake } from "../stages/intake";
import { stageBrief } from "../stages/design";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { buildPack, queryOf } from "./pack";
import { cardStrings, takenOf } from "./card";
import {
  NAMES_HEADER, NAMES_MAX, NAMES_NEAR_AT, briefCollisions, collisionNotes, loadTakenNames, takenNames, takenNamesBlock,
} from "./names";
import { REFERENCE_TUNING, similarity } from "./similarity";
import { FIXTURE_REQUESTS, fixtureCard, referenceHost } from "./testkit";

const SIDE = FIXTURE_REQUESTS.side_emberwake!;
const sideQuery = (mature = false) => queryOf({ axes: SIDE.axes, prompt: SIDE.prompt, mature });
const EMBER = FIXTURES.side_emberwake!;

/** A card of the emberwake fixture whose names are replaced. */
const withTaken = (over: Partial<NonNullable<ReferenceCard["taken"]>>, card = fixtureCard("side_emberwake")): ReferenceCard => ({
  ...card, taken: { ...card.taken!, ...over },
});

describe("the names a card records", () => {
  it("takenOf holds the hero, title, places, cast and quest titles of the spec", () => {
    const t = takenOf(EMBER);
    expect(t.hero).toBe(EMBER.player.name);
    expect(t.title).toBe(EMBER.meta.title);
    expect(t.places).toEqual(expect.arrayContaining(EMBER.regions.map((r) => r.name)));
    expect(t.cast).toEqual(expect.arrayContaining([...EMBER.npcs.map((n) => n.name), ...EMBER.bosses.map((b) => b.name)]));
    expect(t.quests).toEqual(expect.arrayContaining(EMBER.quests.map((q) => q.title)));
    expect(fixtureCard("side_emberwake").taken).toEqual(t);
  });

  it("cardStrings leaves `taken` out unless asked, and only `taken` holds the names", () => {
    const card = fixtureCard("side_emberwake");
    expect(cardStrings(card).some((s) => s.path.startsWith("taken"))).toBe(false);
    const all = cardStrings(card, { withTaken: true });
    expect(all.filter((s) => s.path.startsWith("taken.")).map((s) => s.value)).toContain(EMBER.player.name);
  });

  for (const id of Object.keys(FIXTURES)) {
    it(`${id}: a pack built from cards with names holds none of them`, () => {
      const req = FIXTURE_REQUESTS[id]!;
      const card = fixtureCard(id);
      const pack = buildPack(queryOf(req), [card, { ...card, gameId: `${id}_b` }]);
      expect(pack).not.toBeNull();
      const names = [card.taken!.hero, card.taken!.title, ...card.taken!.places, ...card.taken!.cast, ...card.taken!.quests].filter((n) => n.length >= 4);
      const strings: string[] = [];
      const walk = (v: unknown) => {
        if (typeof v === "string") strings.push(v.toLowerCase());
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) (strings.push(k.toLowerCase()), walk(x));
      };
      walk(pack);
      expect(strings.some((s) => s === "taken")).toBe(false);
      // URLs are storage keys (the game's id, never a name); everything else is checked whole.
      for (const n of names) for (const s of strings) if (!/^https?:/.test(s)) expect(s, `pack string holds "${n}"`).not.toBe(n.toLowerCase());
      for (const n of names.filter((x) => x.includes(" "))) expect(JSON.stringify(pack).toLowerCase()).not.toContain(n.toLowerCase());
    });
  }
});

describe("takenNames", () => {
  it("near cards give their names, hero and title first; far, other-kind and other-view cards give none", () => {
    const near = withTaken({ hero: "Nib", title: "Weight Shaft", places: ["Weight Shaft", "Low Vault"], cast: ["Ada"], quests: ["Find the Key"] });
    const lantern = fixtureCard("top_lanternfox");
    const city = fixtureCard("open_saltmarrow");
    const names = takenNames([lantern, city, near], sideQuery());
    expect(names.slice(0, 2)).toEqual(["Nib", "Weight Shaft"]);
    expect(names).toEqual(["Nib", "Weight Shaft", "Low Vault", "Ada", "Find the Key"]);
  });

  it("the bar is wider than reuse: a card of the same view and kind below useAt but above NAMES_NEAR_AT still gives names", () => {
    const card = withTaken({ hero: "Nib" });
    // The same view, kind and genre, another combat and structure, no shared keyword: a score between the two bars.
    const far = { ...card, what: { ...card.what, axes: { ...card.what.axes, combat: "ranged", structure: "arena" }, keywords: ["unrelated"] } };
    const score = similarity(sideQuery(), far);
    expect(score).toBeGreaterThanOrEqual(NAMES_NEAR_AT);
    expect(score).toBeLessThan(REFERENCE_TUNING.useAt);
    expect(takenNames([far], sideQuery())).toContain("Nib");
  });

  it("caps the list and dedupes ignoring case", () => {
    const many = Array.from({ length: 80 }, (_, i) => `Place ${i}`);
    const card = withTaken({ hero: "Nib", title: "NIB", places: many });
    const names = takenNames([card, { ...card, gameId: "other" }], sideQuery());
    expect(names.length).toBe(NAMES_MAX);
    expect(names.filter((n) => n.toLowerCase() === "nib")).toHaveLength(1);
  });

  it("the mature rule: a mature card's names reach only a mature request", () => {
    const card = { ...withTaken({ hero: "Nib" }), mature: true };
    expect(takenNames([card], sideQuery(false))).toEqual([]);
    expect(takenNames([card], sideQuery(true))).toContain("Nib");
  });

  it("cards without `taken` (written before it existed) give nothing", () => {
    const { taken: _t, ...old } = fixtureCard("side_emberwake");
    expect(takenNames([old as ReferenceCard], sideQuery())).toEqual([]);
  });
});

describe("loadTakenNames", () => {
  const input = { axes: SIDE.axes, prompt: SIDE.prompt, mature: false };

  it("no library, an empty one, a failing one, or PIPELINE_REFERENCES=0: no names", async () => {
    expect(await loadTakenNames({ host: referenceHost(), ...input })).toEqual([]);
    expect(await loadTakenNames({ host: referenceHost(async () => []), ...input })).toEqual([]);
    expect(await loadTakenNames({ host: referenceHost(async () => { throw new Error("db down"); }), ...input })).toEqual([]);
    const off = referenceHost(async () => [withTaken({ hero: "Nib" })]);
    off.env = { ...off.env, PIPELINE_REFERENCES: "0" };
    expect(await loadTakenNames({ host: off, ...input })).toEqual([]);
    const art = referenceHost(async () => [withTaken({ hero: "Nib" })]);
    art.env = { ...art.env, PIPELINE_REFERENCES: "art" };
    expect(await loadTakenNames({ host: art, ...input })).toContain("Nib");
  });

  it("goes on without the names when the cards are slow", async () => {
    const logs: string[] = [];
    const slow = referenceHost(() => new Promise((r) => setTimeout(() => r([withTaken({ hero: "Nib" })]), 200)));
    expect(await loadTakenNames({ host: slow, ...input, timeoutMs: 20, log: (s) => logs.push(s) })).toEqual([]);
    expect(logs.join("\n")).toContain("slow");
  });
});

describe("the names block and collisions", () => {
  it("is empty without names and plain with them", () => {
    expect(takenNamesBlock([])).toBe("");
    expect(takenNamesBlock(undefined)).toBe("");
    const b = takenNamesBlock(["Nib", "Weight Shaft"]);
    expect(b).toBe(`${NAMES_HEADER}\nNames already used by other published games. This game needs its own: do not use any of these for the hero, a character, a place, a quest or the title: Nib, Weight Shaft.\nIts story and characters must also be its own, not a retelling.`);
  });

  it("matches whole names ignoring case", () => {
    expect(briefCollisions({ title: "The Ember", player: { name: " nib " } }, ["Nib", "Ember"])).toEqual([{ what: "hero", name: "nib" }]);
    expect(briefCollisions({ title: "Nibbler", player: { name: "Nibs" } }, ["Nib"])).toEqual([]);
    expect(collisionNotes(EMBER, [EMBER.regions[0]!.name.toUpperCase()])).toEqual([`name also used by another published game: ${EMBER.regions[0]!.name} (place)`]);
    expect(collisionNotes(EMBER, [])).toEqual([]);
  });
});

/* ------------------------------------------------------- with the fake model layer */

async function prepared(spec: GameSpec, library: ReferenceCard[] | null, opts: { mature?: boolean } = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const h = fakeHost();
  if (library) h.host.loadReferences = async () => library;
  const i = await intake("a test game", h.host, { models, meter, clock });
  const state = opts.mature ? { ...(i.state as object), mature: ["violence"] } : i.state;
  const { run } = await prepareRun({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: state, seed: 7, ...(opts.mature ? { mature: true } : {}) }, h.host, { models, meter, clock });
  return { run, models };
}

describe("the naming stages", () => {
  vi.setConfig({ testTimeout: 120_000 });

  it("no library, or a library with no near card: the brief request is byte-identical and run.takenNames unset", async () => {
    const none = await prepared(EMBER, null);
    const far = await prepared(EMBER, [fixtureCard("top_lanternfox")]);
    expect(none.run.takenNames).toBeUndefined();
    expect(far.run.takenNames).toBeUndefined();
    await stageBrief(none.run);
    await stageBrief(far.run);
    const brief = (m: FakeModels) => m.requests.filter((q) => q.label === "brief");
    expect(brief(far.models)).toEqual(brief(none.models));
    expect(brief(none.models)).toHaveLength(1);
    expect(brief(none.models)[0]!.context ?? "").not.toContain(NAMES_HEADER);
  });

  it("a near card's names go to the brief's context after the design context, and nowhere else in it", async () => {
    const none = await prepared(EMBER, null);
    const named = await prepared(EMBER, [withTaken({ hero: "Nib", title: "Weight Shaft", places: [], cast: [], quests: [] })]);
    expect(named.run.takenNames).toEqual(["Nib", "Weight Shaft"]);
    await stageBrief(none.run);
    await stageBrief(named.run);
    const a = none.models.requests.find((q) => q.label === "brief")!;
    const b = named.models.requests.find((q) => q.label === "brief")!;
    expect({ system: b.system, user: b.user, schema: b.schema }).toEqual({ system: a.system, user: a.user, schema: a.schema });
    expect(b.context).toBe(`${a.context}\n\n${takenNamesBlock(["Nib", "Weight Shaft"])}`);
  });

  it("the mature rule for names: a mature card's names reach a mature run only", async () => {
    const card = { ...withTaken({ hero: "Nib" }), mature: true };
    expect((await prepared(EMBER, [card])).run.takenNames).toBeUndefined();
    expect((await prepared(EMBER, [card], { mature: true })).run.takenNames).toContain("Nib");
  });

  it("a brief that still uses a taken hero name is asked once more, with the collision named", async () => {
    const { run, models } = await prepared(EMBER, [withTaken({ hero: EMBER.player.name, title: "", places: [], cast: [], quests: [] })]);
    await stageBrief(run);
    const briefs = models.requests.filter((q) => q.label === "brief");
    expect(briefs).toHaveLength(2);
    expect(briefs[1]!.user).toContain(`"${EMBER.player.name}" for the hero`);
    expect(briefs[0]!.user).not.toContain("for the hero");
  });
});

describe("a whole run with a taken name", () => {
  vi.setConfig({ testTimeout: 300_000 });
  beforeAll(() => void vi.stubGlobal("fetch", async () => Promise.reject(new Error("offline"))));
  afterAll(() => void vi.unstubAllGlobals());

  async function make(library: ReferenceCard[]) {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(EMBER, clock, meter);
    const h = fakeHost();
    h.host.loadReferences = async () => library;
    h.host.saveReference = async () => {};
    const i = await intake("a test game", h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });
    return { ...r, models };
  }
  const notes = (r: Awaited<ReturnType<typeof make>>) => r.output.report.issues.filter((i) => i.code === "pipeline.note" && i.message.startsWith("name also used")).map((i) => i.message);

  it("the fake answers with the same hero again: the block was in the brief and the report says so", async () => {
    const r = await make([withTaken({ hero: EMBER.player.name, title: "", places: [], cast: [], quests: [] })]);
    expect(r.models.requests.find((q) => q.label === "brief")!.context).toContain(NAMES_HEADER);
    expect(notes(r)).toEqual([`name also used by another published game: ${EMBER.player.name} (hero)`]);
    // The card this game leaves has its own names, for the next game.
    expect(r.output.reference!.taken!.hero).toBe(EMBER.player.name);
  });

  it("a near card with other names: the block, and no note", async () => {
    const r = await make([withTaken({ hero: "Nib", title: "Weight Shaft", places: ["Low Vault"], cast: [], quests: [] })]);
    expect(r.models.requests.find((q) => q.label === "brief")!.context).toContain("Nib, Weight Shaft, Low Vault");
    expect(notes(r)).toEqual([]);
  });
});
