/**
 * One character, one look (issue #62): a named character who is also a boss (the same id or the same name) is
 * drawn with one asset as a person and as the boss, generated once if needed, at person scale as the NPC.
 * The three characters are the study's (2026-12-14): Governor Calder (ringside-couriers), Victor Krall
 * (cannery-row) and Rumble (sky-shepherd). Set STUDY_DIR to a folder of the study's `<slug>.json` bundles to
 * run the same check on their full specs as well.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { AssetJob } from "./resolve";
import { entitySlots, personScale } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));

function job(spec: GameSpec, env: Record<string, string> = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const { host } = fakeHost({ manifest, env });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  return new AssetJob(run);
}

/** The fixture with its first NPC turned into its first boss's other self (the same id), with the study's looks. */
function twin(base: GameSpec, npcTags: string, bossTags: string, byName = false): { spec: GameSpec; npc: string; boss: string } {
  const b = base.bosses[0]!;
  const n = base.npcs[0]!;
  const npc = byName ? { ...n, name: b.name, look: { tags: npcTags } } : { ...n, id: b.id, name: b.name, look: { tags: npcTags } };
  const spec = { ...base, npcs: [npc, ...base.npcs.slice(1)], bosses: [{ ...b, look: { ...b.look, tags: bossTags } }, ...base.bosses.slice(1)] };
  return { spec, npc: `npc:${npc.id}`, boss: `boss:${b.id}` };
}

const STUDY = [
  { game: "ringside-couriers", who: "governor_calder", npc: "polished tall man, white and silver suit, glowing blue collar, slicked grey hair, cold smile", boss: "tall man in white shield suit, gold collar, glowing blue barrier, slicked silver hair" },
  { game: "cannery-row", who: "victor_krall", npc: "tall man in a cream three-piece suit, slicked silver hair, black gloves, blood-stained apron over suit", boss: "broad man in white suit, red tie, slicked grey hair, gutting hook, machine gun" },
  { game: "sky-shepherd", who: "rumble", npc: "giant thunder spirit, swirling grey storm cloud body, glowing yellow eyes, lightning crown", boss: "huge lonely thunder spirit, dark purple storm cloud body, glowing yellow eyes, lightning mane" },
];

async function resolveTwin(spec: GameSpec, npc: string, boss: string, env: Record<string, string> = {}) {
  const assets = job(spec, env);
  assets.startEarly(spec);
  const { resolved } = await assets.finish(spec);
  const n = resolved.slots[npc]!, b = resolved.slots[boss]!;
  expect(n.asset).toBe(b.asset);
  expect(n.url).toBe(b.url);
  const portrait = resolved.slots[`portrait:${npc.slice(4)}`];
  if (portrait) expect(portrait.asset).toBe(b.asset);
  const tiles = (resolved.assets[b.asset] ?? byId.get(b.asset))!.tiles;
  expect(n.scale ?? 1).toBe(personScale(tiles));
  return { n, b };
}

describe("a character who is an NPC and a boss has one look (#62)", () => {
  const fixtures = ["open_saltmarrow", "side_emberwake"].filter((k) => FIXTURES[k]?.bosses.length && FIXTURES[k]?.npcs.length);

  for (const f of fixtures) {
    it.each(STUDY)(`${f}: $who as a person and as the boss is one asset`, async ({ npc, boss }) => {
      const t = twin(FIXTURES[f]!, npc, boss);
      await resolveTwin(t.spec, t.npc, t.boss);
    });
  }

  it("matched by name too, and with no images the library asset is shared", async () => {
    const t = twin(FIXTURES[fixtures[0]!]!, STUDY[1]!.npc, STUDY[1]!.boss, true);
    expect(entitySlots(t.spec).find((n) => n.key === t.npc)?.sameAs).toBe(t.boss);
    const { b } = await resolveTwin(t.spec, t.npc, t.boss, { PIPELINE_NO_IMAGES: "1" });
    expect(b.asset.startsWith("gen:")).toBe(false);
  });

  it("a boss sprite generated for this game is the NPC's too, drawn at person scale", async () => {
    // A boss nothing in the library draws (a tabby cat): its sprite is generated.
    const t = twin(FIXTURES[fixtures[0]!]!, "small grey tabby cat in a waistcoat", "huge grey tabby cat in a waistcoat");
    const { n, b } = await resolveTwin(t.spec, t.npc, t.boss);
    expect(b.asset).toBe(t.boss.replace(/^/, "gen:"));
    expect(n.scale).toBeLessThan(1);
  });

  const dir = process.env.STUDY_DIR;
  it.skipIf(!dir)("the study's own games", async () => {
    for (const s of STUDY) {
      const file = path.join(dir!, `${s.game}.json`);
      if (!existsSync(file)) continue;
      const spec = (JSON.parse(readFileSync(file, "utf8")) as { spec: GameSpec }).spec;
      await resolveTwin(spec, `npc:${s.who}`, `boss:${s.who}`);
    }
  });
});
