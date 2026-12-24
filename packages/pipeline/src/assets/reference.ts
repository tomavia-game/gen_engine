import { createHash } from "node:crypto";
import type { Asset, AssetManifest, GameSpec, PackArt, PackSprite, PipelineHost, ReferencePack, ReferenceRole, ResolvedAssets } from "@gen/spec";
import { slug } from "../util/text";
import type { SlotNeed } from "./slots";
import { entityNeeds, type Candidate } from "./offline";
import { figureOf, fitsFigure, isCastSlot, skinHue } from "./figure";
import { fitsKind, kindOf } from "./kind";
import { standing } from "./culture";
import { attributesAgree, coloursAgree } from "../reference/attributes";

export const ART_LOOK_MIN = 0.5;
export const ART_SHARED_MIN = 2;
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

export function lookWords(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of text.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
    if (w.length < 3 || STOP.has(w)) continue;
    out.add(w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
  }
  return out;
}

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

export function roleOfSlot(key: string): ReferenceRole | undefined {
  return ROLES[key.split(":")[0]!];
}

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

function compatible(x: { role: ReferenceRole; vocab?: string }, role: ReferenceRole, vocab: string | undefined): boolean {
  return x.role === role && (vocab === undefined || x.vocab === vocab);
}

const groupOf = (n: SlotNeed): string | undefined => (isCastSlot(n.key) && n.kind === "character" ? "cast" : n.group);

interface Used {
  asset: string;
  from: string;
}

export const SPRITE_COPY_MAX_BYTES = 4 * 1024 * 1024;
export const SPRITE_COPY_TIMEOUT_MS = 8_000;

export interface SpriteCopyTarget {
  gameId: string;
  host: Pick<PipelineHost, "putAsset">;
  log?: (s: string) => void;
}

const EXT_TYPES: Record<string, string> = { png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };
const TYPE_EXTS: Record<string, string> = { "image/png": "png", "image/webp": "webp", "image/jpeg": "jpg", "image/gif": "gif" };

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

  constructor(private opts: { fetch?: typeof fetch } = {}) {}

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
      const kind = kindOf(need);
      if (kind && !fitsKind(proven.asset, kind) && cur?.slot.asset) continue;
      if (standing(proven.asset, need) === "foreign" && cur?.slot.asset) continue;
      taken.add(proven.art.asset);
      const own = cur?.candidates.find((c) => c.asset.id === proven.asset.id);
      const first: Candidate = own ?? { asset: proven.asset, text: cur?.candidates[0]?.text ?? 0, score: cur?.candidates[0]?.score ?? 0 };
      const candidates = [first, ...(cur?.candidates ?? []).filter((c) => c !== own)];
      if (!cur || !cur.slot.asset || cur.fit === "poor" || cur.fit === "wrong_kind" || cur.fit === "none") {
        const alts = [cur?.slot.asset ?? "", ...candidates.map((c) => c.asset.id)].filter((id, i, all) => id && id !== proven.asset.id && all.indexOf(id) === i).slice(0, 3);
        const hue = coloursAgree(need.text, proven.art.look) ? skinHue(proven.asset, Math.max(-180, Math.min(180, Math.round(proven.art.hue ?? 0)))) : 0;
        picks.set(need.key, { slot: { asset: proven.asset.id, ...(alts.length ? { alts } : {}), ...(hue ? { hue } : {}) }, fit: "ok", candidates });
        for (const p of needs) if (p.sameAs === need.key) picks.set(p.key, { slot: { asset: proven.asset.id, ...(hue ? { hue } : {}) }, fit: "ok", candidates });
      } else {
        const pickAt = cur.candidates.findIndex((c) => c.asset.id === cur.slot.asset);
        if (cur.slot.asset === proven.asset.id) {
        } else if (pickAt < 0) {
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
      if (group && needs.some((x) => x.key !== need.key && !x.sameAs && groupOf(x) === group && picks.get(x.key)?.slot.asset === asset.id)) continue;
      return { art: a, asset };
    }
    return undefined;
  }

  async reuseSprites(pack: ReferencePack | null | undefined, spec: GameSpec, picks: Map<string, PickLike>, generated: Map<string, { slot: Slot; asset: Asset }>, target: SpriteCopyTarget): Promise<void> {
    if (!pack?.sprites.length) return;
    const chosen: { key: string; s: PackSprite }[] = [];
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

export function refId(bytes: Uint8Array): string {
  return `ref:${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}`;
}
