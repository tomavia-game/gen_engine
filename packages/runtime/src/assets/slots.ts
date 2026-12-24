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

export const MAX_ALTS = 4;

export const usesAlts = (key: string): boolean => key.startsWith("prop:") || key.startsWith("landmark:");

export function slotEntry(resolved: ResolvedAssets, key: string): ResolvedAssets["slots"][string] | undefined {
  const s = resolved.slots[key];
  if (s || !key.startsWith("prop:")) return s;
  const parts = key.split(":");
  return parts.length > 3 ? resolved.slots[parts.slice(0, 3).join(":")] : undefined;
}

export function slotPool(resolved: ResolvedAssets, key: string): string[] {
  const s = slotEntry(resolved, key);
  if (!s) return [];
  return [s.asset, ...(usesAlts(key) ? (s.alts ?? []).slice(0, MAX_ALTS) : [])];
}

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

export function assetUrl(base: string, c: SlotChoice): string | null {
  if (c.url) return c.url;
  if (!c.asset) return null;
  const b = !base || base.endsWith("/") ? base : base + "/";
  return b + c.asset.file;
}
