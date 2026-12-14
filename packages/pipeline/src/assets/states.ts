/**
 * State-visual slots (feedback round, stream B; docs/ASSETS.md "State visuals").
 *
 * Offline, no model call: after the asset stage has resolved every other slot, this adds
 *   - `fx:<name>` for each effect a reachable state needs, from effect art with the roles the art brief
 *     gives (docs/feedback/streams/b-visuals.md), and
 *   - the directional class wrecks `vehicle:_wreck_<cls>` for the six classes, from vehicle art with roles
 *     `wreck` + the class and five directions.
 * A legacy single-view wreck (`vehicle:_wreck_car|heavy|bike` as open.ts resolves it) is replaced only when a
 * directional one exists, so a library without the new art resolves exactly as before.
 */
import type { Asset, AssetManifest, FxName, GameSpec, ResolvedAssets } from "@gen/spec";
import { FX_NAMES, VISUAL_STATES, WRECK_CLASS_OF, drawnFx, isOpenWorld, openTables, slot, type WreckClass } from "@gen/spec";
import { reachableStates } from "../visuals/reach";

/** The roles that make an effect asset the art for an effect name: all of `roles`, and one of `anyOf`. */
export const FX_ROLES: Record<FxName, { roles: string[]; anyOf: string[] }> = {
  explosion: { roles: ["effect", "explosion"], anyOf: ["flipbook"] },
  // The loop, not the explosion flipbook (which also carries "fire").
  fire: { roles: ["effect", "fire", "flipbook"], anyOf: ["loop"] },
  smoke: { roles: ["effect", "smoke"], anyOf: ["flipbook"] },
  debris_metal: { roles: ["effect", "debris", "metal"], anyOf: ["debris"] },
  debris_wood: { roles: ["effect", "debris", "wood"], anyOf: ["debris"] },
  debris_stone: { roles: ["effect", "debris", "stone"], anyOf: ["debris"] },
  scorch: { roles: ["effect", "scorch"], anyOf: ["decal"] },
  water_blast: { roles: ["effect", "splash"], anyOf: ["flipbook"] },
};

/** Effect art for a name, best first (by id: the library holds one or two of each). */
export function fxPool(manifest: AssetManifest, name: FxName): Asset[] {
  const r = FX_ROLES[name];
  return manifest.assets
    .filter((a) => a.kind === "effect" && r.roles.every((x) => a.roles.includes(x)) && r.anyOf.some((x) => a.roles.includes(x)))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** A wreck drawn from every heading: five directional frames. */
export const isDirectionalWreck = (a: Asset | undefined): boolean => !!a && a.roles.includes("wreck") && (a.dirs ?? 0) >= 5 && (a.frames.dir?.length ?? 0) >= 5;

/** Directional wreck art for a class, best first. */
export function wreckPool(manifest: AssetManifest, cls: WreckClass): Asset[] {
  // Art that says it is directional (role `dirs`) first, then by id.
  const tagged = (a: Asset) => (a.roles.includes("dirs") ? 0 : 1);
  return manifest.assets.filter((a) => a.kind === "vehicle" && a.roles.includes(cls) && isDirectionalWreck(a)).sort((a, b) => tagged(a) - tagged(b) || a.id.localeCompare(b.id));
}

const pick = (pool: Asset[]): ResolvedAssets["slots"][string] => ({ asset: pool[0]!.id, ...(pool.length > 1 ? { alts: pool.slice(1).map((a) => a.id) } : {}) });

/**
 * Add the state-visual slots a game's mechanics reach to `slots` (in place), and return the keys it set.
 * The one call site is the asset stage's `AssetJob.finish` (resolve.ts), after every other slot is resolved.
 */
export function resolveStateSlots(spec: GameSpec, manifest: AssetManifest, slots: ResolvedAssets["slots"]): string[] {
  const set: string[] = [];
  const fx = new Set<FxName>();
  // The effects a reached state draws: its row's (a wreck's scorch mark, a blast's metal debris) and its slots' (a boat's water blast).
  const rows = new Map(VISUAL_STATES.map((r) => [r.id, r]));
  for (const n of reachableStates(spec)) {
    for (const name of rows.get(n.state)?.fx ?? []) fx.add(name);
    for (const k of n.slots) if (k.startsWith("fx:")) fx.add(k.slice(3) as FxName);
  }
  // Only the effects this kind of game's renderers draw from art (DRAWN_FX): a slot nobody draws would make
  // the plan call a stand-in "matched".
  const drawn = new Set<FxName>(drawnFx(isOpenWorld(spec)));
  for (const name of FX_NAMES) {
    if (!fx.has(name) || !drawn.has(name)) continue;
    const pool = fxPool(manifest, name);
    if (!pool.length) continue;
    slots[slot.fx(name)] = pick(pool);
    set.push(slot.fx(name));
  }
  if (isOpenWorld(spec)) {
    const classes = new Set<WreckClass>();
    for (const v of openTables(spec).vehicles) {
      const w = WRECK_CLASS_OF[v.kind];
      if (w) classes.add(w.cls);
    }
    for (const cls of [...classes].sort()) {
      const pool = wreckPool(manifest, cls);
      if (!pool.length) continue; // the legacy single view (if any) stays as open.ts resolved it
      slots[slot.wreck(cls)] = pick(pool);
      set.push(slot.wreck(cls));
    }
  }
  return set;
}
