/** Slot resolution without any rendering dependency, so it can be tested in Node. */
import type { Asset, ResolvedAssets } from "@gen/spec";
import { hash2, hashStr } from "./hash";

export interface SlotChoice {
  id: string;
  asset?: Asset;
  url?: string;
  hue: number;
  tint?: string;
  scale: number;
}

/**
 * Pick the asset for a slot. Alternates are chosen by a stable hash of the
 * world position, so the same tree stays the same tree between runs.
 */
/** Alternates actually used per slot: enough for variety, few enough that an area's textures fit in memory. */
export const MAX_ALTS = 4;

/** Only scenery placed at positions varies between alternates; terrain, caps, backdrops and entities use the primary. */
export const usesAlts = (key: string): boolean => key.startsWith("prop:") || key.startsWith("landmark:");

/**
 * The resolved entry for a slot key. A room piece (`prop:<biome>:<category>:<place>`, #27) that the
 * bundle does not resolve (a game built before room pieces existed) draws its category's slot.
 */
export function slotEntry(resolved: ResolvedAssets, key: string): ResolvedAssets["slots"][string] | undefined {
  const s = resolved.slots[key];
  if (s || !key.startsWith("prop:")) return s;
  const parts = key.split(":");
  return parts.length > 3 ? resolved.slots[parts.slice(0, 3).join(":")] : undefined;
}

/** Asset ids a slot may draw: the primary plus the alternates in use. */
export function slotPool(resolved: ResolvedAssets, key: string): string[] {
  const s = slotEntry(resolved, key);
  if (!s) return [];
  return [s.asset, ...(usesAlts(key) ? (s.alts ?? []).slice(0, MAX_ALTS) : [])];
}

/** `force` picks a specific member of the slot's pool (callers that apply their own rules, like no-repeat spacing). */
export function chooseSlot(resolved: ResolvedAssets, key: string, hx?: number, hy?: number, force?: string): SlotChoice | null {
  const s = slotEntry(resolved, key);
  if (!s) return null;
  let id = s.asset;
  const pool = slotPool(resolved, key);
  if (force && pool.includes(force)) id = force;
  else if (pool.length > 1 && hx !== undefined) {
    id = pool[hash2(Math.floor(hx * 4), Math.floor((hy ?? 0) * 4), hashStr(key)) % pool.length]!;
  }
  return { id, asset: resolved.assets[id], url: id === s.asset ? s.url : undefined, hue: s.hue ?? 0, tint: s.tint, scale: s.scale ?? 1 };
}

/** URL of a chosen asset: the per-game URL, or the library file under the CDN base. */
export function assetUrl(base: string, c: SlotChoice): string | null {
  if (c.url) return c.url;
  if (!c.asset) return null;
  const b = !base || base.endsWith("/") ? base : base + "/";
  return b + c.asset.file;
}
