/**
 * Resolve every slot a game needs straight from the library manifest, with no
 * model call: entity slots by searching on the spec's look tags and kind,
 * world slots by biome and role with alternates. Mirrors the pipeline's asset
 * stage closely enough to judge the renderer with real art.
 */
import type { Asset, AssetKind, AssetManifest, BuiltWorld, GameSpec, ResolvedAssets } from "@gen/spec";
import { searchLibrary } from "@gen/assets/search";
import { listSlots } from "@gen/worldgen";
import { entitySlots, type SlotNeed } from "@gen/pipeline/assets/slots";
import { areaSlotKeys } from "../src/render2d/Renderer2D";

type Slot = ResolvedAssets["slots"][string];

/** A need for any slot key, parsed the way the asset stage does. */
function needFor(key: string, spec: GameSpec): SlotNeed | null {
  const [head, a = "", b = ""] = key.split(":");
  switch (head) {
    case "terrain":
      return { key, kind: "texture", text: `${a} ${b} texture`, biome: a, role: b, world: true, genPriority: 0 };
    case "cap":
      return { key, kind: "cap", text: `${a} top edge`, biome: a, world: true, genPriority: 0 };
    case "backdrop":
      return { key, kind: "backdrop", text: `${a} ${b} backdrop`, biome: a, role: b, world: true, genPriority: 0 };
    case "prop":
      return { key, kind: "prop", text: `${a} ${b}`, biome: a, role: b, world: true, genPriority: 0 };
    case "objtype":
      return { key, kind: "prop", text: `${a.replace(/_/g, " ")} ${b}`, biome: b, role: a, world: true, genPriority: 0 };
    case "landmark": {
      const r = spec.regions.find((x) => x.landmarks.some((l) => l.id === a));
      const l = r?.landmarks.find((x) => x.id === a);
      return { key, kind: "prop", text: l ? `${l.name} ${l.tags}` : a, biome: r?.biome, role: "structure", world: true, genPriority: 0 };
    }
    default:
      return null;
  }
}

function search(m: AssetManifest, n: SlotNeed, k: number): Asset[] {
  const kinds: AssetKind[] = n.kind === "character" ? ["character"] : [n.kind];
  let hits = searchLibrary(m, { text: n.text, kinds, biome: n.biome, role: n.role }, k);
  if (!hits.length && n.role) hits = searchLibrary(m, { text: n.text, kinds, biome: n.biome }, k);
  if (!hits.length && n.biome) hits = searchLibrary(m, { text: n.text, kinds }, k);
  return hits.map((h) => h.asset);
}

export function resolveFromLibrary(manifest: AssetManifest, spec: GameSpec, world: BuiltWorld, base: string): ResolvedAssets {
  const slots: Record<string, Slot> = {};
  const used = new Map<string, number>();
  const assets: Record<string, Asset> = {};
  const keep = (a: Asset) => (assets[a.id] = a);

  for (const n of entitySlots(spec)) {
    if (n.world || n.kind === "portrait") continue;
    const need = n.key === "player" ? { ...n, role: "hero" } : n.key.startsWith("npc:") ? { ...n, role: "npc" } : n;
    const hits = search(manifest, need, 4);
    // Prefer an asset not already used by another entity, so a cast does not share one sprite.
    const pick = hits.find((h) => !used.has(h.id)) ?? hits[0];
    if (!pick) continue;
    const times = used.get(pick.id) ?? 0;
    used.set(pick.id, times + 1);
    keep(pick);
    // A reused sprite gets a hue rotation so the two read as different creatures.
    slots[n.key] = { asset: pick.id, ...(times ? { hue: ((times * 137) % 300) - 150 } : {}) };
  }

  const keys = new Set<string>(listSlots(world));
  for (const a of Object.values(world.areas)) for (const k of areaSlotKeys(spec, a)) keys.add(k);
  for (const key of keys) {
    if (slots[key]) continue;
    const n = needFor(key, spec);
    if (!n) continue;
    const hits = search(manifest, n, n.kind === "prop" ? 5 : 3);
    if (!hits.length) continue;
    for (const h of hits) keep(h);
    // Biome-specific art first; alternates only from the same pool so scenery stays coherent.
    // and only assets that actually carry the role (a "small" slot must not pick a hut).
    const same = hits.filter((h) => !n.biome || h.biomes.includes(n.biome));
    let pool = same.length ? same : hits;
    // Tall scenery prefers real trees (a village "tall" slot should not plant maypoles in a tree line).
    const want = n.role === "tall" && pool.some((h) => h.roles.includes("tree")) ? "tree" : n.role;
    const roled = want ? pool.filter((h) => h.roles.includes(want)) : [];
    if (roled.length) pool = roled;
    else if (n.role === "small" || n.role === "bush" || n.role === "rock") {
      // No asset carries the role: at least keep to the right size (a "small" slot must not plant a tavern).
      const sized = pool.filter((h) => h.tiles <= (n.role === "small" ? 1 : 1.6));
      if (sized.length) pool = sized;
    }
    const alts = key.startsWith("prop:") && pool.length > 1 ? { alts: pool.slice(1).map((h) => h.id) } : {};
    slots[key] = { asset: pool[0]!.id, ...alts };
  }
  return { base, slots, assets };
}
