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
import { askedFor, cultureOf, everyday, inTheWild, ofSetting, standing, withoutForeign } from "./culture";
import { SETTINGS, eraOf, indoorBackdrop, presentDay } from "./setting";
import { namesThing, singular } from "./shots";
import { HARBOUR_SCENERY, isBuildingName, isDwelling, isCaveSight, isHarbourName, isLooseName, isStrayWreck, sameKindOfSight, throneOf } from "./sights";
import { promisesPeace } from "@gen/verify/peace";
import { mustBeUnarmed, unarmed } from "./armed";
import { NO_PICTURE, colourMatch, itemPool, itemRank, itemScale, plainItem, relatedItem, strangeWords, unnamedItem } from "./items";
import { SKIN_TURN, assetFigure, figureOf, fitsFigure, hasSkin, isCastSlot, plainClothes } from "./figure";
import { fitsKind, hasBody, headBonus, kindOf, mismatchReason, nameBonus, ofTrade, styleOf, tradeMissing, unnamedSight, unnamedThing, type Kind } from "./kind";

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
  manifest = ofSetting(manifest, need);
  if ("steps" in need && need.steps) return rankPool(strictPool(manifest, need), need, k);
  let pool = manifest.assets.filter((a) => (a.kind === need.kind || (!!need.animal && isAnimal(a, need.animal))) && (need.kind !== "vehicle" || !a.roles.includes("wreck")));
  pool = itemPool(manifest, need, pool);
  // A named object (#60): a prop that is the thing its name says ("Lantern Pumpkin", "Apple Crate"), wherever the
  // library keeps it, when the renderers can draw it in the object's place. Otherwise the role art below.
  if (need.thing?.length) {
    // A landmark is scenery of its place: only the place's own art set, and when a theme swapped the set (a kitchen
    // written as a dungeon, #231) only the swapped one: the kitchen's Proofing Stone is not the temple's offering stone.
    // An object is a thing, wherever the library keeps it (the farm's lantern pumpkin is in the autumn woods).
    const sight = need.key.startsWith("landmark:");
    const named = pool.filter((a) => standsInFor(a, need) && standing(a, need) !== "foreign");
    const own = named.filter((a) => !sight || (need.artBiome ? a.biomes.includes(need.artBiome) : !!need.biome && a.biomes.includes(need.biome)));
    const wide = sight && !own.length && (!need.artBiome || need.artBiome === "city") && !need.culture && (PLAIN_SETS.has(need.biome ?? "") || TOWN_SETS.has(need.biome ?? ""));
    const found = wide ? named.filter((a) => isThing(a, need)) : own;
    const whole = found.filter((a) => !isStrayWreck(a, need.text));
    const things = whole.length ? whole : found;
    if (things.length) {
      // The words of the name decide first ("Lantern Pumpkin": the pumpkin lantern, not a pumpkin vine with a
      // stem the look mentions), then the look and the place.
      const words = nameWords(need.named ?? "");
      const hits = (a: Asset) => words.filter((w) => tokenize(a.name).includes(w)).length;
      const exact = (a: Asset) => +(a.name.toLowerCase() === need.named?.toLowerCase());
      const most = Math.max(...things.map(hits));
      const closest = sight ? things.filter((x) => hits(x) === most) : things;
      return rankPool(closest, need, closest.length).sort((a, b) => hits(b.asset) - hits(a.asset) || exact(b.asset) - exact(a.asset)).slice(0, k);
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
    if ((need.daily && need.key.startsWith("prop:")) || (inTheWild(need) && /^(prop|terrain):/.test(need.key))) {
      const own = pool.filter((a) => standing(a, need) === "own");
      if (own.length >= (need.key.startsWith("terrain:") ? 1 : 2)) pool = own;
    }
    if (need.harbour) pool = [...pool, ...manifest.assets.filter((a) => a.kind === "prop" && a.roles.includes(need.role!) && !a.biomes.includes(need.biome!) && a.biomes.includes("harbor") && HARBOUR_SCENERY.test(a.name.toLowerCase()))];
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
  const lamp = need.role === "torch" && a.roles.includes("torch");
  if (a.kind !== "prop" || (!lamp && a.roles.some((r) => (sight ? NOT_A_SIGHT : NOT_A_THING).has(r))) || !namesThing(a, need.thing!)) return false;
  const f = a.frames.idle?.[0];
  if (!f || f.py < f.h * 0.9 || (!sight && a.tiles > 2.5)) return false;
  if (need.role === "altar" && lastNoun(a) !== need.thing![0]) return false;
  return !need.fit || (f.w / f.h > 0.65 && f.w / f.h < 1.55);
}

const PLAIN_SETS = new Set(["meadow", "forest", "autumn_woods", "farm", "village", "castle", "city", "harbor", "library", "mountain", "ruins"]);
const TOWN_SETS = new Set(["city", "downtown", "suburbs", "harbor", "factory"]);

function isThing(a: Asset, need: SlotNeed): boolean {
  if (lastNoun(a) !== need.thing![0] || a.tiles < 1 || a.roles.includes("sign")) return false;
  const stuff = throneOf(a);
  if (stuff) return stuff.test(need.text.toLowerCase());
  if (isBuildingName(need.thing![0]!) && !isBuilding(a) && !nameWords(need.named ?? "").some((w) => singular(w) !== need.thing![0] && tokenize(a.name).includes(w))) return false;
  return !a.biomes.length || a.biomes.some((b) => PLAIN_SETS.has(b) || (TOWN_SETS.has(need.artBiome ?? need.biome ?? "") && TOWN_SETS.has(b)));
}

const lastNoun = (a: Asset): string => singular(a.name.toLowerCase().split(/[^a-z-]+/).filter(Boolean).pop() ?? "");

const isAnimal = (a: Asset, species: string): boolean => a.kind === "creature" && !a.roles.includes("fantasy") && !a.roles.includes("scifi") && assetFigure(a).head.species === species;

function placeSigns(manifest: AssetManifest, need: SlotNeed): Candidate[] {
  const home = need.artBiome ?? need.biome;
  const signs = ofSetting(manifest, need).assets.filter((a) => a.kind === "prop" && a.roles.includes("sign") && !a.roles.some((r) => NOT_A_SIGHT.has(r)) && !!home && a.biomes.includes(home));
  const plain = signs.filter((a) => /\b(sign|signpost|marker|milestone|plaque|tablet|board)\b/.test(a.name.toLowerCase()));
  return rankPool(plain.length ? plain : signs, need, 12);
}

const isBuilding = (a: Asset): boolean => a.roles.some((r) => r === "structure" || r === "building" || r === "poi");

const LOOK_ONLY = new Set(tokenize("large small big huge tiny tall short long low wide narrow round square old new stone wooden wood iron steel brass metal bronze glass gold golden silver red blue green grey gray black white brown yellow orange pink purple pale dark bright warm cold glowing lit unlit cracked broken worn mossy landmark front side open closed sun light stand structure building poi tall wall water sign rock pillar tree lantern roof door window"));

function related(need: SlotNeed, a: Asset): boolean {
  const place = new Set([need.biome, need.artBiome].flatMap((b) => (b ? tokenize(b.replace(/_/g, " ")) : [])));
  const own = new Set(tokenize(`${a.name} ${a.tags.join(" ")}`).filter((t) => !place.has(t) && !LOOK_ONLY.has(t)));
  return tokenize(need.text).some((t) => own.has(t));
}

const CONDITIONS = new Set(tokenize("frozen sunken drowned flooded lost great last first"));
const STYLED = new Set(["candyland", "haunted", "alien", "space_station", "lab", "volcano", "underwater", "desert", "crypt", "dungeon", "sewer", "snow", "jungle", "sky_islands", "crystal_cave", "temple"]);
const OUTDOORS = new Set(["meadow", "forest", "autumn_woods", "farm", "village", "city", "harbor", "beach", "mountain", "swamp", "jungle", "snow", "desert", "ruins", "castle", "sky_islands", "haunted", "suburbs", "downtown", "candyland"]);
const LATER_TOWNS = new Set(["downtown", "suburbs", "factory"]);
const LATER_PLACES = new Set([...LATER_TOWNS, "space_station", "lab", "alien"]);
const OTHER_AGE = ["modern", "scifi", "period", "wasteland", "frontier", "western", "egyptian", "east_asian"];

function widerSights(manifest: AssetManifest, need: SlotNeed): Candidate[] {
  const home = need.artBiome ?? need.biome;
  if (!home) return [];
  const later = LATER_PLACES.has(home);
  const fits = (a: Asset): boolean => {
    const own = a.biomes.includes(home);
    if (a.kind !== "prop" || a.roles.some((r) => r === "object" || r === "block" || r === "hanging" || r === "sign") || standing(a, need) === "foreign") return false;
    const f = a.frames.idle?.[0];
    if (!f || f.py < f.h * 0.9) return false;
    if (own) return true;
    const stuff = throneOf(a);
    if (stuff) return stuff.test(need.text.toLowerCase());
    if (a.roles.some((r) => OTHER_AGE.includes(r)) && standing(a, need) !== "own") return false;
    if (later) return a.biomes.some((b) => TOWN_SETS.has(b));
    return !a.biomes.length || (a.biomes.some((b) => !STYLED.has(b)) && !a.biomes.every((b) => LATER_TOWNS.has(b)));
  };
  const noun = need.thing![0]!;
  if (isLooseName(noun)) return [];
  const outdoors = OUTDOORS.has(home);
  const pool = ofSetting(manifest, need).assets.filter(fits);
  const named = (a: Asset) => {
    const words = a.name.toLowerCase().split(/[^a-z-]+/).filter(Boolean);
    return singular(words.at(-1) ?? "") === noun || words.slice(-2).join("") === noun;
  };
  const kind = (a: Asset) => sameKindOfSight(noun, need.biome, a) && (outdoors || !isBuildingName(noun));
  const same = pool.filter((a) => named(a) && (outdoors || !isBuilding(a)) && (!isBuildingName(noun) || kind(a)));
  const wide = same.length ? same : pool.filter(kind);
  const near = wide.filter((a) => a.biomes.includes(home));
  return rankPool(near.length ? near : wide, need, 12);
}

const SCENE = /^prop:([^:]+):/;

function clearScenery(needs: SlotNeed[], picks: Map<string, OfflinePick>): void {
  const seen = new Map<string, Set<string>>();
  for (const n of needs) {
    const pick = n.key.startsWith("landmark:") && n.biome ? picks.get(n.key) : undefined;
    const id = pick?.slot.asset;
    if (id && !pick!.candidates[0]?.asset.roles.includes("sign") && !isDwelling(pick!.candidates[0]?.asset.name ?? "")) (seen.get(n.biome!) ?? seen.set(n.biome!, new Set()).get(n.biome!))!.add(id);
  }
  const byKey = new Map(needs.map((n) => [n.key, n]));
  for (const [key, p] of picks) {
    const taken = seen.get(SCENE.exec(key)?.[1] ?? "");
    if (!taken || ![p.slot.asset, ...(p.slot.alts ?? [])].some((id) => taken.has(id))) continue;
    let left = [p.slot.asset, ...(p.slot.alts ?? [])].filter((id) => !taken.has(id));
    const culture = byKey.get(key)?.culture;
    const own = culture ? p.candidates.filter((c) => left.includes(c.asset.id) && c.asset.roles.includes(culture)).map((c) => c.asset.id) : [];
    if (own.length >= 2) left = own;
    if (!left.length) continue;
    const { alts: _, ...slot } = p.slot;
    picks.set(key, { ...p, slot: { ...slot, asset: left[0]!, ...(left.length > 1 ? { alts: left.slice(1) } : {}) }, candidates: p.candidates.filter((c) => !taken.has(c.asset.id)) });
  }
}

function sightCandidates(manifest: AssetManifest, need: SlotNeed, cands: Candidate[]): Candidate[] {
  const top = cands[0]!;
  const named = cands.filter((c) => !unnamedSight(need, c.asset) && c.score >= top.score * 0.5);
  if (named.length) return named;
  const noun = need.thing![0]!;
  const sameKind = (a: Asset) => sameKindOfSight(noun, need.biome, a);
  if (need.culture && isBuildingName(noun)) {
    const own = manifest.assets.filter((a) => a.kind === "prop" && isBuilding(a) && standing(a, need) === "own" && sameKind(a));
    const home = own.filter((a) => a.biomes.includes((need.artBiome ?? need.biome)!));
    if (own.length) return rankPool(home.length ? home : own, need, 12);
  }
  const alike = cands.filter((c) => sameKind(c.asset));
  if (alike.length && (need.culture || isCaveSight(noun, need.biome) || alike[0] === top)) return alike;
  const nameOnly = nameWords(need.named ?? "").filter((w) => !LOOK_ONLY.has(w) && !CONDITIONS.has(w));
  if (nameOnly.some((w) => tokenize(top.asset.name).includes(w)) && related(need, top.asset)) return [top];
  const wider = widerSights(manifest, need);
  if (wider.length) return wider;
  if (related(need, top.asset)) return [top];
  const signs = placeSigns(manifest, need);
  return signs.length ? signs : [top];
}

function nearItems(manifest: AssetManifest, need: SlotNeed, cands: Candidate[]): Candidate[] {
  const all = rank(manifest, need, Number.MAX_SAFE_INTEGER);
  const near = all.filter((c) => relatedItem(need, c.asset));
  if (near.length) return near.slice(0, 8);
  const plain = NO_PICTURE.flatMap((id) => all.filter((c) => c.asset.id === id));
  return plain.length ? plain : cands;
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
const CULTURE_BONUS = 3;
const COSTUME = /\b(ninja|samurai|mage|wizard|witch|pirate|knight|astronaut)\b/;
const KIND_TIE = 0.5;

/** Text relevance plus role and biome suitability over a prepared pool, best first. */
function rankPool(pool: Asset[], need: SlotNeed, k: number): Candidate[] {
  if (!pool.length) return [];
  pool = withoutForeign(pool, need);
  // Art of the 1920s and 1930s (role `period`) belongs to period games: elsewhere it stands in only when nothing else can.
  if (need.era !== "period") {
    const now = pool.filter((a) => !a.roles.includes("period"));
    if (now.length) pool = now;
  }
  if (need.kind === "character" && plainClothes(need.text)) {
    const plainly = pool.filter((a) => !COSTUME.test(a.name.toLowerCase()) || COSTUME.test(need.text.toLowerCase()));
    if (plainly.length) pool = plainly;
  }
  const textScore = new Map(searchLibrary({ assets: pool }, { text: need.text, biome: need.biome }, pool.length).map((h) => [h.asset.id, h.score]));
  const plain = plainItem(need);
  const out = pool.map((asset): Candidate => {
    const text = textScore.get(asset.id) ?? 0;
    let bonus = plain ? colourMatch(need, asset) - strangeWords(need, asset) - (asset.kind === "prop" ? 4 : 0) : 0;
    need.prefer.forEach((r, i) => {
      if (asset.roles.includes(r)) bonus += plain ? KIND_TIE : i === 0 ? 4 : 1.5;
    });
    // The theme's art set counts as the biome (a clock's castle is drawn from the factory set).
    const home = (need as OpenNeed).steps ? need.biome : need.artBiome ?? need.biome;
    if (home && asset.biomes.includes(home)) bonus += 1;
    // A period game (#89): plainly present-day art loses to anything that fits about as well, and period art wins.
    if (need.era === "period") bonus += presentDay(asset) ? -ERA_PENALTY : asset.roles.includes("period") ? 2 : 0;
    if (standing(asset, need) === "own") bonus += CULTURE_BONUS;
    if (need.animal && asset.kind === "creature") bonus += 6;
    // The hero of the game's own subject (#176): a word of the title or tagline and a word of the art's name or tags
    // that share their first six letters ("library" and "librarian", "archivists" and "archive").
    if (need.theme?.length) {
      const own = [...asset.name.toLowerCase().split(/[^a-z]+/), ...asset.tags].filter((t) => t.length >= 6);
      const hits = need.theme.filter((w) => own.some((t) => t.slice(0, 6) === w.slice(0, 6))).length;
      bonus += Math.min(2, hits) * 2;
    }
    // An entity of an open world with a setting: art made for another setting ranks down (open.ts refineForOpenWorld).
    const elsewhere = (need as OpenNeed).avoid;
    if (elsewhere?.length && !(need as OpenNeed).steps && asset.roles.some((r) => elsewhere.includes(r))) bonus -= 4;
    return { asset, text, score: text + bonus };
  });
  const place = new Map(plain ? out.map((c) => [c, itemRank(need, c.asset)] as const) : []);
  const at = (c: Candidate) => place.get(c) ?? 0;
  return out.sort((a, b) => at(b) - at(a) || b.score - a.score || a.asset.id.localeCompare(b.asset.id)).slice(0, k);
}

export type Slot = ResolvedAssets["slots"][string];

export interface OfflinePick {
  slot: Slot;
  candidates: Candidate[];
  poor: boolean;
  /**
   * Set when the chosen asset is not the kind of thing the slot's look names (kind.ts): a short reason such as
   * "a person drawn by Kobold Miner (a lizard)" or "a law fast_car (sirens) drawn by Muscle Car (fast_car)".
   * The asset is still returned (the game must draw something); `poor` is then true as well.
   */
  kindMismatch?: string;
}

/** Hue turns that tell apart two named characters (or two enemies, two vehicles) the library can only draw with one asset. */
const CAST_HUES = [0, 120, -120, 60, -60, 180];
const SKIN_HUES = [0, SKIN_TURN, -SKIN_TURN];

/** An unused asset may stand in for the best of its group only when it scores this share of it. */
const FRESH_SHARE = 0.75;
const CAST_FRESH_SHARE = 0.5;

/** Whether `c` may replace `best` for variety: the same kind of thing, and still a good match (issue #87). */
function sameKind(need: SlotNeed, c: Candidate, best: Candidate, kind: Kind | undefined): boolean {
  if (kind && fitsKind(best.asset, kind) && !fitsKind(c.asset, kind)) return false;
  if (itemRank(need, c.asset) < itemRank(need, best.asset)) return false;
  // The same body: another species never stands in for variety (a wolf for a cloud, a bird for a cloud puff),
  // when the look names one; a look that names none keeps the old rule.
  if ((kind?.figure || kind?.groups.length) && assetFigure(c.asset).head.species !== assetFigure(best.asset).head.species) return false;
  // The same archetype family: an asset that suits how the thing plays keeps a replacement that does too.
  const role = need.prefer[0];
  if (role && best.asset.roles.includes(role) && !c.asset.roles.includes(role)) return false;
  // Still a good text match: not a poor one, and comparable look words (two hover-bikes are two hover-bikes, recoloured).
  if (c.text < Math.min(POOR_TEXT_SCORE, best.text) || c.text < best.text * (need.kind === "vehicle" ? 0.75 : 0.5)) return false;
  return true;
}

/** Whether a pick is poor, and whether it is the wrong kind, for one need (resolve.ts asks this of the model's choice too). */
export function judgePick(need: SlotNeed, chosen: Candidate, kind = kindOf(need)): { poor: boolean; kindMismatch?: string } {
  // Not the kind: another body (species, sex, vehicle role), or, except for vehicles, outside the look's group
  // (a crate drawn by a loaf). A vehicle of the right kind role is not a wrong kind for its look's noun alone.
  const kindWrong = (kind && !fitsKind(chosen.asset, kind) && (!hasBody(chosen.asset, kind) || kind.groupFlags) ? mismatchReason(chosen.asset, kind) : undefined)
    // A thing the kinds do not know (a stapler, a shredder) or a named sight (a whale), drawn by art that is not it.
    ?? (!kind || (!kind.figure?.species && !kind.groups.length) ? unnamedThing(need, chosen.asset) : undefined)
    ?? unnamedSight(need, chosen.asset)
    ?? unnamedItem(need, chosen.asset, !!kind && fitsKind(chosen.asset, kind))
    ?? (!need.world && standing(chosen.asset, need) === "foreign" ? `art of another culture (${chosen.asset.name})` : undefined)
    // The hero's trade, when no art of it exists: a beekeeper drawn by a girl in a parka is a stand-in (#273).
    ?? tradeMissing(need, chosen.asset, kind);
  const fig = kind?.figure;
  // A world slot whose place draws another set by its theme (a kitchen written as a dungeon, desert dunes as ruins)
  // is matched by the set, not by the biome's word in its text.
  const themed = need.world && !!need.artBiome && chosen.asset.biomes.includes(need.artBiome);
  // A person of the look's own trade is a match by that, as a themed set is by its set: the Detective draws an
  // inspector whose other words ("notebook in hand, snow on shoulders") it does not share (#273).
  const poor = !!kindWrong || (chosen.text < POOR_TEXT_SCORE && !themed && !ofTrade(chosen.asset, kind)) || (!!need.prefer[0] && !chosen.asset.roles.includes(need.prefer[0]) && need.kind !== "item"
    && !(need.key.startsWith("landmark:") && !!need.thing?.length && chosen.asset.roles.includes(need.thing[0]!) && lastNoun(chosen.asset) === need.thing[0])
    // A hero drawn for the look serves a named character as well as an NPC sheet does.
    && !(need.key.startsWith("npc:") && (chosen.asset.roles.includes("hero") || (!!need.animal && chosen.asset.kind === "creature")))
    // A boss whose look says what it is (a man in a white suit) and whose art is that is a match, whichever attack roles the art carries.
    && !(need.key.startsWith("boss:") && !!fig && fitsFigure(chosen.asset, fig))
    // An enemy that is the kind of thing its look names is a match even when the art does not carry the slot's first
    // archetype (a heavy thug for a bruiser who charges): how it moves is the sim's, and a sprite is not spent on it.
    && !(need.key.startsWith("enemy:") && !!kind && fitsKind(chosen.asset, kind))
    // A vehicle the library has by the game's own name for it (a Stagecoach) is a match under whatever kind role it is filed (#238).
    && !(need.key.startsWith("vehicle:") && !!kind?.named && fitsKind(chosen.asset, kind)));
  return { poor, ...(kindWrong ? { kindMismatch: kindWrong } : {}) };
}

/** Candidates of the right kind first, each named by the look's head noun a little ahead; undefined when the library has none. */
function ofKind(manifest: AssetManifest, need: SlotNeed, kind: Kind): Candidate[] | undefined {
  // Inside the kind the look's words lead (#55): for things with a body, archetype roles count half (a man in a white
  // suit is the White Suit Boss, not the giant Jailer King the "giant" role favoured); for objects the preferred roles
  // name the kind itself (a pistol, a fast car) and keep their weight. The look's own nouns in the asset's name count too.
  const suits = (a: Asset) => (archetypes && askedFor(a, need) ? 2 : +ofTrade(a, kind));
  // The game's setting among the preferred roles keeps its full weight: the era comes right after the kind.
  const archetypes = need.kind === "enemy" || need.kind === "boss" || need.kind === "character" || need.kind === "creature";
  const setting = need.prefer.find((p, i) => i > 0 && (SETTINGS as readonly string[]).includes(p));
  const era = (a: Asset) => (archetypes && setting && a.roles.includes(setting) ? 0.75 : 0);
  // A weapon's first preferred role is its own kind (a pistol, not a machine pistol that shares "compact").
  const sub = (c: Candidate) => (need.kind === "weapon" && need.prefer[0] && c.asset.roles.includes(need.prefer[0]) ? 1 : 0);
  const lift = (cs: Candidate[]) => cs.map((c) => ({ ...c, score: +(c.text + (c.score - c.text) / (archetypes ? 2 : 1) + era(c.asset) + nameBonus(c.asset, need, kind)).toFixed(4) }))
    // The look's own trade first (#273): the Detective for an inspector with a magnifying glass, whatever else shares a scarf or a cap.
    .sort((a, b) => itemRank(need, b.asset) - itemRank(need, a.asset) || suits(b.asset) - suits(a.asset) || sub(b) - sub(a) || b.score - a.score || a.asset.id.localeCompare(b.asset.id));
  const all = rank(manifest, need, Number.MAX_SAFE_INTEGER);
  let fit = all.filter((c) => fitsKind(c.asset, kind));
  // The right kind before the setting (#87): a modern dock's skiff is a skiff, even if the only one was drawn for the tropics.
  const avoid = (need as OpenNeed).avoid;
  const named = (cs: Candidate[]) => cs.some((c) => headBonus(c.asset, kind) > 0);
  if (avoid?.length && (!fit.length || !named(fit))) {
    const wider = rank(manifest, { ...need, avoid: undefined } as OpenNeed, Number.MAX_SAFE_INTEGER).filter((c) => fitsKind(c.asset, kind));
    if (wider.length && (!fit.length || named(wider))) fit = wider;
  }
  if (fit.length) return unarmed(need, lift(fit));
  // Nothing of the look's group: keep at least the body (the species, the vehicle kind), when that exists.
  if (kind.groups.length) {
    const body = all.filter((c) => hasBody(c.asset, kind));
    if (body.length && body.length < all.length) return unarmed(need, lift(body));
  }
  return undefined;
}

/**
 * The proportions a cast is drawn in: the first library's people are chibi, the modern and feedback-round casts
 * adult (kind.ts `styleOf`, read from the `chibi` and `adult` tags and the setting roles). The hero, who is on
 * screen beside everyone, sets it when its art has one; otherwise the majority of the named characters' best
 * fitting candidates. Undefined when neither leads.
 */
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

/**
 * Resolve every need in order. The kind comes first, then the setting, and only then variety:
 *
 * - Every entity slot is held to what its look says it is (kind.ts): the figure (species and sex) of the cast,
 *   enemies, passers-by, animals and mounts; the head noun of the look and the name (a crate, a revolver, a
 *   cloud, a cop, a taxi); a vehicle's kind role, and police art for a law vehicle. A candidate of another kind
 *   never wins while one of the kind exists anywhere in the pool; when none does, the best is returned flagged
 *   `kindMismatch` (and poor), so a custom sprite can be made for priority slots.
 * - Grouped slots (enemies, NPCs, items, vehicles) prefer an asset not yet used in their group, but only one of
 *   the same kind and still a good match (`sameKind`); otherwise they share the asset, and a hue turn tells
 *   enemies, vehicles and named characters apart. The hero and the named characters never take an asset another
 *   has while a fitting one is free.
 * - A named character is drawn in the proportions most of the cast has (chibi or adult) where an alternative exists.
 */
export function resolveNeeds(manifest: AssetManifest, needs: SlotNeed[]): Map<string, OfflinePick> {
  const picks = new Map<string, OfflinePick>();
  const used = new Map<string, Set<string>>();
  const reused = new Map<string, number>();
  const sights = new Set<string>();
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
      // Look through the whole pool: the cat that fits may rank below a grey-haired druid on text alone.
      deep = ofKind(manifest, need, kind) ?? [];
      if (deep.length) cands = deep.slice(0, Math.max(cands.length, 4));
    }
    if (!deep.length && mustBeUnarmed(need)) cands = unarmed(need, rank(manifest, need, Number.MAX_SAFE_INTEGER)).slice(0, cands.length);
    if (plainItem(need) && !(kind && deep.length && fitsKind(cands[0]!.asset, kind)) && !relatedItem(need, cands[0]!.asset)) cands = nearItems(manifest, need, cands);
    if (plainItem(need) && itemRank(need, cands[0]!.asset) >= 2) cands = cands.filter((c) => itemRank(need, c.asset) >= 2);
    const cast = isCastSlot(need.key) && need.kind === "character";
    // One cast, one proportion: an adult cast does not get a chibi queen while an adult woman fits as well.
    const other = style === "adult" ? "chibi" : style === "chibi" ? "adult" : undefined;
    if (cast && other && styleOf(cands[0]!.asset) === other) {
      const top = cands[0]!;
      // The trade before the proportions: a chibi blacksmith is not given up for an adult arms dealer (#273).
      const alike = (deep.length ? deep : cands).filter((c) => styleOf(c.asset) === style && c.score >= top.score * CAST_FRESH_SHARE && c.text >= Math.max(POOR_TEXT_SCORE, top.text * 0.5) && (!ofTrade(top.asset, kind) || ofTrade(c.asset, kind)));
      if (alike.length) cands = [...alike, ...cands.filter((c) => !alike.includes(c))].slice(0, Math.max(cands.length, 4));
    }
    // A named sight: the candidate that is the thing its name says comes first when one stands in the pool
    // ("Old Wreck": the shipwreck before a sunken arch that only shares "sunken").
    if (need.key.startsWith("landmark:") && need.thing?.length) cands = sightCandidates(manifest, need, cands);
    if (need.key.startsWith("landmark:")) {
      const taken = (a: Asset) => sights.has(a.id) && !a.roles.includes("sign");
      if (taken(cands[0]!.asset) && need.thing?.length) {
        const noun = need.thing[0]!;
        const free = [...cands, ...widerSights(manifest, need)].find((c) => !taken(c.asset) && sameKindOfSight(noun, need.biome, c.asset));
        if (free) cands = [free, ...cands.filter((c) => c !== free)];
      }
      sights.add(cands[0]!.asset.id);
    }
    let chosen = cands[0]!;
    let hue = 0;
    const group = cast ? "cast" : need.group;
    if (group) {
      const u = (used.get(group) ?? used.set(group, new Set()).get(group))!;
      const best = cands[0]!;
      const share = group === "cast" ? CAST_FRESH_SHARE : FRESH_SHARE;
      const fresh = cands.find((c) => !u.has(c.asset.id) && c.score >= best.score * share && (group === "cast" ? !other || styleOf(c.asset) !== other || styleOf(best.asset) === other : sameKind(need, c, best, kind)))
        ?? (group === "cast" ? (deep.length ? deep : unarmed(need, rank(manifest, need, Number.MAX_SAFE_INTEGER))).find((c) => !u.has(c.asset.id) && c.text > 0) : undefined);
      if (fresh) chosen = fresh;
      else if (u.has(chosen.asset.id) && (group === "cast" || need.kind === "enemy" || need.kind === "vehicle")) {
        // The library has one of this kind: share it, told apart by a hue turn (a vehicle's paint, below, wins).
        const k = `${group}:${chosen.asset.id}`;
        const n = (reused.get(k) ?? 0) + 1;
        reused.set(k, n);
        hue = hasSkin(chosen.asset) ? SKIN_HUES[n % SKIN_HUES.length]! : CAST_HUES[n % CAST_HUES.length]!;
      }
      if (group === "cast" && !cands.includes(chosen)) cands = [chosen, ...cands];
      u.add(chosen.asset.id);
    }
    // World slots vary among every equally suitable asset; entities keep a few runners-up for rematches.
    const alts = (need.world ? cands.filter((c) => c !== chosen) : cands.filter((c) => c !== chosen).slice(0, 3)).map((c) => c.asset.id);
    const paint = (need as OpenNeed).paint;
    if (paint !== undefined) hue = paintShift(chosen.asset, paint);
    const judged = judgePick(need, chosen, kind);
    const scale = itemScale(need, chosen.asset);
    picks.set(need.key, {
      slot: { asset: chosen.asset.id, ...(alts.length ? { alts } : {}), ...(hue ? { hue } : {}), ...(scale !== 1 ? { scale } : {}) },
      candidates: cands,
      ...judged,
    });
  }
  clearScenery(needs, picks);
  for (const need of needs) {
    if (!need.sameAs) continue;
    const src = picks.get(need.sameAs);
    if (src) picks.set(need.key, { slot: { asset: src.slot.asset, ...(src.slot.hue ? { hue: src.slot.hue } : {}) }, candidates: src.candidates, poor: src.poor, ...(src.kindMismatch ? { kindMismatch: src.kindMismatch } : {}) });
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
  const all = themed(spec, [...first, ...refineWorldNeeds(world.needs.filter((n) => !keys.has(n.key)))]);
  return { needs: all, ...(world.error ? { worldError: world.error } : {}) };
}

const HARBOUR_BIOMES = new Set(["village", "city", "beach"]);

/** The theme's object family, art set and era on a list of needs (the last step of every way to a need). */
function themed(spec: GameSpec, needs: SlotNeed[]): SlotNeed[] {
  const era = eraOf(spec);
  const culture = cultureOf(spec);
  const daily = everyday(spec);
  const peace = promisesPeace(spec);
  const harbours = (biome: string) => {
    const here = spec.regions.filter((r) => r.biome === biome);
    return HARBOUR_BIOMES.has(biome) && here.length > 0 && here.every((r) => isHarbourName(r.name));
  };
  return refineObjectFamily(needs, (b) => themeObjectFamily(spec, b)).map((n) => {
    const inside = n.kind === "backdrop" && n.biome ? indoorBackdrop(spec, n.biome, n.role) : undefined;
    if (inside) return { ...n, artBiome: inside, ...(era ? { era } : {}) };
    const art = n.world && n.biome && !(culture === "east_asian" && n.kind === "texture") ? themeArtBiome(spec, n.biome) : undefined;
    return { ...n, ...(art ? { artBiome: art } : {}), ...(era ? { era } : {}), ...(culture ? { culture } : {}), ...(daily ? { daily } : {}), ...(peace ? { peace } : {}), ...(!spec.open && n.biome && /^prop:[^:]+:(?:bush|container|furniture|small)$/.test(n.key) && harbours(n.biome) ? { harbour: true } : {}) };
  });
}

/**
 * The entity needs exactly as `allNeeds` resolves them: thrown weapons, the open world's preferences (guns as
 * guns, the setting's people, law vehicles), the theme's object family and the era. The asset job matches these,
 * not the bare `entitySlots`: round B's live games drew a revolver item as a ray gun and a 1930s landlady as a
 * scribe because the job resolved the unrefined list while every audit and test resolved this one.
 */
export function entityNeeds(spec: GameSpec): SlotNeed[] {
  return themed(spec, refineForOpenWorld(spec, refineThrown(spec, entitySlots(spec))));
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
