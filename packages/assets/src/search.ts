/**
 * Local library search: token overlap over name, tags, roles, description and
 * biomes, weighted by field and by inverse document frequency so that rare
 * words ("lantern") count more than common ones ("green"). An index is built
 * once per manifest object and cached.
 */
import type { Asset, AssetKind, AssetManifest } from "@gen/spec";

export interface SearchQuery {
  text: string;
  kinds?: AssetKind[];
  biome?: string;
  role?: string;
}

const STOP = new Set(["a", "an", "the", "of", "with", "and", "or", "in", "on", "to", "for", "its", "it", "is", "at", "by", "from", "as", "that", "this", "very", "small", "side", "view", "chibi"]);

/** Lowercase words with a light plural stem. */
export function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !STOP.has(t))
    .map(stem);
}

export function stem(t: string): string {
  if (t.length > 4 && t.endsWith("ies")) return t.slice(0, -3) + "y";
  if (t.length > 4 && /(ches|shes|xes|sses)$/.test(t)) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("us")) return t.slice(0, -1);
  return t;
}

const FIELDS = { name: 3, tags: 2, roles: 2, biomes: 1.5, desc: 1 } as const;
type Field = keyof typeof FIELDS;

interface Doc {
  asset: Asset;
  fields: Record<Field, Set<string>>;
}

interface Index {
  docs: Doc[];
  idf: Map<string, number>;
}

const cache = new WeakMap<object, Index>();

function index(assets: Asset[]): Index {
  const hit = cache.get(assets);
  if (hit) return hit;
  const df = new Map<string, number>();
  const docs = assets.map((a): Doc => {
    const fields: Record<Field, Set<string>> = {
      name: new Set(tokenize(a.name)),
      tags: new Set(a.tags.flatMap(tokenize)),
      roles: new Set(a.roles.flatMap(tokenize)),
      biomes: new Set(a.biomes.flatMap((b) => [b, ...tokenize(b)])),
      desc: new Set(tokenize(a.desc)),
    };
    const all = new Set(Object.values(fields).flatMap((s) => [...s]));
    for (const t of all) df.set(t, (df.get(t) ?? 0) + 1);
    return { asset: a, fields };
  });
  const n = assets.length;
  const idf = new Map<string, number>();
  for (const [t, d] of df) idf.set(t, Math.log(1 + n / d));
  const ix = { docs, idf };
  cache.set(assets, ix);
  return ix;
}

export function searchLibrary(manifest: AssetManifest | { assets: Asset[] }, q: SearchQuery, k = 10): { asset: Asset; score: number }[] {
  const ix = index(manifest.assets);
  const terms = [...new Set(tokenize(q.text))];
  const maxIdf = Math.log(1 + ix.docs.length);
  const role = q.role ? stem(q.role.toLowerCase()) : undefined;
  const out: { asset: Asset; score: number }[] = [];
  for (const d of ix.docs) {
    const a = d.asset;
    if (q.kinds && !q.kinds.includes(a.kind)) continue;
    let s = 0;
    for (const t of terms) {
      const w = ix.idf.get(t) ?? maxIdf;
      let best = 0;
      for (const f of Object.keys(FIELDS) as Field[]) if (d.fields[f].has(t)) best = Math.max(best, FIELDS[f]) + (best ? 0.25 : 0);
      s += w * best;
    }
    // Normalise so long queries do not swamp the filters below.
    s = terms.length ? s / Math.sqrt(terms.length) : 1;
    if (q.biome) {
      if (a.biomes.includes(q.biome)) s = s * 1.5 + 1;
      else if (a.biomes.length) s *= 0.55;
    }
    if (role) {
      if (d.fields.roles.has(role) || d.fields.tags.has(role)) s = s * 1.6 + 1;
      else s *= 0.4;
    }
    if (s > 0) out.push({ asset: a, score: +s.toFixed(4) });
  }
  out.sort((x, y) => y.score - x.score || x.asset.id.localeCompare(y.asset.id));
  return out.slice(0, k);
}
