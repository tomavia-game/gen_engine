/**
 * Model-free asset resolution against the library manifest.
 *
 * Every slot is filled by local search alone: world slots by biome and role
 * (with every other asset of the same biome and role as alternates), entity
 * slots by look tags reranked by suitability roles (a flyer gets a flying
 * creature, a brute something heavy, a boss an asset whose roles name its
 * attack patterns). Enemies and NPCs avoid sharing an asset when a close
 * alternative exists. Used as the base of the asset stage, as its fallback
 * when the matching model fails or time is short, and by tools and tests.
 */
import type { Asset, AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { searchLibrary } from "@gen/assets/search";
import { entitySlots, worldSlotNeeds, type SlotNeed } from "./slots";

export interface Candidate {
  asset: Asset;
  /** Search relevance from look tags alone. */
  text: number;
  /** Relevance plus role suitability; candidates are sorted by this. */
  score: number;
}

/** A match this weak (no tag overlap beyond filters) counts as poor: worth a custom sprite for priority slots. */
export const POOR_TEXT_SCORE = 2;

/** Candidates for one slot, best first. */
export function rank(manifest: AssetManifest, need: SlotNeed, k = 8): Candidate[] {
  let pool = manifest.assets.filter((a) => a.kind === need.kind);
  if (need.role) {
    const withRole = pool.filter((a) => a.roles.includes(need.role!));
    if (withRole.length) pool = withRole;
  }
  if (need.world && need.biome) {
    const inBiome = pool.filter((a) => a.biomes.includes(need.biome!));
    if (inBiome.length) pool = inBiome;
  }
  if (!pool.length) return [];
  const textScore = new Map(searchLibrary({ assets: pool }, { text: need.text, biome: need.biome }, pool.length).map((h) => [h.asset.id, h.score]));
  const out = pool.map((asset): Candidate => {
    const text = textScore.get(asset.id) ?? 0;
    let bonus = 0;
    need.prefer.forEach((r, i) => {
      if (asset.roles.includes(r)) bonus += i === 0 ? 4 : 1.5;
    });
    if (need.biome && asset.biomes.includes(need.biome)) bonus += 1;
    return { asset, text, score: text + bonus };
  });
  return out.sort((a, b) => b.score - a.score || a.asset.id.localeCompare(b.asset.id)).slice(0, k);
}

export type Slot = ResolvedAssets["slots"][string];

export interface OfflinePick {
  slot: Slot;
  candidates: Candidate[];
  poor: boolean;
}

/**
 * Resolve every need in order. Grouped slots (enemies, NPCs, items) prefer an
 * asset not yet used in their group if it scores within 75% of the best.
 */
export function resolveNeeds(manifest: AssetManifest, needs: SlotNeed[]): Map<string, OfflinePick> {
  const picks = new Map<string, OfflinePick>();
  const used = new Map<string, Set<string>>();
  const ordered = [...needs].sort((a, b) => b.genPriority - a.genPriority);
  for (const need of ordered) {
    if (need.sameAs) continue;
    const cands = rank(manifest, need, need.world ? 12 : 8);
    if (!cands.length) {
      picks.set(need.key, { slot: { asset: "" }, candidates: [], poor: true });
      continue;
    }
    let chosen = cands[0]!;
    if (need.group) {
      const u = (used.get(need.group) ?? used.set(need.group, new Set()).get(need.group))!;
      const fresh = cands.find((c) => !u.has(c.asset.id) && c.score >= cands[0]!.score * 0.75);
      if (fresh) chosen = fresh;
      u.add(chosen.asset.id);
    }
    // World slots vary among every equally suitable asset; entities keep a few runners-up for rematches.
    const alts = (need.world ? cands.filter((c) => c !== chosen) : cands.filter((c) => c !== chosen).slice(0, 3)).map((c) => c.asset.id);
    picks.set(need.key, {
      slot: { asset: chosen.asset.id, ...(alts.length ? { alts } : {}) },
      candidates: cands,
      poor: chosen.text < POOR_TEXT_SCORE || (!!need.prefer[0] && !chosen.asset.roles.includes(need.prefer[0]) && need.kind !== "item"),
    });
  }
  for (const need of needs) {
    if (!need.sameAs) continue;
    const src = picks.get(need.sameAs);
    if (src) picks.set(need.key, { slot: { asset: src.slot.asset }, candidates: src.candidates, poor: src.poor });
  }
  return picks;
}

export function allNeeds(spec: GameSpec): { needs: SlotNeed[]; worldError?: string } {
  const world = worldSlotNeeds(spec);
  const entity = entitySlots(spec);
  const keys = new Set(entity.map((n) => n.key));
  return { needs: [...entity, ...world.needs.filter((n) => !keys.has(n.key))], ...(world.error ? { worldError: world.error } : {}) };
}

/** Collect the manifest entries a set of slots references. */
export function referencedAssets(manifest: AssetManifest, slots: ResolvedAssets["slots"], extra: Asset[] = []): Record<string, Asset> {
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const out: Record<string, Asset> = {};
  for (const s of Object.values(slots)) {
    for (const id of [s.asset, ...(s.alts ?? [])]) {
      const a = byId.get(id);
      if (a) out[id] = a;
    }
  }
  for (const a of extra) out[a.id] = a;
  return out;
}

/** Every slot a game needs, filled from the library by local search alone. */
export function resolveAssetsOffline(spec: GameSpec, manifest: AssetManifest, cdnBase: string): ResolvedAssets {
  const { needs } = allNeeds(spec);
  const picks = resolveNeeds(manifest, needs);
  const slots: ResolvedAssets["slots"] = {};
  for (const [key, p] of picks) if (p.slot.asset) slots[key] = p.slot;
  return { base: cdnBase, slots, assets: referencedAssets(manifest, slots) };
}
