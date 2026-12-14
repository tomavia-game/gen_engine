/**
 * Art from published games that are close to this one (a ReferencePack), offered to the
 * asset stage (docs/feedback/streams/f-gallery.md, "Where references enter").
 *
 * - Proven art choices: a library asset a close game used for the same role, the same
 *   vocabulary id and a look that matches this slot's look tags is made the slot's pick when
 *   the offline pick is poor or missing, and otherwise goes first in the slot's shortlist
 *   (the matching model sees it first) without overriding a good offline pick.
 * - Sprite reuse: a sprite drawn for a close game whose look matches closely fills a slot that
 *   would otherwise get a new sprite, so no image call is made and the image budget is kept.
 * - World slots: a world slot key the close game also had takes its choice first, when that
 *   asset is already among the slot's suitable candidates.
 *
 * With no pack every method returns at once and changes nothing. The same guards hold as for
 * any pick: the asset is in the loaded manifest and of the slot's kind, a cast slot's asset
 * fits what its look tags say the character is (figure.ts), and no asset another member of the
 * slot's group already holds is taken.
 */
import type { Asset, AssetManifest, GameSpec, PackArt, PackSprite, ReferencePack, ReferenceRole, ResolvedAssets } from "@gen/spec";
import { entitySlots, type SlotNeed } from "./slots";
import type { Candidate } from "./offline";
import { figureOf, fitsFigure, isCastSlot } from "./figure";
import { fitsKind, kindOf } from "./kind";

/** Proven art: the share of look words two descriptions have in common (Dice), and at least this many shared words. */
export const ART_LOOK_MIN = 0.5;
export const ART_SHARED_MIN = 2;
/** Sprite reuse shows the very picture drawn for another game, so its look must match more closely. */
export const SPRITE_LOOK_MIN = 0.7;
export const SPRITE_SHARED_MIN = 3;

type Slot = ResolvedAssets["slots"][string];
type Fit = "good" | "ok" | "poor" | "wrong_kind" | "none";
export interface PickLike {
  slot: Slot;
  fit: Fit;
  candidates: Candidate[];
}

const STOP = new Set(["a", "an", "the", "and", "or", "of", "with", "in", "on", "to", "for", "at", "by", "from", "its", "his", "her", "their", "very", "small", "big", "large", "tiny"]);

/** Look words: lowercase, no stop words, a plural "s" dropped. */
export function lookWords(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of text.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
    if (w.length < 3 || STOP.has(w)) continue;
    out.add(w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
  }
  return out;
}

/** How well two look descriptions match: Dice share of look words (0 to 1) and the number of shared words. */
export function lookOverlap(a: string, b: string): { score: number; shared: number } {
  const x = lookWords(a), y = lookWords(b);
  if (!x.size || !y.size) return { score: 0, shared: 0 };
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return { score: (2 * shared) / (x.size + y.size), shared };
}

const ROLES: Record<string, ReferenceRole> = {
  player: "player", enemy: "enemy", boss: "boss", npc: "npc", item: "item", weapon: "weapon",
  object: "object", vehicle: "vehicle", creature: "creature", ped: "ped",
};

/** The role behind a slot key (its prefix), or undefined for slots references do not cover (portraits, projectiles, world). */
export function roleOfSlot(key: string): ReferenceRole | undefined {
  return ROLES[key.split(":")[0]!];
}

/** The vocabulary id behind an entity slot: enemy archetype, boss movement, weapon kind, object type, vehicle kind. */
export function vocabOfSlot(spec: GameSpec, key: string): string | undefined {
  const [head, id] = key.split(":");
  switch (head) {
    case "enemy": return spec.enemies.find((e) => e.id === id)?.archetype;
    case "boss": return spec.bosses.find((b) => b.id === id)?.movement;
    case "weapon": return spec.weapons.find((w) => w.id === id)?.kind;
    case "object": return spec.objects.find((o) => o.id === id)?.type;
    case "vehicle": return spec.vehicles?.find((v) => v.id === id)?.kind;
    default: return undefined;
  }
}

/** Same role, and the same vocabulary id whenever the slot has one. */
function compatible(x: { role: ReferenceRole; vocab?: string }, role: ReferenceRole, vocab: string | undefined): boolean {
  return x.role === role && (vocab === undefined || x.vocab === vocab);
}

/** The group a slot shares assets with: the hero and named characters are one cast; others keep their own group. */
const groupOf = (n: SlotNeed): string | undefined => (isCastSlot(n.key) && n.kind === "character" ? "cast" : n.group);

interface Used {
  asset: string;
  from: string;
}

export class ReferenceUse {
  private art = new Map<string, Used>();
  private sprites = new Map<string, Used>();
  private world = new Map<string, Used>();

  /**
   * Call site 1 (AssetJob.matchEntities, after the offline picks): proven art choices for the
   * entity slots. `picks` is changed in place.
   */
  preferArt(pack: ReferencePack | null | undefined, spec: GameSpec, needs: SlotNeed[], picks: Map<string, PickLike>, manifest: AssetManifest): void {
    if (!pack?.art.length) return;
    const byId = new Map(manifest.assets.map((a) => [a.id, a]));
    const taken = new Set<string>();
    for (const need of needs) {
      if (need.world || need.sameAs) continue;
      const role = roleOfSlot(need.key);
      if (!role) continue;
      const proven = this.provenFor(pack.art, need, role, vocabOfSlot(spec, need.key), needs, picks, byId, taken);
      if (!proven) continue;
      const cur = picks.get(need.key);
      // A proven asset of another kind than the look names never takes the slot (issue #56: nothing clears a wrong kind but the right kind).
      const kind = kindOf(need);
      if (kind && !fitsKind(proven.asset, kind) && cur?.slot.asset) continue;
      taken.add(proven.art.asset);
      const own = cur?.candidates.find((c) => c.asset.id === proven.asset.id);
      const first: Candidate = own ?? { asset: proven.asset, text: cur?.candidates[0]?.text ?? 0, score: cur?.candidates[0]?.score ?? 0 };
      const candidates = [first, ...(cur?.candidates ?? []).filter((c) => c !== own)];
      if (!cur || !cur.slot.asset || cur.fit === "poor" || cur.fit === "wrong_kind" || cur.fit === "none") {
        // A poor or missing pick: the proven asset takes the slot, with its proven hue; the old pick stays as an alternate.
        const alts = [cur?.slot.asset ?? "", ...candidates.map((c) => c.asset.id)].filter((id, i, all) => id && id !== proven.asset.id && all.indexOf(id) === i).slice(0, 3);
        const hue = Math.max(-180, Math.min(180, Math.round(proven.art.hue ?? 0)));
        picks.set(need.key, { slot: { asset: proven.asset.id, ...(alts.length ? { alts } : {}), ...(hue ? { hue } : {}) }, fit: "ok", candidates });
        // Portraits follow their character.
        for (const p of needs) if (p.sameAs === need.key) picks.set(p.key, { slot: { asset: proven.asset.id, ...(hue ? { hue } : {}) }, fit: "ok", candidates });
      } else {
        // A good pick stands; the proven asset leads the shortlist.
        picks.set(need.key, { ...cur, candidates });
      }
      this.art.set(need.key, { asset: proven.asset.id, from: proven.art.from });
    }
  }

  private provenFor(
    art: PackArt[], need: SlotNeed, role: ReferenceRole, vocab: string | undefined, needs: SlotNeed[], picks: Map<string, PickLike>, byId: Map<string, Asset>, taken: Set<string>,
  ): { art: PackArt; asset: Asset } | undefined {
    const ranked = art
      .map((a, i) => ({ a, i, m: lookOverlap(need.text, a.look) }))
      .filter((x) => compatible(x.a, role, vocab) && x.m.score >= ART_LOOK_MIN && x.m.shared >= ART_SHARED_MIN)
      .sort((x, y) => y.m.score - x.m.score || y.a.score - x.a.score || x.i - y.i);
    const group = groupOf(need);
    const fig = isCastSlot(need.key) ? figureOf(need.text) : undefined;
    for (const { a } of ranked) {
      const asset = byId.get(a.asset);
      if (!asset || asset.kind !== need.kind || taken.has(asset.id)) continue;
      if (fig && !fitsFigure(asset, fig)) continue;
      // Never an asset another member of the group (another named character, another enemy) already has.
      if (group && needs.some((x) => x.key !== need.key && !x.sameAs && groupOf(x) === group && picks.get(x.key)?.slot.asset === asset.id)) continue;
      return { art: a, asset };
    }
    return undefined;
  }

  /**
   * Call site 2 (top of AssetJob.generateSprites): close sprites fill the slots that would get a
   * generated sprite, before any image is asked for. `generated` is changed in place.
   */
  reuseSprites(pack: ReferencePack | null | undefined, spec: GameSpec, picks: Map<string, PickLike>, generated: Map<string, { slot: Slot; asset: Asset }>): void {
    if (!pack?.sprites.length) return;
    const needs = entitySlots(spec)
      .filter((n) => n.genPriority > 0 && !generated.has(n.key))
      .filter((n) => {
        const p = picks.get(n.key);
        return !p || p.fit === "poor" || p.fit === "wrong_kind" || p.fit === "none";
      })
      .sort((a, b) => b.genPriority - a.genPriority);
    const usedSprites = new Set<PackSprite>();
    for (const need of needs) {
      const role = roleOfSlot(need.key);
      if (!role) continue;
      const vocab = vocabOfSlot(spec, need.key);
      const fig = isCastSlot(need.key) ? figureOf(need.text) : undefined;
      const best = pack.sprites
        .map((s, i) => ({ s, i, m: lookOverlap(need.text, s.look) }))
        .filter((x) => !usedSprites.has(x.s) && compatible(x.s, role, vocab) && x.m.score >= SPRITE_LOOK_MIN && x.m.shared >= SPRITE_SHARED_MIN && !!x.s.url)
        .filter((x) => !fig || fitsFigure(x.s.asset, fig))
        .sort((x, y) => y.m.score - x.m.score || y.s.score - x.s.score || x.i - y.i)[0];
      if (!best) continue;
      usedSprites.add(best.s);
      const id = refId(best.s, best.i);
      generated.set(need.key, { slot: { asset: id, url: best.s.url }, asset: { ...best.s.asset, id, file: best.s.url } });
      this.sprites.set(need.key, { asset: id, from: best.s.from });
    }
  }

  /**
   * World slots (AssetJob.finish, after the offline world picks): a slot key the close game
   * also had takes its choice first, when that asset is already one of the slot's suitable
   * candidates; the previous pick stays as an alternate. Slots with a paint hue are left alone.
   */
  preferWorld(pack: ReferencePack | null | undefined, needs: SlotNeed[], picks: Map<string, PickLike>): void {
    if (!pack?.world.length) return;
    for (const need of needs) {
      if (!need.world || need.sameAs) continue;
      const w = pack.world.find((x) => x.slot === need.key);
      const cur = picks.get(need.key);
      if (!w || !cur?.slot.asset || cur.slot.hue) continue;
      const pool = [cur.slot.asset, ...(cur.slot.alts ?? []), ...cur.candidates.map((c) => c.asset.id)];
      if (!pool.includes(w.asset)) continue;
      if (cur.slot.asset !== w.asset) {
        const alts = [cur.slot.asset, ...(cur.slot.alts ?? [])].filter((id, i, all) => id !== w.asset && all.indexOf(id) === i);
        picks.set(need.key, { ...cur, slot: { ...cur.slot, asset: w.asset, ...(alts.length ? { alts } : {}) } });
      }
      this.world.set(need.key, { asset: w.asset, from: w.from });
    }
  }

  /** What the resolved game actually shows from the pack: slots whose final asset is the proven one. */
  counts(resolved: ResolvedAssets): { art: number; sprites: number; world: number; games: string[] } {
    const games = new Set<string>();
    const count = (m: Map<string, Used>) => {
      let n = 0;
      for (const [key, u] of m) {
        if (resolved.slots[key]?.asset !== u.asset) continue;
        n++;
        games.add(u.from);
      }
      return n;
    };
    const art = count(this.art), sprites = count(this.sprites), world = count(this.world);
    return { art, sprites, world, games: [...games].sort() };
  }
}

/** A reused sprite's asset id, namespaced by its source game: `ref:<gameId>:<n>`. */
function refId(s: PackSprite, i: number): string {
  return s.asset.id.startsWith(`ref:${s.from}:`) ? s.asset.id : `ref:${s.from}:${i}`;
}
