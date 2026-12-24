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
 *   Its bytes are copied into the new game (fetched from the source URL, stored with
 *   `host.putAsset`), so the new game never points at another game's files and survives that
 *   game being removed (design review 1, ruling 20). A sprite that cannot be copied is not reused.
 * - World slots: a world slot key the close game also had takes its choice first, when that
 *   asset is already among the slot's suitable candidates.
 *
 * Reused art never overrides what the creator asked for (code review 2, item 3): on top of the
 * look thresholds below, a slot whose look names a colour, element, size or material is matched
 * only to art whose look names the same one (reference/attributes.ts), and a proven pick carries
 * its source game's hue only when both looks name the same colour or neither names one.
 *
 * With no pack every method returns at once and changes nothing. The same guards hold as for
 * any pick: the asset is in the loaded manifest and of the slot's kind, a cast slot's asset
 * fits what its look tags say the character is (figure.ts), and no asset another member of the
 * slot's group already holds is taken.
 */
import { createHash } from "node:crypto";
import type { Asset, AssetManifest, GameSpec, PackArt, PackSprite, PipelineHost, ReferencePack, ReferenceRole, ResolvedAssets } from "@gen/spec";
import { slug } from "../util/text";
import type { SlotNeed } from "./slots";
import { entityNeeds, type Candidate } from "./offline";
import { figureOf, fitsFigure, isCastSlot, skinHue } from "./figure";
import { fitsKind, kindOf } from "./kind";
import { standing } from "./culture";
import { attributesAgree, coloursAgree } from "../reference/attributes";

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

/** A copied sprite larger than this is not reused (a processed sprite is well under a megabyte). */
export const SPRITE_COPY_MAX_BYTES = 4 * 1024 * 1024;
export const SPRITE_COPY_TIMEOUT_MS = 8_000;

/** Where a reused sprite's bytes are copied to: the new game's own asset store. */
export interface SpriteCopyTarget {
  gameId: string;
  host: Pick<PipelineHost, "putAsset">;
  log?: (s: string) => void;
}

const EXT_TYPES: Record<string, string> = { png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };
const TYPE_EXTS: Record<string, string> = { "image/png": "png", "image/webp": "webp", "image/jpeg": "jpg", "image/gif": "gif" };

/**
 * The bytes and content type of a sprite at `url`, or a reason it cannot be copied. Only http(s)
 * URLs are fetched (the CLI host's `assets/<name>` and file URLs are not); a failed or slow fetch,
 * a non-image reply or one over SPRITE_COPY_MAX_BYTES gives a reason. Never throws.
 */
export async function fetchSprite(url: string, doFetch: typeof fetch | undefined, timeoutMs = SPRITE_COPY_TIMEOUT_MS): Promise<{ bytes: Uint8Array; type: string; ext: string } | { reason: string }> {
  if (!/^https?:\/\//i.test(url)) return { reason: "not an http(s) URL" };
  if (typeof doFetch !== "function") return { reason: "no fetch" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await doFetch(url, { signal: controller.signal });
    if (!res.ok) return { reason: `HTTP ${res.status}` };
    const extOfUrl = (url.split(/[?#]/)[0]!.match(/\.([a-z0-9]+)$/i)?.[1] ?? "").toLowerCase();
    const header = (res.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
    const type = header || EXT_TYPES[extOfUrl] || "";
    if (!type.startsWith("image/")) return { reason: `not an image (${type || "no content type"})` };
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > SPRITE_COPY_MAX_BYTES) return { reason: "too large" };
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length) return { reason: "empty" };
    if (bytes.length > SPRITE_COPY_MAX_BYTES) return { reason: "too large" };
    const ext = TYPE_EXTS[type] ?? (EXT_TYPES[extOfUrl] ? extOfUrl : "png");
    return { bytes, type, ext };
  } catch (err) {
    return { reason: String((err as Error)?.message ?? err).slice(0, 120) };
  } finally {
    clearTimeout(timer);
  }
}

export class ReferenceUse {
  private art = new Map<string, Used>();
  private sprites = new Map<string, Used>();
  private world = new Map<string, Used>();

  /** `opts.fetch`: tests; the fetch that copies a reused sprite's bytes (default: the global fetch). */
  constructor(private opts: { fetch?: typeof fetch } = {}) {}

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
      if (standing(proven.asset, need) === "foreign" && cur?.slot.asset) continue;
      taken.add(proven.art.asset);
      const own = cur?.candidates.find((c) => c.asset.id === proven.asset.id);
      const first: Candidate = own ?? { asset: proven.asset, text: cur?.candidates[0]?.text ?? 0, score: cur?.candidates[0]?.score ?? 0 };
      const candidates = [first, ...(cur?.candidates ?? []).filter((c) => c !== own)];
      if (!cur || !cur.slot.asset || cur.fit === "poor" || cur.fit === "wrong_kind" || cur.fit === "none") {
        // A poor, wrong-kind or missing pick: the proven asset takes the slot, with its proven hue when the looks agree on colour; the old pick stays as an alternate.
        const alts = [cur?.slot.asset ?? "", ...candidates.map((c) => c.asset.id)].filter((id, i, all) => id && id !== proven.asset.id && all.indexOf(id) === i).slice(0, 3);
        const hue = coloursAgree(need.text, proven.art.look) ? skinHue(proven.asset, Math.max(-180, Math.min(180, Math.round(proven.art.hue ?? 0)))) : 0;
        picks.set(need.key, { slot: { asset: proven.asset.id, ...(alts.length ? { alts } : {}), ...(hue ? { hue } : {}) }, fit: "ok", candidates });
        // Portraits follow their character.
        for (const p of needs) if (p.sameAs === need.key) picks.set(p.key, { slot: { asset: proven.asset.id, ...(hue ? { hue } : {}) }, fit: "ok", candidates });
      } else {
        // A good pick stands, and stays at the head of the shortlist: it was matched to what this creator's
        // game says the thing is, and the model that reviews the shortlist tends to take its first entry.
        // The proven asset is offered right behind it (a chef that worked in a similar game must not lead
        // the list for a librarian whose own pick is good). When the pick is the proven asset, nothing moves.
        // The pick is the candidate the slot ended up with, which is not always the first: the matcher takes
        // one further down to avoid a repeat. The order of the others is kept.
        const pickAt = cur.candidates.findIndex((c) => c.asset.id === cur.slot.asset);
        if (cur.slot.asset === proven.asset.id) {
          // The pick is the proven asset itself: nothing moves.
        } else if (pickAt < 0) {
          // The pick is not in its own shortlist (a pick carried over): the proven asset is offered first among the rest.
          picks.set(need.key, { ...cur, candidates });
        } else {
          const rest = cur.candidates.filter((c) => c !== own);
          const at = rest.findIndex((c) => c.asset.id === cur.slot.asset);
          picks.set(need.key, { ...cur, candidates: [...rest.slice(0, at + 1), first, ...rest.slice(at + 1)] });
        }
      }
      this.art.set(need.key, { asset: proven.asset.id, from: proven.art.from });
    }
  }

  private provenFor(
    art: PackArt[], need: SlotNeed, role: ReferenceRole, vocab: string | undefined, needs: SlotNeed[], picks: Map<string, PickLike>, byId: Map<string, Asset>, taken: Set<string>,
  ): { art: PackArt; asset: Asset } | undefined {
    const ranked = art
      .map((a, i) => ({ a, i, m: lookOverlap(need.text, a.look) }))
      .filter((x) => compatible(x.a, role, vocab) && x.m.score >= ART_LOOK_MIN && x.m.shared >= ART_SHARED_MIN && attributesAgree(need.text, x.a.look))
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
   * generated sprite, before any image is asked for. `generated` is changed in place. Each chosen
   * sprite's bytes are copied into this game (`target`), and the slot and manifest entry carry the
   * new URL; a sprite that cannot be copied leaves its slot to normal generation.
   */
  async reuseSprites(pack: ReferencePack | null | undefined, spec: GameSpec, picks: Map<string, PickLike>, generated: Map<string, { slot: Slot; asset: Asset }>, target: SpriteCopyTarget): Promise<void> {
    if (!pack?.sprites.length) return;
    const chosen: { key: string; s: PackSprite }[] = [];
    // The refined needs the asset job matched these picks against (offline.ts `entityNeeds`).
    const needs = entityNeeds(spec)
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
        .filter((x) => attributesAgree(need.text, x.s.look))
        .filter((x) => !fig || fitsFigure(x.s.asset, fig))
        .sort((x, y) => y.m.score - x.m.score || y.s.score - x.s.score || x.i - y.i)[0];
      if (!best) continue;
      usedSprites.add(best.s);
      chosen.push({ key: need.key, s: best.s });
    }
    const doFetch = this.opts.fetch ?? globalThis.fetch;
    const copied = await Promise.all(chosen.map(async ({ key, s }) => {
      const got = await fetchSprite(s.url, doFetch);
      if ("reason" in got) {
        target.log?.(`[references] sprite for ${key} not reused (${got.reason}); it will be drawn new`);
        return undefined;
      }
      let url: string;
      try {
        url = await target.host.putAsset(target.gameId, `${slug(key)}.${got.ext}`, got.bytes, got.type);
      } catch (err) {
        target.log?.(`[references] sprite for ${key} not reused (store failed: ${String((err as Error)?.message ?? err).slice(0, 120)})`);
        return undefined;
      }
      return url ? { key, s, url, hash: refId(got.bytes) } : undefined;
    }));
    // Ids are given in slot order once every copy is stored, so they do not depend on which fetch
    // finished first; two slots whose copies have the same bytes (each stored under its own file)
    // get `-2`, `-3` after the hash so neither manifest entry replaces the other.
    const ids = new Set<string>();
    for (const c of copied) {
      if (!c) continue;
      let id = c.hash;
      for (let n = 2; ids.has(id) || [...generated.values()].some((g) => g.asset.id === id); n++) id = `${c.hash}-${n}`;
      ids.add(id);
      generated.set(c.key, { slot: { asset: id, url: c.url }, asset: { ...c.s.asset, id, file: c.url } });
      this.sprites.set(c.key, { asset: id, from: c.s.from });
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

/**
 * A reused sprite's asset id in the new game's bundle: `ref:` and the first 12 hex digits of the
 * copied bytes' SHA-256 (code review 2, item 12). The bundle is public, so the id never names the
 * game the sprite was drawn for; that game stays known only inside this run (`Used.from`, for the
 * reuse note's count of games). The same picture copied twice gets the same id.
 */
export function refId(bytes: Uint8Array): string {
  return `ref:${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}`;
}
