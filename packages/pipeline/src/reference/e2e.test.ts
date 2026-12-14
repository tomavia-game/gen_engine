/**
 * The reference library end to end, with the fake model layer: a game made on an empty
 * library leaves a card; a second game of the same kind reuses what the first proved and
 * says so; a game of another kind reuses nothing; no line of the first game's story
 * reaches the second game's prompts. PIPELINE_REFERENCES decides what is used: "all" offers the
 * set-ups, "art" (the default) only reuses art, "0" makes no check at all.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { libraryUnreadNote, libraryUnreadReuse, type GameSpec, type ReferenceCard } from "@gen/spec";
import { buildRecordOf, runPipelineDetailed } from "../run";
import { intake } from "../stages/intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { cardStrings, specNames } from "./card";

async function make(spec: GameSpec, gameId: string, library: ReferenceCard[] | null | Error | "never", mode: string | null = "all") {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter, {});
  const h = fakeHost(mode === null ? {} : { env: { PIPELINE_REFERENCES: mode } });
  let loads = 0;
  if (library) {
    h.host.loadReferences = async () => {
      loads++;
      if (library instanceof Error) throw library;
      if (library === "never") return new Promise<ReferenceCard[]>(() => {});
      return library;
    };
    h.host.saveReference = async () => {};
  }
  const i = await intake("a test game", h.host, { models, meter, clock });
  const r = await runPipelineDetailed({ jobId: "j", gameId, prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });
  return { ...r, models, loads: () => loads };
}

const contextOf = (models: FakeModels) => models.requests.map((r) => JSON.stringify(r)).join("\n");

describe("the reference library, end to end", () => {
  vi.setConfig({ testTimeout: 300_000 });
  // The embedding call fails (offline, so similarity falls back to axes and keywords); the first game's sprites are
  // served from its storage, so a reused sprite's bytes can be copied into the new game.
  const fetched: string[] = [];
  beforeAll(() => void vi.stubGlobal("fetch", async (url: string | URL | Request) => {
    const u = String(url);
    fetched.push(u);
    if (!u.startsWith("https://cdn.example/games/first/")) throw new Error("offline");
    return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]), { headers: { "content-type": "image/png" } });
  }));
  afterAll(() => void vi.unstubAllGlobals());

  let first: Awaited<ReturnType<typeof make>>;
  let card: ReferenceCard;
  let reusedSprites = 0;

  it("a game made on an empty library reuses nothing and leaves a card with no story text", async () => {
    first = await make(FIXTURES.side_emberwake!, "first", []);
    expect(first.output.reuse).toBeUndefined();
    // Read and empty is on the record, in the notes and as a countable field: not the same as never read.
    expect(buildRecordOf(first.output, first.debug).references).toEqual({ mode: "all", state: "empty", cards: 0, compared: 0, bar: 0.62 });
    expect(first.debug.notes).toContain("references: mode all; 0 cards read, 0 compared; the library is empty");
    expect(contextOf(first.models)).not.toContain("Proven in similar games");
    // The human stage of verify is code, not a model, so it runs under the fake model layer too:
    // the card says the first game passed it, which is what lets a later game be shown its set-ups.
    expect(first.output.reference!.outcome.human).toMatchObject({ verdict: "ok", difficulty: "standard" });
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
    // Sprites drawn for the first game are used again instead of being generated: no reused slot is drawn again.
    // (The image a reuse frees goes to the next slot in the plan's order, stream B, so the count may stay the same.)
    const drawn = (m: FakeModels) => m.images.filter((l) => l.startsWith("sprite:")).map((l) => l.slice("sprite:".length));
    const reusedKeys = Object.entries(second.output.bundle.assets.slots).filter(([, s]) => s.asset.startsWith("ref:")).map(([k]) => k);
    expect(reusedKeys.length).toBeGreaterThan(0);
    for (const k of reusedKeys) expect(drawn(second.models)).not.toContain(k);
    expect(drawn(second.models).length).toBeLessThanOrEqual(drawn(first.models).length);
    expect(second.output.reuse).toBeDefined();
    expect(second.output.reuse!.games).toBe(1);
    // The record says what was read, what was closest and what the game took.
    const check = buildRecordOf(second.output, second.debug).references!;
    expect(check).toMatchObject({ mode: "all", state: "used", cards: 1, compared: 1, closest: { gameId: "first" }, sources: [{ gameId: "first" }], took: { sprites: second.output.reuse!.sprites, setups: second.output.reuse!.combinations } });
    expect(second.debug.notes.filter((n) => n.startsWith("references:")).at(-1)).toMatch(/^references: mode all; 1 card read, 1 compared; closest first \d\.\d\d \(bar 0\.62.*\); close enough: first \d\.\d\d; took art \d+, world \d+, sprites \d+, set-ups \d+$/);
    expect(second.output.report.issues.some((i) => i.code === "pipeline.note" && /; took art/.test(i.message))).toBe(true);
    expect(second.output.reuse!.sprites).toBeGreaterThan(0);
    expect(second.output.reuse!.combinations).toBeGreaterThan(0);
    expect(second.output.reuse!.lines.join(" ")).toMatch(/Looked at 1 published game like this one\./);
    expect(second.output.reuse!.lines.join(" ")).toMatch(/Reused \d+ sprites? made for an earlier game/);
    // Reused sprites are named by their bytes' hash, never by the game they came from (the bundle is public).
    const reusedSlots = Object.values(second.output.bundle.assets.slots).filter((s) => s.asset.startsWith("ref:"));
    expect(reusedSlots.length).toBeGreaterThan(0);
    for (const s of reusedSlots) expect(s.asset).toMatch(/^ref:[0-9a-f]{12}(-\d+)?$/);
    for (const s of reusedSlots) expect(JSON.stringify(second.output.bundle.assets.assets[s.asset])).not.toContain("first");
    // A portrait slot shows its character's sprite, so slots can outnumber sprites.
    expect(reusedSlots.length).toBeGreaterThanOrEqual(second.output.reuse!.sprites);
    // The bytes were copied: every reused slot points at the second game's own storage, never at the first game's.
    for (const s of reusedSlots) {
      expect(s.url).toContain("/games/second/");
      expect(s.url).not.toContain("/games/first/");
      expect(second.output.bundle.assets.assets[s.asset]!.file).toBe(s.url);
    }
    expect(fetched.some((u) => u.startsWith("https://cdn.example/games/first/"))).toBe(true);
    reusedSprites = second.output.reuse!.sprites;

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

  it("by default (art only) the sprites are still reused but no stage is shown a set-up, and the note says none were", async () => {
    const run = await make(FIXTURES.side_emberwake!, "artonly", [card], null);
    expect(contextOf(run.models)).not.toContain("Proven in similar games");
    expect(run.output.reuse!.combinations).toBe(0);
    expect(run.output.reuse!.sprites).toBe(reusedSprites);
    expect(run.output.reuse!.lines.join(" ")).not.toMatch(/set-ups/);
    expect(Object.values(run.output.bundle.assets.slots).filter((s) => /^ref:[0-9a-f]{12}(-\d+)?$/.test(s.asset)).every((s) => !!s.url?.includes("/games/artonly/"))).toBe(true);
    expect(run.output.reference).toBeDefined();
  });

  it("PIPELINE_REFERENCES=0: the library is never loaded, nothing is reused, and the game still leaves a card", async () => {
    for (const mode of ["0", "off"]) {
      const run = await make(FIXTURES.side_emberwake!, "nolib", [card], mode);
      expect(run.loads()).toBe(0);
      expect(run.output.reuse).toBeUndefined();
      expect(buildRecordOf(run.output, run.debug).references).toMatchObject({ mode: "off", state: "off" });
      expect(run.debug.notes).toContain("references: mode off; the library was not read");
      expect(contextOf(run.models)).not.toContain("Proven in similar games");
      expect(Object.values(run.output.bundle.assets.slots).some((s) => s.asset.startsWith("ref:"))).toBe(false);
      expect(run.output.reference?.what.kind).toBe("regional");
    }
  });

  it("a close game that did not pass the human check lends its sprites but no set-ups, even with PIPELINE_REFERENCES=all", async () => {
    for (const human of [undefined, { verdict: "hard", difficulty: "standard" }]) {
      const { human: _h, ...outcome } = card.outcome;
      const run = await make(FIXTURES.side_emberwake!, "unproven", [{ ...card, outcome: { ...outcome, ...(human ? { human } : {}) } }]);
      expect(contextOf(run.models)).not.toContain("Proven in similar games");
      expect(run.output.reuse!.combinations).toBe(0);
      expect(run.output.reuse!.sprites).toBeGreaterThan(0);
    }
  });

  it("a library that cannot be read: the game is still made, and its reuse note, report and build record say the library was not read", async () => {
    const fault = Object.assign(new Error("not authorized: arn:aws:iam::000000000000:role/some-role"), { name: "AccessDeniedException" });
    const r = await make(FIXTURES.side_emberwake!, "unread", fault);
    expect(r.output.reuse).toEqual(libraryUnreadReuse());
    const note = libraryUnreadNote("AccessDeniedException");
    expect(r.output.report.issues.filter((i) => i.code === "pipeline.note").map((i) => i.message)).toContain(note);
    const record = buildRecordOf(r.output, r.debug);
    expect(record.notes).toContain(note);
    expect(record.references).toMatchObject({ state: "unread", why: "AccessDeniedException", cards: 0 });
    expect(JSON.stringify(record) + JSON.stringify(r.output.report)).not.toMatch(/arn:|000000000000/);
    // It still leaves its own card: the next game can use this one once the library reads again.
    expect(r.output.reference).toBeTruthy();
  });

  it("a library that is only slow: the game is made, the creator is told nothing, and the record says the library did not answer in time", async () => {
    // Real time: the run waits three seconds for the names and six for the cards.
    const r = await make(FIXTURES.side_emberwake!, "late", "never");
    expect(r.output.reuse).toBeUndefined();
    const record = buildRecordOf(r.output, r.debug);
    expect(record.references).toMatchObject({ state: "late", cards: 0 });
    const note = "references: mode all; the library did not answer in time; the game was made without references";
    expect(record.notes).toContain(note);
    expect(r.output.report.issues.some((i) => i.code === "pipeline.note" && i.message === note)).toBe(true);
    expect(r.output.reference).toBeTruthy();
  }, 60_000);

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
