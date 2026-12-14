/**
 * The reference library end to end, with the fake model layer: a game made on an empty
 * library leaves a card; a second game of the same kind reuses what the first proved and
 * says so; a game of another kind reuses nothing; no line of the first game's story
 * reaches the second game's prompts.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, ReferenceCard } from "@gen/spec";
import { runPipelineDetailed } from "../run";
import { intake } from "../stages/intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { cardStrings, specNames } from "./card";

async function make(spec: GameSpec, gameId: string, library: ReferenceCard[] | null) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter, {});
  const h = fakeHost();
  if (library) {
    h.host.loadReferences = async () => library;
    h.host.saveReference = async () => {};
  }
  const i = await intake("a test game", h.host, { models, meter, clock });
  const r = await runPipelineDetailed({ jobId: "j", gameId, prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });
  return { ...r, models };
}

const contextOf = (models: FakeModels) => models.requests.map((r) => JSON.stringify(r)).join("\n");

describe("the reference library, end to end", () => {
  vi.setConfig({ testTimeout: 300_000 });
  // The embedding call is the only network call of the module; offline, similarity falls back to axes and keywords.
  beforeAll(() => void vi.stubGlobal("fetch", async () => Promise.reject(new Error("offline"))));
  afterAll(() => void vi.unstubAllGlobals());

  let first: Awaited<ReturnType<typeof make>>;
  let card: ReferenceCard;

  it("a game made on an empty library reuses nothing and leaves a card with no story text", async () => {
    first = await make(FIXTURES.side_emberwake!, "first", []);
    expect(first.output.reuse).toBeUndefined();
    expect(contextOf(first.models)).not.toContain("Proven in similar games");
    card = { ...first.output.reference!, gameId: "first", version: 1, at: 1 };
    expect(card.what).toMatchObject({ kind: "regional", view: "side" });
    expect(card.used.sprites.length).toBeGreaterThan(0);
    expect(card.made.enemies.length).toBeGreaterThan(0);
    const names = specNames(first.output.bundle.spec);
    // `taken` holds the game's names on purpose (kept only so later games avoid them, ruling 21): exempt by path, and only it.
    expect(card.taken?.hero).toBe(first.output.bundle.spec.player.name);
    const strings = cardStrings(card, { withTaken: true }).filter((s) => !/\.(url|file)$/.test(s.path) && !/^taken(\.|$)/.test(s.path)).map((s) => s.value.toLowerCase());
    // Whole names of more than one word: a single word of a name can also be a vocabulary id (a palette, a biome).
    for (const n of names) if (n.includes(" ")) for (const s of strings) expect(s, `card string holds the name "${n}"`).not.toContain(n.toLowerCase());
  });

  it("a second game of the same kind reuses sprites and proven set-ups, says so, and is shown none of the first game's story", async () => {
    const second = await make(FIXTURES.side_emberwake!, "second", [card]);
    // Sprites drawn for the first game are used again instead of being generated.
    const drawn = (m: FakeModels) => m.images.filter((l) => l.startsWith("sprite:")).length;
    expect(drawn(second.models)).toBeLessThan(drawn(first.models));
    expect(second.output.reuse).toBeDefined();
    expect(second.output.reuse!.games).toBe(1);
    expect(second.output.reuse!.sprites).toBeGreaterThan(0);
    expect(second.output.reuse!.combinations).toBeGreaterThan(0);
    expect(second.output.reuse!.lines.join(" ")).toMatch(/Looked at 1 published game like this one\./);
    expect(second.output.reuse!.lines.join(" ")).toMatch(/Reused \d+ sprites? made for an earlier game/);
    const reusedSlots = Object.values(second.output.bundle.assets.slots).filter((s) => s.asset.startsWith("ref:first:"));
    // A portrait slot shows its character's sprite, so slots can outnumber sprites.
    expect(reusedSlots.length).toBeGreaterThanOrEqual(second.output.reuse!.sprites);
    for (const s of reusedSlots) expect(s.url).toContain("/games/first/");

    // The writing stages were offered the proven set-ups, and only those: the block is the one thing that differs
    // from a run without references, and it holds no name, title or line of the first game.
    const withRefs = second.models.requests.filter((r) => JSON.stringify(r).includes("Proven in similar games"));
    expect(withRefs.length).toBeGreaterThan(0);
    const spec = first.output.bundle.spec;
    const story = [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.text.goal, ...spec.dialogues.flatMap((d) => d.nodes.map((n) => n.text)), ...spec.quests.flatMap((q) => [q.title, q.desc, ...q.stages.map((st) => st.text)])].filter((t) => t && t.length >= 12);
    for (const r of withRefs) {
      const text = JSON.stringify(r);
      const at = text.indexOf("# Proven in similar games");
      // The block runs to the end of the JSON string it sits in (the second game is the same fixture, so its own
      // brief, further on in the request, does hold these lines).
      const block = text.slice(at, text.indexOf('","', at));
      expect(block.length).toBeGreaterThan(200);
      for (const line of story) expect(block).not.toContain(line);
      for (const n of specNames(spec)) if (n.includes(" ")) expect(block).not.toContain(n);
    }
    expect(second.output.reference!.what.kind).toBe("regional");
  });

  it("the request wins over a reference that contradicts it: what the designer wrote ships, whatever the pack offered", async () => {
    // A close game whose proven set-ups are the opposite of this request's: only brutes at the top tier, a
    // different boss, and sprites described as something else entirely.
    const contrary: ReferenceCard = {
      ...card,
      made: {
        ...card.made,
        enemies: card.made.enemies.map((e) => ({ ...e, archetype: "brute", toughness: 5, speed: 1, power: 5, aggression: 5 })),
        bosses: card.made.bosses.map((b) => ({ ...b, movement: "hover", toughness: 5, phases: [{ untilHpPct: 0, attacks: [{ pattern: "ring", power: 5, speed: 5, element: "fire" }] }] })),
      },
      used: { ...card.used, sprites: card.used.sprites.map((sp) => ({ ...sp, look: "enormous purple squid with a top hat" })) },
    };
    const run = await make(FIXTURES.side_emberwake!, "contrary", [contrary]);
    // The designer was shown the set-ups...
    expect(contextOf(run.models)).toContain("Proven in similar games");
    expect(contextOf(run.models)).toContain("The creator's request and choices always win over them.");
    // ...and the game is the one written for this request: the same as with no library at all, art aside.
    const logic = (spec: GameSpec) => ({
      enemies: spec.enemies.map((e) => ({ ...e, look: e.look.tags })), bosses: spec.bosses.map((b) => ({ ...b, look: b.look.tags })),
      regions: spec.regions, quests: spec.quests, dialogues: spec.dialogues, player: { ...spec.player, look: spec.player.look.tags }, meta: spec.meta, text: spec.text,
    });
    expect(logic(run.output.bundle.spec)).toEqual(logic(first.output.bundle.spec));
    // A sprite whose description does not match what this game asked for is not reused.
    expect(Object.values(run.output.bundle.assets.slots).some((sl) => sl.asset.startsWith("ref:"))).toBe(false);
    expect(run.output.reuse?.sprites ?? 0).toBe(0);
  });

  it("a game of another kind reuses nothing", async () => {
    const other = await make(FIXTURES.top_lanternfox!, "other", [card]);
    expect(other.output.reuse).toBeUndefined();
    expect(contextOf(other.models)).not.toContain("Proven in similar games");
    expect(Object.values(other.output.bundle.assets.slots).some((s) => s.asset.startsWith("ref:"))).toBe(false);
  });

  it("a mature game's card is not used for a game made without the confirmation", async () => {
    const other = await make(FIXTURES.side_emberwake!, "third", [{ ...card, mature: true }]);
    expect(other.output.reuse).toBeUndefined();
    expect(contextOf(other.models)).not.toContain("Proven in similar games");
  });
});
