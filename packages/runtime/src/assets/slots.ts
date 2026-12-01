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
export function chooseSlot(resolved: ResolvedAssets, key: string, hx?: number, hy?: number): SlotChoice | null {
  const s = resolved.slots[key];
  if (!s) return null;
  let id = s.asset;
  if (s.alts && s.alts.length && hx !== undefined) {
    const pool = [s.asset, ...s.alts];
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
