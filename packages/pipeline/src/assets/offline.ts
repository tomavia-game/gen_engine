import type { Asset, AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { searchLibrary, tokenize } from "@gen/assets/search";
import { openNeeds, refineForOpenWorld, refineObjectFamily, refineThrown, refineWorldNeeds, strictPool, type OpenNeed } from "./open";
import { entitySlots, themeArtBiome, themeObjectFamily, worldSlotNeeds, type SlotNeed } from "./slots";
import { SETTINGS, eraOf, presentDay } from "./setting";
import { namesThing } from "./shots";
import { assetFigure, figureOf, fitsFigure, isCastSlot } from "./figure";
import { fitsKind, hasBody, headBonus, kindOf, mismatchReason, nameBonus, ofTrade, styleOf, tradeMissing, unnamedSight, unnamedThing, type Kind } from "./kind";

export interface Candidate {
  asset: Asset;
  text: number;
  score: number;
}

export const POOR_TEXT_SCORE = 2;

export function rank(manifest: AssetManifest, need: SlotNeed | OpenNeed, k = 8): Candidate[] {
  if ("steps" in need && need.steps) return rankPool(strictPool(manifest, need), need, k);
  let pool = manifest.assets.filter((a) => a.kind === need.kind && (need.kind !== "vehicle" || !a.roles.includes("wreck")));
  if (need.thing?.length) {
    const sight = need.key.startsWith("landmark:");
    const things = pool.filter((a) => standsInFor(a, need) && (!sight || (need.artBiome ? a.biomes.includes(need.artBiome) : !!need.biome && a.biomes.includes(need.biome))));
    if (things.length) {
      const words = nameWords(need.named ?? "");
      const hits = (a: Asset) => words.filter((w) => tokenize(a.name).includes(w)).length;
      return rankPool(things, need, things.length).sort((a, b) => hits(b.asset) - hits(a.asset)).slice(0, k);
    }
  }
  if (need.role) {
    const withRole = pool.filter((a) => a.roles.includes(need.role!));
    if (withRole.length) pool = withRole;
  }
  if (need.key.startsWith("proj:") && !THROW_WORDS.test(need.text.toLowerCase())) {
    const shots = pool.filter((a) => !a.roles.includes("thrown"));
    if (shots.length) pool = shots;
  }
  const sight = need.key.startsWith("landmark:");
  if (sight || need.key.startsWith("prop:")) {
    const sights = pool.filter((a) => !(sight && a.roles.includes("block")) && !a.roles.includes("object"));
    if (sights.length) pool = sights;
  }
  if (need.world && need.biome) {
    const inArt = need.artBiome ? pool.filter((a) => a.biomes.includes(need.artBiome!)) : [];
    const inBiome = inArt.length ? inArt : pool.filter((a) => a.biomes.includes(need.biome!));
    if (inBiome.length) pool = inBiome;
  }
  if (need.world && need.role === "furniture" && !need.place) {
    const neutral = pool.filter((a) => !a.roles.some((r) => PLACE_FURNITURE.has(r)));
    if (neutral.length) pool = neutral;
  }
  if (need.world && need.place) pool = placePool(pool, need.place);
  return rankPool(pool, need, k);
}

const NOT_A_THING = new Set(["object", "structure", "building", "poi", "block", "hanging", "wall", "water"]);
const NOT_A_SIGHT = new Set(["object", "block", "hanging", "poi"]);

function standsInFor(a: Asset, need: SlotNeed): boolean {
  const sight = need.key.startsWith("landmark:");
  if (a.kind !== "prop" || a.roles.some((r) => (sight ? NOT_A_SIGHT : NOT_A_THING).has(r)) || !namesThing(a, need.thing!)) return false;
  const f = a.frames.idle?.[0];
  if (!f || f.py < f.h * 0.9 || (!sight && a.tiles > 2.5)) return false;
  return !need.fit || (f.w / f.h > 0.65 && f.w / f.h < 1.55);
}

const THROW_WORDS = /\b(throw\w*|toss\w*|lob\w*|hurl\w*|bombs?|flasks?|pots?|kegs?|coins?|gears?|cogs?|seeds?|pods?|pucks?|darts?|envelopes?|letters?|pebbles?|stones?|grenades?|bottles?|fuse)\b/;

const PLACE_FURNITURE = new Set(["clinic", "station", "office", "shop", "counter", "kitchen", "bed", "lockers"]);

const PLACE_WORDS: Record<string, string[]> = {
  shop: ["shop", "counter", "market"],
  clinic: ["clinic", "hospital", "bed", "cot", "bunk", "bedroll"],
  station: ["station", "lockers", "office", "desk"],
  home: ["sofa", "television", "fridge", "kitchen", "bed", "rocking", "chair", "table"],
  hangout: ["cafe", "tavern", "bar", "table", "stool", "cushions"],
  workshop: ["workbench", "anvil", "forge", "tool", "desk"],
};

export function placePool(pool: Asset[], place: string): Asset[] {
  const words = new Set(PLACE_WORDS[place] ?? [place]);
  const own = (a: Asset) => a.roles.some((r) => words.has(r)) || a.tags.some((t) => words.has(t));
  const fits = pool.filter((a) => a.roles.every((r) => !PLACE_FURNITURE.has(r) || words.has(r)));
  const matching = fits.filter(own);
  if (matching.length) return matching;
  const neutral = fits.filter((a) => !a.roles.some((r) => PLACE_FURNITURE.has(r)));
  return neutral.length ? neutral : fits.length ? fits : pool;
}

const nameWords = (name: string) => tokenize(name).filter((w) => !["west", "east", "north", "south", "first", "second", "third"].includes(w));

const ERA_PENALTY = 3;

function rankPool(pool: Asset[], need: SlotNeed, k: number): Candidate[] {
  if (!pool.length) return [];
  if (need.era !== "period") {
    const now = pool.filter((a) => !a.roles.includes("period"));
    if (now.length) pool = now;
  }
  const textScore = new Map(searchLibrary({ assets: pool }, { text: need.text, biome: need.biome }, pool.length).map((h) => [h.asset.id, h.score]));
  const out = pool.map((asset): Candidate => {
    const text = textScore.get(asset.id) ?? 0;
    let bonus = 0;
    need.prefer.forEach((r, i) => {
      if (asset.roles.includes(r)) bonus += i === 0 ? 4 : 1.5;
    });
    const home = (need as OpenNeed).steps ? need.biome : need.artBiome ?? need.biome;
    if (home && asset.biomes.includes(home)) bonus += 1;
    if (need.era === "period") bonus += presentDay(asset) ? -ERA_PENALTY : asset.roles.includes("period") ? 2 : 0;
    if (need.theme?.length) {
      const own = [...asset.name.toLowerCase().split(/[^a-z]+/), ...asset.tags].filter((t) => t.length >= 6);
      const hits = need.theme.filter((w) => own.some((t) => t.slice(0, 6) === w.slice(0, 6))).length;
      bonus += Math.min(2, hits) * 2;
    }
    const elsewhere = (need as OpenNeed).avoid;
    if (elsewhere?.length && !(need as OpenNeed).steps && asset.roles.some((r) => elsewhere.includes(r))) bonus -= 4;
    return { asset, text, score: text + bonus };
  });
  return out.sort((a, b) => b.score - a.score || a.asset.id.localeCompare(b.asset.id)).slice(0, k);
}

export type Slot = ResolvedAssets["slots"][string];

export interface OfflinePick {
  slot: Slot;
  candidates: Candidate[];
  poor: boolean;
  kindMismatch?: string;
}

const CAST_HUES = [0, 120, -120, 60, -60, 180];

const FRESH_SHARE = 0.75;
const CAST_FRESH_SHARE = 0.5;

function sameKind(need: SlotNeed, c: Candidate, best: Candidate, kind: Kind | undefined): boolean {
  if (kind && fitsKind(best.asset, kind) && !fitsKind(c.asset, kind)) return false;
  if ((kind?.figure || kind?.groups.length) && assetFigure(c.asset).head.species !== assetFigure(best.asset).head.species) return false;
  const role = need.prefer[0];
  if (role && best.asset.roles.includes(role) && !c.asset.roles.includes(role)) return false;
  if (c.text < Math.min(POOR_TEXT_SCORE, best.text) || c.text < best.text * (need.kind === "vehicle" ? 0.75 : 0.5)) return false;
  return true;
}

export function judgePick(need: SlotNeed, chosen: Candidate, kind = kindOf(need)): { poor: boolean; kindMismatch?: string } {
  const kindWrong = (kind && !fitsKind(chosen.asset, kind) && (!hasBody(chosen.asset, kind) || kind.groupFlags) ? mismatchReason(chosen.asset, kind) : undefined)
    ?? (!kind || (!kind.figure?.species && !kind.groups.length) ? unnamedThing(need, chosen.asset) : undefined)
    ?? unnamedSight(need, chosen.asset)
    ?? tradeMissing(need, chosen.asset, kind);
  const fig = kind?.figure;
  const themed = need.world && !!need.artBiome && chosen.asset.biomes.includes(need.artBiome);
  const poor = !!kindWrong || (chosen.text < POOR_TEXT_SCORE && !themed && !ofTrade(chosen.asset, kind)) || (!!need.prefer[0] && !chosen.asset.roles.includes(need.prefer[0]) && need.kind !== "item"
    && !(need.key.startsWith("npc:") && chosen.asset.roles.includes("hero"))
    && !(need.key.startsWith("boss:") && !!fig && fitsFigure(chosen.asset, fig))
    && !(need.key.startsWith("enemy:") && !!kind && fitsKind(chosen.asset, kind))
    && !(need.key.startsWith("vehicle:") && !!kind?.named && fitsKind(chosen.asset, kind)));
  return { poor, ...(kindWrong ? { kindMismatch: kindWrong } : {}) };
}

function ofKind(manifest: AssetManifest, need: SlotNeed, kind: Kind): Candidate[] | undefined {
  const archetypes = need.kind === "enemy" || need.kind === "boss" || need.kind === "character" || need.kind === "creature";
  const setting = need.prefer.find((p, i) => i > 0 && (SETTINGS as readonly string[]).includes(p));
  const era = (a: Asset) => (archetypes && setting && a.roles.includes(setting) ? 0.75 : 0);
  const sub = (c: Candidate) => (need.kind === "weapon" && need.prefer[0] && c.asset.roles.includes(need.prefer[0]) ? 1 : 0);
  const lift = (cs: Candidate[]) => cs.map((c) => ({ ...c, score: +(c.text + (c.score - c.text) / (archetypes ? 2 : 1) + era(c.asset) + nameBonus(c.asset, need, kind)).toFixed(4) }))
    .sort((a, b) => +ofTrade(b.asset, kind) - +ofTrade(a.asset, kind) || sub(b) - sub(a) || b.score - a.score || a.asset.id.localeCompare(b.asset.id));
  const all = rank(manifest, need, Number.MAX_SAFE_INTEGER);
  let fit = all.filter((c) => fitsKind(c.asset, kind));
  const avoid = (need as OpenNeed).avoid;
  const named = (cs: Candidate[]) => cs.some((c) => headBonus(c.asset, kind) > 0);
  if (avoid?.length && (!fit.length || !named(fit))) {
    const wider = rank(manifest, { ...need, avoid: undefined } as OpenNeed, Number.MAX_SAFE_INTEGER).filter((c) => fitsKind(c.asset, kind));
    if (wider.length && (!fit.length || named(wider))) fit = wider;
  }
  if (fit.length) return lift(fit);
  if (kind.groups.length) {
    const body = all.filter((c) => hasBody(c.asset, kind));
    if (body.length && body.length < all.length) return lift(body);
  }
  return undefined;
}

function castStyle(manifest: AssetManifest, needs: SlotNeed[]): "chibi" | "adult" | undefined {
  let chibi = 0, adult = 0;
  for (const n of needs) {
    if (n.sameAs || n.kind !== "character" || !isCastSlot(n.key)) continue;
    const kind = kindOf(n);
    const top = (kind ? ofKind(manifest, n, kind) : undefined)?.[0] ?? rank(manifest, n, 1)[0];
    const s = top && styleOf(top.asset);
    if (n.key === "player" && s) return s;
    if (s === "chibi") chibi++;
    else if (s === "adult") adult++;
  }
  return chibi > adult ? "chibi" : adult > chibi ? "adult" : undefined;
}

export function resolveNeeds(manifest: AssetManifest, needs: SlotNeed[]): Map<string, OfflinePick> {
  const picks = new Map<string, OfflinePick>();
  const used = new Map<string, Set<string>>();
  const reused = new Map<string, number>();
  const ordered = [...needs].sort((a, b) => b.genPriority - a.genPriority);
  const style = castStyle(manifest, ordered);
  for (const need of ordered) {
    if (need.sameAs) continue;
    let cands = rank(manifest, need, need.world ? 12 : 8);
    if (!cands.length) {
      picks.set(need.key, { slot: { asset: "" }, candidates: [], poor: true });
      continue;
    }
    const kind = kindOf(need);
    let deep: Candidate[] = [];
    if (kind) {
      deep = ofKind(manifest, need, kind) ?? [];
      if (deep.length) cands = deep.slice(0, Math.max(cands.length, 4));
    }
    const cast = isCastSlot(need.key) && need.kind === "character";
    const other = style === "adult" ? "chibi" : style === "chibi" ? "adult" : undefined;
    if (cast && other && styleOf(cands[0]!.asset) === other) {
      const top = cands[0]!;
      const alike = (deep.length ? deep : cands).filter((c) => styleOf(c.asset) === style && c.score >= top.score * CAST_FRESH_SHARE && c.text >= Math.max(POOR_TEXT_SCORE, top.text * 0.5) && (!ofTrade(top.asset, kind) || ofTrade(c.asset, kind)));
      if (alike.length) cands = [...alike, ...cands.filter((c) => !alike.includes(c))].slice(0, Math.max(cands.length, 4));
    }
    if (need.key.startsWith("landmark:") && need.thing?.length && unnamedSight(need, cands[0]!.asset)) {
      const named = cands.find((c) => !unnamedSight(need, c.asset) && c.score >= cands[0]!.score * 0.5);
      if (named) cands = [named, ...cands.filter((c) => c !== named)];
    }
    let chosen = cands[0]!;
    let hue = 0;
    const group = cast ? "cast" : need.group;
    if (group) {
      const u = (used.get(group) ?? used.set(group, new Set()).get(group))!;
      const best = cands[0]!;
      const share = group === "cast" ? CAST_FRESH_SHARE : FRESH_SHARE;
      const fresh = cands.find((c) => !u.has(c.asset.id) && c.score >= best.score * share && (group === "cast" ? !other || styleOf(c.asset) !== other || styleOf(best.asset) === other : sameKind(need, c, best, kind)))
        ?? (group === "cast" ? (deep.length ? deep : rank(manifest, need, Number.MAX_SAFE_INTEGER)).find((c) => !u.has(c.asset.id) && c.text > 0) : undefined);
      if (fresh) chosen = fresh;
      else if (u.has(chosen.asset.id) && (group === "cast" || need.kind === "enemy" || need.kind === "vehicle")) {
        const k = `${group}:${chosen.asset.id}`;
        const n = (reused.get(k) ?? 0) + 1;
        reused.set(k, n);
        hue = CAST_HUES[n % CAST_HUES.length]!;
      }
      if (group === "cast" && !cands.includes(chosen)) cands = [chosen, ...cands];
      u.add(chosen.asset.id);
    }
    const alts = (need.world ? cands.filter((c) => c !== chosen) : cands.filter((c) => c !== chosen).slice(0, 3)).map((c) => c.asset.id);
    const paint = (need as OpenNeed).paint;
    if (paint !== undefined) hue = paintShift(chosen.asset, paint);
    const judged = judgePick(need, chosen, kind);
    picks.set(need.key, {
      slot: { asset: chosen.asset.id, ...(alts.length ? { alts } : {}), ...(hue ? { hue } : {}) },
      candidates: cands,
      ...judged,
    });
  }
  for (const need of needs) {
    if (!need.sameAs) continue;
    const src = picks.get(need.sameAs);
    if (src) picks.set(need.key, { slot: { asset: src.slot.asset, ...(src.slot.hue ? { hue: src.slot.hue } : {}) }, candidates: src.candidates, poor: src.poor, ...(src.kindMismatch ? { kindMismatch: src.kindMismatch } : {}) });
  }
  return picks;
}

function hueSat(hex: string): [number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (!d) return [0, 0];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / max];
}

const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

export function paintShift(a: Asset, target: number): number {
  if (a.hueShare < 0.25) return 0;
  if (a.colors.slice(0, 4).some((c) => { const [h, s] = hueSat(c); return s > 0.15 && hueGap(h, target) < 50; })) return 0;
  const d = ((target - a.hue + 540) % 360) - 180;
  return Math.abs(d) < 20 ? 0 : Math.round(d);
}

export function allNeeds(spec: GameSpec): { needs: SlotNeed[]; worldError?: string } {
  const world = worldSlotNeeds(spec);
  const entity = refineForOpenWorld(spec, refineThrown(spec, entitySlots(spec)));
  const open = openNeeds(spec);
  const keys = new Set(entity.map((n) => n.key));
  const first = [...entity, ...open.filter((n) => !keys.has(n.key))];
  for (const n of open) keys.add(n.key);
  const all = themed(spec, [...first, ...refineWorldNeeds(world.needs.filter((n) => !keys.has(n.key)))]);
  return { needs: all, ...(world.error ? { worldError: world.error } : {}) };
}

function themed(spec: GameSpec, needs: SlotNeed[]): SlotNeed[] {
  const era = eraOf(spec);
  return refineObjectFamily(needs, (b) => themeObjectFamily(spec, b)).map((n) => {
    const art = n.world && n.biome ? themeArtBiome(spec, n.biome) : undefined;
    return { ...n, ...(art ? { artBiome: art } : {}), ...(era ? { era } : {}) };
  });
}

export function entityNeeds(spec: GameSpec): SlotNeed[] {
  return themed(spec, refineForOpenWorld(spec, refineThrown(spec, entitySlots(spec))));
}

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

export function resolveAssetsOffline(spec: GameSpec, manifest: AssetManifest, cdnBase: string): ResolvedAssets {
  const { needs } = allNeeds(spec);
  const picks = resolveNeeds(manifest, needs);
  const slots: ResolvedAssets["slots"] = {};
  for (const [key, p] of picks) if (p.slot.asset) slots[key] = p.slot;
  return { base: cdnBase, slots, assets: referencedAssets(manifest, slots) };
}
