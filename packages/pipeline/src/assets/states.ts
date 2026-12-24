import type { Asset, AssetManifest, FxName, GameSpec, ResolvedAssets } from "@gen/spec";
import { FX_NAMES, VISUAL_STATES, WRECK_CLASS_OF, drawnFx, isOpenWorld, openTables, slot, type WreckClass } from "@gen/spec";
import { reachableStates } from "../visuals/reach";

export const FX_ROLES: Record<FxName, { roles: string[]; anyOf: string[] }> = {
  explosion: { roles: ["effect", "explosion"], anyOf: ["flipbook"] },
  fire: { roles: ["effect", "fire", "flipbook"], anyOf: ["loop"] },
  smoke: { roles: ["effect", "smoke"], anyOf: ["flipbook"] },
  debris_metal: { roles: ["effect", "debris", "metal"], anyOf: ["debris"] },
  debris_wood: { roles: ["effect", "debris", "wood"], anyOf: ["debris"] },
  debris_stone: { roles: ["effect", "debris", "stone"], anyOf: ["debris"] },
  scorch: { roles: ["effect", "scorch"], anyOf: ["decal"] },
  water_blast: { roles: ["effect", "splash"], anyOf: ["flipbook"] },
};

export function fxPool(manifest: AssetManifest, name: FxName): Asset[] {
  const r = FX_ROLES[name];
  return manifest.assets
    .filter((a) => a.kind === "effect" && r.roles.every((x) => a.roles.includes(x)) && r.anyOf.some((x) => a.roles.includes(x)))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export const isDirectionalWreck = (a: Asset | undefined): boolean => !!a && a.roles.includes("wreck") && (a.dirs ?? 0) >= 5 && (a.frames.dir?.length ?? 0) >= 5;

export function wreckPool(manifest: AssetManifest, cls: WreckClass): Asset[] {
  const tagged = (a: Asset) => (a.roles.includes("dirs") ? 0 : 1);
  return manifest.assets.filter((a) => a.kind === "vehicle" && a.roles.includes(cls) && isDirectionalWreck(a)).sort((a, b) => tagged(a) - tagged(b) || a.id.localeCompare(b.id));
}

const pick = (pool: Asset[]): ResolvedAssets["slots"][string] => ({ asset: pool[0]!.id, ...(pool.length > 1 ? { alts: pool.slice(1).map((a) => a.id) } : {}) });

export function resolveStateSlots(spec: GameSpec, manifest: AssetManifest, slots: ResolvedAssets["slots"]): string[] {
  const set: string[] = [];
  const fx = new Set<FxName>();
  const rows = new Map(VISUAL_STATES.map((r) => [r.id, r]));
  for (const n of reachableStates(spec)) {
    for (const name of rows.get(n.state)?.fx ?? []) fx.add(name);
    for (const k of n.slots) if (k.startsWith("fx:")) fx.add(k.slice(3) as FxName);
  }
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
      if (!pool.length) continue;
      slots[slot.wreck(cls)] = pick(pool);
      set.push(slot.wreck(cls));
    }
  }
  return set;
}
