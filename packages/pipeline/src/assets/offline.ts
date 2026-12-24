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
  text: number;
  score: number;
}

export const POOR_TEXT_SCORE = 2;

export function rank(manifest: AssetManifest, need: SlotNeed | OpenNeed, k = 8): Candidate[] {
  manifest = ofSetting(manifest, need);
  if ("steps" in need && need.steps) return rankPool(strictPool(manifest, need), need, k);
  let pool = manifest.assets.filter((a) => (a.kind === need.kind || (!!need.animal && isAnimal(a, need.animal))) && (need.kind !== "vehicle" || !a.roles.includes("wreck")));
  pool = itemPool(manifest, need, pool);
  if (need.thing?.length) {
    const sight = need.key.startsWith("landmark:");
    const named = pool.filter((a) => standsInFor(a, need) && standing(a, need) !== "foreign");
    const own = named.filter((a) => !sight || (need.artBiome ? a.biomes.includes(need.artBiome) : !!need.biome && a.biomes.includes(need.biome)));
    const wide = sight && !own.length && (!need.artBiome || need.artBiome === "city") && !need.culture && (PLAIN_SETS.has(need.biome ?? "") || TOWN_SETS.has(need.biome ?? ""));
    const found = wide ? named.filter((a) => isThing(a, need)) : own;
    const whole = found.filter((a) => !isStrayWreck(a, need.text));
    const things = whole.length ? whole : found;
    if (things.length) {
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
    if ((need.daily && need.key.startsWith("prop:")) || (inTheWild(need) && /^(prop|terrain):/.test(need.key))) {
      const own = pool.filter((a) => standing(a, need) === "own");
      if (own.length >= (need.key.startsWith("terrain:") ? 1 : 2)) pool = own;
    }
    if (need.harbour) pool = [...pool, ...manifest.assets.filter((a) => a.kind === "prop" && a.roles.includes(need.role!) && !a.biomes.includes(need.biome!) && a.biomes.includes("harbor") && HARBOUR_SCENERY.test(a.name.toLowerCase()))];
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
const CULTURE_BONUS = 3;
const COSTUME = /\b(ninja|samurai|mage|wizard|witch|pirate|knight|astronaut)\b/;
const KIND_TIE = 0.5;

function rankPool(pool: Asset[], need: SlotNeed, k: number): Candidate[] {
  if (!pool.length) return [];
  pool = withoutForeign(pool, need);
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
    const home = (need as OpenNeed).steps ? need.biome : need.artBiome ?? need.biome;
    if (home && asset.biomes.includes(home)) bonus += 1;
    if (need.era === "period") bonus += presentDay(asset) ? -ERA_PENALTY : asset.roles.includes("period") ? 2 : 0;
    if (standing(asset, need) === "own") bonus += CULTURE_BONUS;
    if (need.animal && asset.kind === "creature") bonus += 6;
    if (need.theme?.length) {
      const own = [...asset.name.toLowerCase().split(/[^a-z]+/), ...asset.tags].filter((t) => t.length >= 6);
      const hits = need.theme.filter((w) => own.some((t) => t.slice(0, 6) === w.slice(0, 6))).length;
      bonus += Math.min(2, hits) * 2;
    }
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
  kindMismatch?: string;
}

const CAST_HUES = [0, 120, -120, 60, -60, 180];
const SKIN_HUES = [0, SKIN_TURN, -SKIN_TURN];

const FRESH_SHARE = 0.75;
const CAST_FRESH_SHARE = 0.5;

function sameKind(need: SlotNeed, c: Candidate, best: Candidate, kind: Kind | undefined): boolean {
  if (kind && fitsKind(best.asset, kind) && !fitsKind(c.asset, kind)) return false;
  if (itemRank(need, c.asset) < itemRank(need, best.asset)) return false;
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
    ?? unnamedItem(need, chosen.asset, !!kind && fitsKind(chosen.asset, kind))
    ?? (!need.world && standing(chosen.asset, need) === "foreign" ? `art of another culture (${chosen.asset.name})` : undefined)
    ?? tradeMissing(need, chosen.asset, kind);
  const fig = kind?.figure;
  const themed = need.world && !!need.artBiome && chosen.asset.biomes.includes(need.artBiome);
  const poor = !!kindWrong || (chosen.text < POOR_TEXT_SCORE && !themed && !ofTrade(chosen.asset, kind)) || (!!need.prefer[0] && !chosen.asset.roles.includes(need.prefer[0]) && need.kind !== "item"
    && !(need.key.startsWith("landmark:") && !!need.thing?.length && chosen.asset.roles.includes(need.thing[0]!) && lastNoun(chosen.asset) === need.thing[0])
    && !(need.key.startsWith("npc:") && (chosen.asset.roles.includes("hero") || (!!need.animal && chosen.asset.kind === "creature")))
    && !(need.key.startsWith("boss:") && !!fig && fitsFigure(chosen.asset, fig))
    && !(need.key.startsWith("enemy:") && !!kind && fitsKind(chosen.asset, kind))
    && !(need.key.startsWith("vehicle:") && !!kind?.named && fitsKind(chosen.asset, kind)));
  return { poor, ...(kindWrong ? { kindMismatch: kindWrong } : {}) };
}

function ofKind(manifest: AssetManifest, need: SlotNeed, kind: Kind): Candidate[] | undefined {
  const suits = (a: Asset) => (archetypes && askedFor(a, need) ? 2 : +ofTrade(a, kind));
  const archetypes = need.kind === "enemy" || need.kind === "boss" || need.kind === "character" || need.kind === "creature";
  const setting = need.prefer.find((p, i) => i > 0 && (SETTINGS as readonly string[]).includes(p));
  const era = (a: Asset) => (archetypes && setting && a.roles.includes(setting) ? 0.75 : 0);
  const sub = (c: Candidate) => (need.kind === "weapon" && need.prefer[0] && c.asset.roles.includes(need.prefer[0]) ? 1 : 0);
  const lift = (cs: Candidate[]) => cs.map((c) => ({ ...c, score: +(c.text + (c.score - c.text) / (archetypes ? 2 : 1) + era(c.asset) + nameBonus(c.asset, need, kind)).toFixed(4) }))
    .sort((a, b) => itemRank(need, b.asset) - itemRank(need, a.asset) || suits(b.asset) - suits(a.asset) || sub(b) - sub(a) || b.score - a.score || a.asset.id.localeCompare(b.asset.id));
  const all = rank(manifest, need, Number.MAX_SAFE_INTEGER);
  let fit = all.filter((c) => fitsKind(c.asset, kind));
  const avoid = (need as OpenNeed).avoid;
  const named = (cs: Candidate[]) => cs.some((c) => headBonus(c.asset, kind) > 0);
  if (avoid?.length && (!fit.length || !named(fit))) {
    const wider = rank(manifest, { ...need, avoid: undefined } as OpenNeed, Number.MAX_SAFE_INTEGER).filter((c) => fitsKind(c.asset, kind));
    if (wider.length && (!fit.length || named(wider))) fit = wider;
  }
  if (fit.length) return unarmed(need, lift(fit));
  if (kind.groups.length) {
    const body = all.filter((c) => hasBody(c.asset, kind));
    if (body.length && body.length < all.length) return unarmed(need, lift(body));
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
      deep = ofKind(manifest, need, kind) ?? [];
      if (deep.length) cands = deep.slice(0, Math.max(cands.length, 4));
    }
    if (!deep.length && mustBeUnarmed(need)) cands = unarmed(need, rank(manifest, need, Number.MAX_SAFE_INTEGER)).slice(0, cands.length);
    if (plainItem(need) && !(kind && deep.length && fitsKind(cands[0]!.asset, kind)) && !relatedItem(need, cands[0]!.asset)) cands = nearItems(manifest, need, cands);
    if (plainItem(need) && itemRank(need, cands[0]!.asset) >= 2) cands = cands.filter((c) => itemRank(need, c.asset) >= 2);
    const cast = isCastSlot(need.key) && need.kind === "character";
    const other = style === "adult" ? "chibi" : style === "chibi" ? "adult" : undefined;
    if (cast && other && styleOf(cands[0]!.asset) === other) {
      const top = cands[0]!;
      const alike = (deep.length ? deep : cands).filter((c) => styleOf(c.asset) === style && c.score >= top.score * CAST_FRESH_SHARE && c.text >= Math.max(POOR_TEXT_SCORE, top.text * 0.5) && (!ofTrade(top.asset, kind) || ofTrade(c.asset, kind)));
      if (alike.length) cands = [...alike, ...cands.filter((c) => !alike.includes(c))].slice(0, Math.max(cands.length, 4));
    }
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
        const k = `${group}:${chosen.asset.id}`;
        const n = (reused.get(k) ?? 0) + 1;
        reused.set(k, n);
        hue = hasSkin(chosen.asset) ? SKIN_HUES[n % SKIN_HUES.length]! : CAST_HUES[n % CAST_HUES.length]!;
      }
      if (group === "cast" && !cands.includes(chosen)) cands = [chosen, ...cands];
      u.add(chosen.asset.id);
    }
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

const HARBOUR_BIOMES = new Set(["village", "city", "beach"]);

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
