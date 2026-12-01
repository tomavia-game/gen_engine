import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameSpec } from "@gen/spec";
import { entitySlots, worldSlotNeeds } from "./slots";
import { allNeeds, rank, resolveAssetsOffline, resolveNeeds } from "./offline";
import { AssetJob, applyToSpec } from "./resolve";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;
const top = FIXTURES.top_lanternfox!;

describe("slot enumeration", () => {
  it("lists entity slots for every visible thing", () => {
    const keys = entitySlots(side).map((s) => s.key);
    for (const k of ["player", "portrait:player", "boss:rime_warden", "npc:old_tamsin", "portrait:old_tamsin", "item:beacon_key", "weapon:watch_blade", "proj:ember_shot", "proj:icicle_imp", "object:beacon", "objtype:door:mountain"]) expect(keys).toContain(k);
    for (const e of side.enemies) expect(keys).toContain(`enemy:${e.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("takes world slots from the generated world", () => {
    const keys = worldSlotNeeds(side).needs.map((n) => n.key);
    for (const k of ["terrain:forest:ground", "terrain:forest:platform", "cap:snow", "backdrop:mountain:far", "prop:forest:tall", "landmark:keepers_hut"]) expect(keys).toContain(k);
    const topKeys = worldSlotNeeds(top).needs.map((n) => n.key);
    expect(topKeys).toContain("terrain:dungeon:wall");
    expect(topKeys.some((k) => k.startsWith("cap:"))).toBe(false);
  });

  it("ranks generation priority hero > final boss > signature enemies", () => {
    const needs = entitySlots(side).filter((n) => n.genPriority > 0).sort((a, b) => b.genPriority - a.genPriority);
    expect(needs.map((n) => n.key).slice(0, 2)).toEqual(["player", "boss:rime_warden"]);
    expect(needs.slice(2).every((n) => n.kind === "enemy")).toBe(true);
  });
});

describe("offline resolution against the real library", () => {
  for (const [name, spec] of Object.entries(FIXTURES) as [string, GameSpec][]) {
    it(`${name}: every slot resolves, world decor with alternates`, () => {
      const { needs } = allNeeds(spec);
      const r = resolveAssetsOffline(spec, manifest, "https://cdn/library");
      const missing = needs.filter((n) => !r.slots[n.key]?.asset).map((n) => n.key);
      expect(missing).toEqual([]);
      for (const n of needs.filter((x) => x.key.startsWith("prop:"))) expect(r.slots[n.key]!.alts?.length ?? 0, n.key).toBeGreaterThanOrEqual(1);
      for (const s of Object.values(r.slots)) for (const id of [s.asset, ...(s.alts ?? [])]) expect(r.assets[id], id).toBeTruthy();
      // World slots are exactly right for their biome and role (regional games; an open world's district
      // terrain may fall back to a near texture of another set, e.g. a factory road drawn as a factory path).
      if (name in OPEN_FIXTURES) return;
      for (const n of needs.filter((x) => x.world && x.biome && x.role)) {
        const a = byId.get(r.slots[n.key]!.asset)!;
        expect(a.biomes.includes(n.biome!) && a.roles.includes(n.role!), `${n.key} -> ${a.id}`).toBe(true);
      }
    });
  }

  it("object slots pick the family that suits the biome", () => {
    const r = resolveAssetsOffline(top, manifest, "");
    expect(r.slots["objtype:door:dungeon"]!.asset).toBe("obj_door_crypt");
    expect(r.slots["objtype:door:village"]!.asset).toBe("obj_door_wood");
  });

  it("creatures match their archetype: flyers fly, brutes are heavy, bosses are bosses", () => {
    const need = (archetype: string, flying: boolean, tags: string) => ({ ...entitySlots({ ...side, enemies: [{ ...side.enemies[0]!, archetype: archetype as never, flying, look: { tags } }] }).find((n) => n.kind === "enemy")! });
    const flyer = rank(manifest, need("flyer", true, "glowing swamp bat"), 1)[0]!.asset;
    expect(flyer.roles.some((r) => r === "flying" || r === "flyer")).toBe(true);
    const brute = rank(manifest, need("brute", false, "huge stone golem"), 1)[0]!.asset;
    expect(brute.roles).toContain("brute");
    const boss = resolveAssetsOffline(side, manifest, "").slots["boss:rime_warden"]!;
    expect(byId.get(boss.asset)!.kind).toBe("boss");
  });

  it("enemies get distinct assets where a close alternative exists", () => {
    const picks = resolveNeeds(manifest, entitySlots(top));
    const ids = top.enemies.map((e) => picks.get(`enemy:${e.id}`)!.slot.asset);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("portraits reuse their character", () => {
    const r = resolveAssetsOffline(side, manifest, "");
    expect(r.slots["portrait:old_tamsin"]!.asset).toBe(r.slots["npc:old_tamsin"]!.asset);
    expect(byId.get(r.slots["player"]!.asset)!.roles).toContain("hero");
  });

  it("rematch rotates to the next alternate and look refs follow the slots", () => {
    const r = { base: "", slots: { "prop:forest:tall": { asset: "a", alts: ["b"] } }, assets: {} };
    expect(AssetJob.rematch(r, "prop:forest:tall")).toBe(true);
    expect(r.slots["prop:forest:tall"]).toEqual({ asset: "b", alts: ["a"] });
    const s = applyToSpec(side, { base: "", slots: { player: { asset: "chr_knight", hue: 40 }, titlecard: { asset: "gen:titlecard", url: "u" } }, assets: {} });
    expect(s.player.look).toMatchObject({ asset: "chr_knight", hue: 40 });
    expect(s.look.titleCard).toBe("gen:titlecard");
  });
});
