/**
 * Adapter over @gen/assets (being built on v1-assets):
 *   searchLibrary(manifest, { text, kinds?, biome?, role? }, k) -> { asset, score }[]
 *   processSprite(png, { kind, id, name, tags }) -> { file, asset }
 * Local fallbacks keep the pipeline running before that branch merges: a
 * word-overlap search and a pass-through sprite processor that reads the PNG
 * size and sets a bottom-centre pivot.
 */
import * as assetsPkg from "@gen/assets";
import type { Asset, AssetKind, AssetManifest } from "@gen/spec";
import { words } from "../util/text";

export interface LibraryQuery {
  text: string;
  kinds?: AssetKind[];
  biome?: string;
  role?: string;
}
export interface LibraryHit {
  asset: Asset;
  score: number;
}

const mod = assetsPkg as unknown as Record<string, unknown>;

export function searchLibrary(manifest: AssetManifest, q: LibraryQuery, k: number): LibraryHit[] {
  if (typeof mod.searchLibrary === "function") {
    try {
      const out = (mod.searchLibrary as (m: AssetManifest, q: LibraryQuery, k: number) => LibraryHit[])(manifest, q, k);
      if (Array.isArray(out)) return out;
    } catch {
      /* fall back */
    }
  }
  return localSearch(manifest, q, k);
}

/**
 * Score in 0..1: word overlap between the query and the asset's name, tags,
 * description and roles, with bonuses for a biome or role match.
 */
export function localSearch(manifest: AssetManifest, q: LibraryQuery, k: number): LibraryHit[] {
  const qw = new Set(words(q.text));
  const out: LibraryHit[] = [];
  for (const a of manifest.assets) {
    if (q.kinds && !q.kinds.includes(a.kind)) continue;
    if (q.biome && a.biomes.length && !a.biomes.includes(q.biome) && !a.biomes.includes("any")) continue;
    if (q.role && !a.roles.includes(q.role) && !a.tags.includes(q.role)) continue;
    const aw = new Set([...words(a.name), ...a.tags.flatMap(words), ...words(a.desc), ...a.roles.flatMap(words)]);
    let common = 0;
    for (const w of qw) if (aw.has(w)) common++;
    let score = qw.size ? common / qw.size : 0.3;
    if (q.biome && a.biomes.includes(q.biome)) score += 0.15;
    if (q.role && a.roles.includes(q.role)) score += 0.15;
    out.push({ asset: a, score: Math.min(1, score) });
  }
  return out.sort((x, y) => y.score - x.score || x.asset.id.localeCompare(y.asset.id)).slice(0, k);
}

export interface ProcessedSprite {
  file: Uint8Array;
  asset: Asset;
}

export async function processSprite(png: Uint8Array, meta: { kind: AssetKind; id: string; name: string; tags: string[] }): Promise<ProcessedSprite> {
  if (typeof mod.processSprite === "function") {
    try {
      return await (mod.processSprite as (p: Uint8Array, m: typeof meta) => Promise<ProcessedSprite>)(png, meta);
    } catch {
      /* fall back */
    }
  }
  return passThroughSprite(png, meta);
}

/** Width and height from a PNG (IHDR) or WebP (VP8/VP8L/VP8X) header; 1024 square when unknown. */
export function imageSize(b: Uint8Array): { w: number; h: number } {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return { w: dv.getUint32(16), h: dv.getUint32(20) };
  if (b.length > 30 && b[0] === 0x52 && b[8] === 0x57) {
    const chunk = String.fromCharCode(b[12]!, b[13]!, b[14]!, b[15]!);
    if (chunk === "VP8X") return { w: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), h: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)) };
    if (chunk === "VP8 ") return { w: dv.getUint16(26, true) & 0x3fff, h: dv.getUint16(28, true) & 0x3fff };
    if (chunk === "VP8L") {
      const bits = dv.getUint32(21, true);
      return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  return { w: 1024, h: 1024 };
}

export function passThroughSprite(file: Uint8Array, meta: { kind: AssetKind; id: string; name: string; tags: string[] }): ProcessedSprite {
  const { w, h } = imageSize(file);
  const upright = meta.kind !== "titlecard" && meta.kind !== "texture" && meta.kind !== "backdrop" && meta.kind !== "item" && meta.kind !== "projectile";
  const asset: Asset = {
    id: meta.id,
    kind: meta.kind,
    name: meta.name,
    tags: meta.tags,
    desc: meta.name,
    biomes: [],
    file: "",
    w,
    h,
    frames: { idle: [{ x: 0, y: 0, w, h, px: Math.round(w / 2), py: upright ? h : Math.round(h / 2) }] },
    tiles: meta.kind === "boss" ? 3 : meta.kind === "item" || meta.kind === "projectile" ? 0.8 : 1.6,
    facing: meta.kind === "item" || meta.kind === "titlecard" ? "none" : "right",
    hue: 0,
    hueShare: 0,
    colors: [],
    roles: [],
    source: { model: "generated", sheet: "", batch: "" },
  };
  return { file, asset };
}
