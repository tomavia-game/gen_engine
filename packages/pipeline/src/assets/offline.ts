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
import { searchLibrary, tokenize } from "@gen/assets/search";
import { openNeeds, refineForOpenWorld, refineObjectFamily, refineThrown, refineWorldNeeds, strictPool, type OpenNeed } from "./open";
import { entitySlots, themeArtBiome, themeObjectFamily, worldSlotNeeds, type SlotNeed } from "./slots";
import { eraOf, presentDay } from "./setting";
import { namesThing } from "./shots";
import { figureOf, fitsFigure, isCastSlot } from "./figure";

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
export function rank(manifest: AssetManifest, need: SlotNeed | OpenNeed, k = 8): Candidate[] {
  if ("steps" in need && need.steps) return rankPool(strictPool(manifest, need), need, k);
  let pool = manifest.assets.filter((a) => a.kind === need.kind && (need.kind !== "vehicle" || !a.roles.includes("wreck")));
  // A named object (#60): a prop that is the thing its name says ("Lantern Pumpkin", "Apple Crate"), wherever the
  // library keeps it, when the renderers can draw it in the object's place. Otherwise the role art below.
  if (need.thing?.length) {
    // A landmark is scenery of its place: only the place's own art set (or its biome's, when a theme swapped it).
    // An object is a thing, wherever the library keeps it (the farm's lantern pumpkin is in the autumn woods).
    const sight = need.key.startsWith("landmark:");
    const things = pool.filter((a) => standsInFor(a, need) && (!sight || [need.artBiome, need.biome].some((b) => !!b && a.biomes.includes(b))));
    if (things.length) {
      // The words of the name decide first ("Lantern Pumpkin": the pumpkin lantern, not a pumpkin vine with a
      // stem the look mentions), then the look and the place.
      const words = nameWords(need.named ?? "");
      const hits = (a: Asset) => words.filter((w) => tokenize(a.name).includes(w)).length;
      return rankPool(things, need, things.length).sort((a, b) => hits(b.asset) - hits(a.asset)).slice(0, k);
    }
  }
  if (need.role) {
    const withRole = pool.filter((a) => a.roles.includes(need.role!));
    if (withRole.length) pool = withRole;
  }
  // A thing thrown by hand (a bomb, a flask, a coin; role `thrown`) is not what a creature spits or shoots:
  // it answers a shot only when the look speaks of throwing or of such a thing.
  if (need.key.startsWith("proj:") && !THROW_WORDS.test(need.text.toLowerCase())) {
    const shots = pool.filter((a) => !a.roles.includes("thrown"));
    if (shots.length) pool = shots;
  }
  // Block art that carries biomes so tree blocks find it (driftwood, a cactus) is not a sight to name a place after.
  // Nor is a mechanic's picture (a pressure plate, a checkpoint, a sign with the object's frames): as scenery it
  // promises a mechanic that is not there (#59: a hotel's cake shelf was a pressure plate).
  const sight = need.key.startsWith("landmark:");
  if (sight || need.key.startsWith("prop:")) {
    const sights = pool.filter((a) => !(sight && a.roles.includes("block")) && !a.roles.includes("object"));
    if (sights.length) pool = sights;
  }
  if (need.world && need.biome) {
    // The theme's art set first (a neon game's city is the modern downtown), then the biome's own.
    const inArt = need.artBiome ? pool.filter((a) => a.biomes.includes(need.artBiome!)) : [];
    const inBiome = inArt.length ? inArt : pool.filter((a) => a.biomes.includes(need.biome!));
    if (inBiome.length) pool = inBiome;
  }
  // Generic furniture stands in every room of a biome (a noodle bar, a flat, a clinic): pieces made for one
  // kind of place (a hospital bed, a shop counter, station lockers) stay out of it (issue #27).
  if (need.world && need.role === "furniture" && !need.place) {
    const neutral = pool.filter((a) => !a.roles.some((r) => PLACE_FURNITURE.has(r)));
    if (neutral.length) pool = neutral;
  }
  // A room piece (#27): furniture of that kind of room (a clinic's bed, a station's lockers), never another
  // room's; without one in the biome, the biome's plain furniture. Its alternates are drawn too, so only
  // pieces that fit the room go in the pool.
  if (need.world && need.place) pool = placePool(pool, need.place);
  return rankPool(pool, need, k);
}

/** Props that are not a thing to stand in an object's place: buildings, set pieces, blocks, mechanics, wall and water art. */
const NOT_A_THING = new Set(["object", "structure", "building", "poi", "block", "hanging", "wall", "water"]);
/** Props that are not a named landmark: a mechanic's picture promises a mechanic; block art is for building. */
const NOT_A_SIGHT = new Set(["object", "block", "hanging", "poi"]);

/**
 * Whether a prop can draw a named object or landmark (#59, #60): it is the thing (its name or tags carry the noun of
 * the name), it stands on the ground (pivot at the base; hanging art would float above its spot), and, for an
 * object, it is object-sized and, when the object is stretched to its collider (a push block), about square, so
 * stretching does not distort it.
 */
function standsInFor(a: Asset, need: SlotNeed): boolean {
  const sight = need.key.startsWith("landmark:");
  if (a.kind !== "prop" || a.roles.some((r) => (sight ? NOT_A_SIGHT : NOT_A_THING).has(r)) || !namesThing(a, need.thing!)) return false;
  const f = a.frames.idle?.[0];
  if (!f || f.py < f.h * 0.9 || (!sight && a.tiles > 2.5)) return false;
  return !need.fit || (f.w / f.h > 0.65 && f.w / f.h < 1.55);
}

const THROW_WORDS = /\b(throw\w*|toss\w*|lob\w*|hurl\w*|bombs?|flasks?|pots?|kegs?|coins?|gears?|cogs?|seeds?|pods?|pucks?|darts?|envelopes?|letters?|pebbles?|stones?|grenades?|bottles?|fuse)\b/;

/** Roles of furniture that belongs to one kind of place. */
const PLACE_FURNITURE = new Set(["clinic", "station", "office", "shop", "counter", "kitchen", "bed", "lockers"]);

/** Roles and tags that make a piece belong to a kind of room. */
const PLACE_WORDS: Record<string, string[]> = {
  shop: ["shop", "counter", "market"],
  clinic: ["clinic", "hospital", "bed", "cot", "bunk", "bedroll"],
  station: ["station", "lockers", "office", "desk"],
  home: ["sofa", "television", "fridge", "kitchen", "bed", "rocking", "chair", "table"],
  hangout: ["cafe", "tavern", "bar", "table", "stool", "cushions"],
  workshop: ["workbench", "anvil", "forge", "tool", "desk"],
};

/** The pieces of a biome's furniture that fit a kind of room, else its plain furniture. */
export function placePool(pool: Asset[], place: string): Asset[] {
  const words = new Set(PLACE_WORDS[place] ?? [place]);
  const own = (a: Asset) => a.roles.some((r) => words.has(r)) || a.tags.some((t) => words.has(t));
  // Never a piece made for another kind of room (a hospital bed in a home: its "clinic" is not a home word).
  const fits = pool.filter((a) => a.roles.every((r) => !PLACE_FURNITURE.has(r) || words.has(r)));
  const matching = fits.filter(own);
  if (matching.length) return matching;
  const neutral = fits.filter((a) => !a.roles.some((r) => PLACE_FURNITURE.has(r)));
  return neutral.length ? neutral : fits.length ? fits : pool;
}

const nameWords = (name: string) => tokenize(name).filter((w) => !["west", "east", "north", "south", "first", "second", "third"].includes(w));

/** What plainly present-day art loses in a period game: more than a shared word or two, less than the kind it is. */
const ERA_PENALTY = 3;

/** Text relevance plus role and biome suitability over a prepared pool, best first. */
function rankPool(pool: Asset[], need: SlotNeed, k: number): Candidate[] {
  if (!pool.length) return [];
  const textScore = new Map(searchLibrary({ assets: pool }, { text: need.text, biome: need.biome }, pool.length).map((h) => [h.asset.id, h.score]));
  const out = pool.map((asset): Candidate => {
    const text = textScore.get(asset.id) ?? 0;
    let bonus = 0;
    need.prefer.forEach((r, i) => {
      if (asset.roles.includes(r)) bonus += i === 0 ? 4 : 1.5;
    });
    // The theme's art set counts as the biome (a clock's castle is drawn from the factory set).
    const home = (need as OpenNeed).steps ? need.biome : need.artBiome ?? need.biome;
    if (home && asset.biomes.includes(home)) bonus += 1;
    // A period game (#89): plainly present-day art loses to anything that fits about as well, and period art wins.
    if (need.era === "period") bonus += presentDay(asset) ? -ERA_PENALTY : asset.roles.includes("period") ? 2 : 0;
    // And the other way round: a 1930s taxi is not a far-future cab because both are "cabs".
    else if (asset.roles.includes("period")) bonus -= ERA_PENALTY;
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

/** Hue turns that tell apart two named characters the library can only draw with one asset. */
const CAST_HUES = [0, 120, -120, 60, -60, 180];

/**
 * Resolve every need in order. Grouped slots (enemies, NPCs, items) prefer an
 * asset not yet used in their group if it scores within 75% of the best.
 *
 * The cast (the hero, named characters and bosses, figure.ts) is held to what its look
 * tags say it is: a candidate of another species or the other sex never wins while one
 * that fits exists anywhere in the pool, and a slot nothing fits counts as poor (a custom
 * sprite is made for priority slots). The hero and the named characters share one group in
 * which nobody takes an asset someone else has while a fitting one is free; when the library
 * has run out, a reused asset is told apart by a hue turn.
 */
export function resolveNeeds(manifest: AssetManifest, needs: SlotNeed[]): Map<string, OfflinePick> {
  const picks = new Map<string, OfflinePick>();
  const used = new Map<string, Set<string>>();
  const reused = new Map<string, number>();
  const ordered = [...needs].sort((a, b) => b.genPriority - a.genPriority);
  for (const need of ordered) {
    if (need.sameAs) continue;
    let cands = rank(manifest, need, need.world ? 12 : 8);
    if (!cands.length) {
      picks.set(need.key, { slot: { asset: "" }, candidates: [], poor: true });
      continue;
    }
    const cast = isCastSlot(need.key);
    // Enemies are held to the animal their look names (a pale wolf is a wolf, not an eel that shares "pale"
    // and an archetype); what a person among them wears and carries is left to the words.
    const beast = need.key.startsWith("enemy:") ? figureOf(need.text) : {};
    const fig = cast ? figureOf(need.text) : beast.species && beast.species !== "human" ? { species: beast.species } : {};
    let misfit = false;
    let deep: Candidate[] = [];
    if (fig.species || fig.sex) {
      // Look through the whole pool: the cat that fits may rank below a grey-haired druid on text alone.
      deep = rank(manifest, need, Number.MAX_SAFE_INTEGER).filter((c) => fitsFigure(c.asset, fig));
      if (deep.length) cands = [...cands.filter((c) => fitsFigure(c.asset, fig)), ...deep].filter((c, i, all) => all.findIndex((x) => x.asset.id === c.asset.id) === i).slice(0, Math.max(cands.length, 4));
      else misfit = true;
    }
    let chosen = cands[0]!;
    let hue = 0;
    const group = cast && need.kind === "character" ? "cast" : need.group;
    if (group) {
      const u = (used.get(group) ?? used.set(group, new Set()).get(group))!;
      const fresh = cands.find((c) => !u.has(c.asset.id) && c.score >= cands[0]!.score * (group === "cast" ? 0.5 : 0.75))
        ?? (group === "cast" ? (deep.length ? deep : rank(manifest, need, Number.MAX_SAFE_INTEGER)).find((c) => !u.has(c.asset.id) && c.text > 0) : undefined);
      if (fresh) chosen = fresh;
      else if (group === "cast") {
        const n = (reused.get(chosen.asset.id) ?? 0) + 1;
        reused.set(chosen.asset.id, n);
        hue = CAST_HUES[n % CAST_HUES.length]!;
      }
      if (group === "cast" && !cands.includes(chosen)) cands = [chosen, ...cands];
      u.add(chosen.asset.id);
    }
    // World slots vary among every equally suitable asset; entities keep a few runners-up for rematches.
    const alts = (need.world ? cands.filter((c) => c !== chosen) : cands.filter((c) => c !== chosen).slice(0, 3)).map((c) => c.asset.id);
    const paint = (need as OpenNeed).paint;
    if (paint !== undefined) hue = paintShift(chosen.asset, paint);
    picks.set(need.key, {
      slot: { asset: chosen.asset.id, ...(alts.length ? { alts } : {}), ...(hue ? { hue } : {}) },
      candidates: cands,
      // A hero drawn for the look serves a named character as well as an NPC sheet does.
      poor: misfit || chosen.text < POOR_TEXT_SCORE || (!!need.prefer[0] && !chosen.asset.roles.includes(need.prefer[0]) && need.kind !== "item" && !(need.key.startsWith("npc:") && chosen.asset.roles.includes("hero"))
        // A boss whose look says what it is (a man in a white suit) and whose art is that is a match, whichever attack roles the art carries.
        && !(need.key.startsWith("boss:") && !!(fig.species || fig.sex) && !misfit && fitsFigure(chosen.asset, fig))),
    });
  }
  for (const need of needs) {
    if (!need.sameAs) continue;
    const src = picks.get(need.sameAs);
    if (src) picks.set(need.key, { slot: { asset: src.slot.asset, ...(src.slot.hue ? { hue: src.slot.hue } : {}) }, candidates: src.candidates, poor: src.poor });
  }
  return picks;
}

/** Hue and saturation of a #rrggbb colour. */
function hueSat(hex: string): [number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (!d) return [0, 0];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / max];
}

const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/**
 * Hue rotation that repaints an asset's dominant hue to `target`. 0 when the asset has no
 * strong hue, or already shows the target colour among its main colours (a mint scooter
 * whose largest hue band is its brown seat keeps its mint paint).
 */
export function paintShift(a: Asset, target: number): number {
  if (a.hueShare < 0.25) return 0;
  if (a.colors.slice(0, 4).some((c) => { const [h, s] = hueSat(c); return s > 0.15 && hueGap(h, target) < 50; })) return 0;
  const d = ((target - a.hue + 540) % 360) - 180;
  return Math.abs(d) < 20 ? 0 : Math.round(d);
}

/**
 * Every slot a game needs: entity slots from the spec, open-world slots from the spec's
 * open tables (vehicles, pedestrians, blocks, points of interest, street terrain), then
 * world slots from the generated world. The first need for a key wins, so the open-world
 * needs, which know the fallbacks of street terrain, take precedence over plain world ones.
 */
export function allNeeds(spec: GameSpec): { needs: SlotNeed[]; worldError?: string } {
  const world = worldSlotNeeds(spec);
  const entity = refineForOpenWorld(spec, refineThrown(spec, entitySlots(spec)));
  const open = openNeeds(spec);
  const keys = new Set(entity.map((n) => n.key));
  const first = [...entity, ...open.filter((n) => !keys.has(n.key))];
  for (const n of open) keys.add(n.key);
  const era = eraOf(spec);
  const all = refineObjectFamily([...first, ...refineWorldNeeds(world.needs.filter((n) => !keys.has(n.key)))], (b) => themeObjectFamily(spec, b)).map((n) => {
    const art = n.world && n.biome ? themeArtBiome(spec, n.biome) : undefined;
    return { ...n, ...(art ? { artBiome: art } : {}), ...(era ? { era } : {}) };
  });
  return { needs: all, ...(world.error ? { worldError: world.error } : {}) };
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
