import type { Asset, ResolvedAssets } from "@gen/spec";
import { isCastSlot } from "@gen/pipeline/assets/figure";

export interface GoldSlot {
  ok: string[];
  why: string;
  shortlist?: string[];
}

export interface Gold {
  game: string;
  labelledBy: string;
  relabelled?: string;
  library?: number;
  eras: string[];
  biomes: string[];
  slots: Record<string, GoldSlot>;
}

export const ERA_TAGS = new Set(["modern", "scifi", "fantasy", "medieval", "futuristic", "cyberpunk", "steampunk", "pirate", "western", "space", "neon", "viking", "samurai", "police"]);

export interface AskedLite {
  key: string;
  kind: string;
  text: string;
  candidates: string[];
}

export interface RawPick {
  slot: string;
  asset: string;
}

const STOP = new Set(["and", "the", "with", "for", "his", "her", "its", "that", "this", "from", "into", "side", "view", "small", "big", "large", "none", "projectile", "item", "icon", "chibi"]);

export function words(text: string): Set<string> {
  return new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w)));
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 0;
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both);
}

export function eraMismatch(asset: Asset, gold: Pick<Gold, "eras" | "biomes">): boolean {
  const eras = asset.tags.filter((t) => ERA_TAGS.has(t));
  if (eras.length && !eras.some((t) => gold.eras.includes(t))) return true;
  return asset.biomes.length > 0 && !asset.biomes.some((b) => gold.biomes.includes(b));
}

export function agreement(slots: ResolvedAssets["slots"], gold: Pick<Gold, "slots">, asked: AskedLite[]): number | undefined {
  const labelled = asked.filter((a) => (gold.slots[a.key]?.ok.length ?? 0) > 0);
  if (!labelled.length) return undefined;
  return labelled.filter((a) => gold.slots[a.key]!.ok.includes(slots[a.key]?.asset ?? "")).length / labelled.length;
}

export interface GoldCoverage<T> {
  fresh: T[];
  stale: string[];
  coverage: number;
}

const sameIds = (a: readonly string[], b: readonly string[]) => {
  const x = new Set(a), y = new Set(b);
  return x.size === y.size && [...x].every((id) => y.has(id));
};

export function goldCoverage<T extends Pick<AskedLite, "key" | "candidates">>(gold: Pick<Gold, "slots">, asked: T[]): GoldCoverage<T> {
  const fresh: T[] = [];
  const stale: string[] = [];
  for (const a of asked) {
    const g = gold.slots[a.key];
    if (g?.shortlist && sameIds(g.shortlist, a.candidates)) fresh.push(a);
    else stale.push(a.key);
  }
  return { fresh, stale, coverage: asked.length ? fresh.length / asked.length : 1 };
}

export function duplicateSprites(slots: ResolvedAssets["slots"], asked: AskedLite[]): number {
  const cast = asked.filter((a) => isCastSlot(a.key) && a.kind === "character" && slots[a.key]?.asset);
  const count = new Map<string, number>();
  for (const a of cast) count.set(slots[a.key]!.asset, (count.get(slots[a.key]!.asset) ?? 0) + 1);
  return cast.filter((a) => count.get(slots[a.key]!.asset)! > 1).length;
}

export interface MatchScore {
  validIds: number;
  goldSlots: number;
  staleSlots: number;
  goldCoverage: number;
  goldAgreement?: number;
  baselineAgreement?: number;
  tagOverlap: number;
  duplicateSprites: number;
  eraMismatch: number;
  mismatches: number;
  changed: number;
}

export function scoreMatch(input: {
  asked: AskedLite[];
  picks: RawPick[];
  slots: ResolvedAssets["slots"];
  baseline: ResolvedAssets["slots"];
  byId: Map<string, Asset>;
  gold: Gold;
}): MatchScore {
  const { asked, picks, slots, baseline, byId, gold } = input;
  const pickOf = new Map(picks.map((p) => [p.slot, p.asset]));
  const valid = asked.filter((a) => {
    const id = pickOf.get(a.key);
    const asset = id ? byId.get(id) : undefined;
    return !!asset && a.candidates.includes(asset.id);
  }).length;
  const tagScores = asked.map((a) => {
    const asset = byId.get(slots[a.key]?.asset ?? "");
    return asset ? jaccard(words(a.text), words(asset.tags.join(" "))) : 0;
  });
  const era = asked.filter((a) => {
    const asset = byId.get(slots[a.key]?.asset ?? "");
    return !!asset && eraMismatch(asset, gold);
  }).length;
  const dup = duplicateSprites(slots, asked);
  const cov = goldCoverage(gold, asked);
  const ga = agreement(slots, gold, cov.fresh);
  const ba = agreement(baseline, gold, cov.fresh);
  return {
    validIds: asked.length ? valid / asked.length : 0,
    goldSlots: cov.fresh.length,
    staleSlots: cov.stale.length,
    goldCoverage: cov.coverage,
    ...(ga === undefined ? {} : { goldAgreement: ga }),
    ...(ba === undefined ? {} : { baselineAgreement: ba }),
    tagOverlap: tagScores.length ? tagScores.reduce((s, x) => s + x, 0) / tagScores.length : 0,
    duplicateSprites: dup,
    eraMismatch: era,
    mismatches: dup + era,
    changed: asked.filter((a) => (slots[a.key]?.asset ?? "") !== (baseline[a.key]?.asset ?? "")).length,
  };
}

export function firstCandidates(user: string): { picks: { slot: string; asset: string; hue: number; fit: "ok" }[] } {
  const picks: { slot: string; asset: string; hue: number; fit: "ok" }[] = [];
  let slot = "";
  for (const line of user.split("\n")) {
    const head = /^## ([^:\s]+(?::[^:\s]+)*): /.exec(line);
    if (head) {
      slot = head[1]!;
      continue;
    }
    const cand = /^- ([^\s|]+) \|/.exec(line);
    if (cand && slot) {
      picks.push({ slot, asset: cand[1]!, hue: 0, fit: "ok" });
      slot = "";
    }
  }
  return { picks };
}
