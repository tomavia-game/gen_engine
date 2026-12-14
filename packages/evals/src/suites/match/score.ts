/**
 * The match suite's measurements: pure functions of the slots asked, the model's raw picks, the
 * resolved slots the asset job made of them, the library and the gold set.
 */
import type { Asset, ResolvedAssets } from "@gen/spec";
import { isCastSlot } from "@gen/pipeline/assets/figure";

export interface GoldSlot {
  /** Acceptable asset ids; empty when nothing in the shortlist is acceptable (excluded from agreement). */
  ok: string[];
  why: string;
  /**
   * The slot's shortlist ids, best first, when it was labelled. Recorded since the relabelling of
   * 2026-12-14 so that `scripts/gold-diff.ts` can tell exactly which slots a library change touched.
   */
  shortlist?: string[];
}

export interface Gold {
  game: string;
  labelledBy: string;
  /** ISO date of the last relabelling after a library change, if any. */
  relabelled?: string;
  /** Library assets in `library/manifest.json` when the file was last labelled. */
  library?: number;
  /** Era and setting tags an asset may carry in this game (an asset with none of ERA_TAGS is neutral). */
  eras: string[];
  /** Biomes whose art fits this game (an asset with no biomes is neutral). */
  biomes: string[];
  slots: Record<string, GoldSlot>;
}

/** Tags in the library that place an asset in an era or setting. */
export const ERA_TAGS = new Set(["modern", "scifi", "fantasy", "medieval", "futuristic", "cyberpunk", "steampunk", "pirate", "western", "space", "neon", "viking", "samurai", "police"]);

export interface AskedLite {
  key: string;
  kind: string;
  text: string;
  /** Shortlist ids, best first. */
  candidates: string[];
}

export interface RawPick {
  slot: string;
  asset: string;
}

const STOP = new Set(["and", "the", "with", "for", "his", "her", "its", "that", "this", "from", "into", "side", "view", "small", "big", "large", "none", "projectile", "item", "icon", "chibi"]);

/** Lowercase words of three letters or more, without filler words. */
export function words(text: string): Set<string> {
  return new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w)));
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 0;
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both);
}

/** True when the asset's era tags or biomes fit none of the game's. */
export function eraMismatch(asset: Asset, gold: Pick<Gold, "eras" | "biomes">): boolean {
  const eras = asset.tags.filter((t) => ERA_TAGS.has(t));
  if (eras.length && !eras.some((t) => gold.eras.includes(t))) return true;
  return asset.biomes.length > 0 && !asset.biomes.some((b) => gold.biomes.includes(b));
}

/**
 * Share of gold-labelled slots whose resolved asset is acceptable; undefined when no slot is labelled.
 * `gold` may be any labeller's sets (or their intersection): only `slots[key].ok` is read. Pass only
 * the slots whose label is still valid (`goldCoverage(...).fresh`).
 */
export function agreement(slots: ResolvedAssets["slots"], gold: Pick<Gold, "slots">, asked: AskedLite[]): number | undefined {
  const labelled = asked.filter((a) => (gold.slots[a.key]?.ok.length ?? 0) > 0);
  if (!labelled.length) return undefined;
  return labelled.filter((a) => gold.slots[a.key]!.ok.includes(slots[a.key]?.asset ?? "")).length / labelled.length;
}

/** The asked slots split by whether the gold set still holds a valid label for them. */
export interface GoldCoverage<T> {
  /** Asked slots with a valid label, in asking order: the only ones agreement is scored over. */
  fresh: T[];
  /** Keys of asked slots with no valid label: new slots, and slots whose shortlist changed since labelling. */
  stale: string[];
  /** fresh over asked (1 when nothing is asked). */
  coverage: number;
}

const sameIds = (a: readonly string[], b: readonly string[]) => {
  const x = new Set(a), y = new Set(b);
  return x.size === y.size && [...x].every((id) => y.has(id));
};

/**
 * A gold label is valid for a slot only while the job still asks about that slot and its current
 * shortlist is the same set of ids the label was made against (the recorded `shortlist`; order alone
 * does not change which ids are acceptable). A label with no recorded shortlist cannot be checked
 * and counts as stale. Labelled slots the job no longer asks are ignored.
 */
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

/** Named characters (the hero, NPCs) that share their sprite with another named character. */
export function duplicateSprites(slots: ResolvedAssets["slots"], asked: AskedLite[]): number {
  const cast = asked.filter((a) => isCastSlot(a.key) && a.kind === "character" && slots[a.key]?.asset);
  const count = new Map<string, number>();
  for (const a of cast) count.set(slots[a.key]!.asset, (count.get(slots[a.key]!.asset) ?? 0) + 1);
  return cast.filter((a) => count.get(slots[a.key]!.asset)! > 1).length;
}

export interface MatchScore {
  validIds: number;
  /** Asked slots with a valid gold label (agreement is scored over these only). */
  goldSlots: number;
  /** Asked slots without one: new, or their shortlist changed since labelling. */
  staleSlots: number;
  /** goldSlots over asked slots. */
  goldCoverage: number;
  goldAgreement?: number;
  baselineAgreement?: number;
  tagOverlap: number;
  duplicateSprites: number;
  eraMismatch: number;
  mismatches: number;
  /** Slots whose final asset differs from the offline pick: how much the model changed. */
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
    // The shortlist is the job's own, and it may hold another kind on purpose (a gun item is drawn by the gun's
    // weapon art, a thrown bomb is held as its item icon), so membership is the whole rule.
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
  // Agreement only over slots whose label still answers today's question; everything else covers every asked slot.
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

/** The fake model of a dry run: the first candidate of every slot in the request, read from its text. */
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
