/**
 * Slot enumeration: every piece of art a game needs, as slot keys plus what
 * a good asset for each looks like. Entity slots come from the spec; world
 * slots (terrain, caps, platforms, backdrops, decor, landmarks, generic object
 * looks) from `listSlots(buildWorld(spec))` in @gen/worldgen.
 */
import { cultureOf, everyday, type Culture } from "./culture";
import { onStation } from "./setting";
import { slot, type AssetKind, type BossAttack, type GameSpec } from "@gen/spec";
import { figureOf, pronounSex, titleWords } from "./figure";
import { buildWorld, listSlots } from "@gen/worldgen";
import { creatureShot, headNouns, weaponShot } from "./shots";
import { onScreen } from "./onscreen";

export interface SlotNeed {
  key: string;
  kind: AssetKind;
  /** Search text: the look tags. */
  text: string;
  biome?: string;
  /** World slots: the asset must carry this role (decor category, texture part, object type, backdrop depth). */
  role?: string;
  /** Roles that make an asset suit this slot (archetype, flying, hero, attack patterns...), most important first. */
  prefer: string[];
  /** World slots resolve by biome and role, with no model call. */
  world: boolean;
  /**
   * The offline picker's order (offline.ts `resolveNeeds`: the hero and bosses claim art first) and the reuse of
   * sprites from published games (reference.ts): the on-screen score (onscreen.ts) of the hero, the bosses and the
   * three signature enemies, 0 for every other slot. It decides no image: which slots get one, and in what order,
   * is onscreen.ts's rule alone (spend.ts, visuals/act.ts).
   */
  genPriority: number;
  /** Slots whose asset should differ from others in the same group (enemies). */
  group?: string;
  /** Portraits reuse the resolved asset of this slot (the library has character atlases, not portraits). */
  sameAs?: string;
  /** World slots: the biome whose art suits the game's theme better than `biome`'s own (themeArtBiome). */
  artBiome?: string;
  /** Room pieces (`prop:<biome>:furniture:<place>`, #27): the kind of room the piece belongs to. */
  place?: string;
  /**
   * A named object (`object:<id>`, #60): the nouns of the thing its name says it is ("Heavy Bookcase": bookcase,
   * bookshelf). A prop that is that thing and that the renderers can draw in the object's place wins over the
   * mechanic's own picture; without one, the object keeps its role art.
   */
  thing?: string[];
  /**
   * The hero only: the words of the game's title and tagline. Hero art that is of the game's own subject ranks ahead
   * (#176: in "Wade a sunken library, free its trapped archivists" the young bookbinder is the Archive Librarian,
   * not a farm girl or an aviator who share an apron or a scarf with her look).
   */
  theme?: string[];
  /** The name that `thing` came from; its words count for a candidate beside the look ("Lantern Pumpkin": the pumpkin lantern before a pumpkin vine). */
  named?: string;
  /** The object is drawn stretched to its collider (push blocks): only a prop of about that shape can stand in. */
  fit?: boolean;
  /** The game's period (#89, `eraOf`): plainly present-day art is ranked down, art with the role `period` up. */
  era?: "period";
  culture?: Culture;
  daily?: boolean;
  peace?: boolean;
  harbour?: boolean;
  animal?: string;
  /**
   * Entity slots: the thing's own name, read by the kind check (kind.ts) and never searched. Named characters
   * give only the titles in their name ("Mrs.", "Dr."): "Wren Pike" is not a bird.
   */
  name?: string;
  /** Entity slots: what the game's other text says the thing is (pronouns: "he", "her"), for the kind check only. */
  about?: string;
  /**
   * Named characters: the look tags alone. `text` also carries the character's role in the story ("shopkeeper",
   * "suspect and thief"), which is searched but is not what the character looks like: the trade check reads this (#273).
   */
  look?: string;
}

/** Words of a modern, neon or science-fiction game: its streets are the modern city's, not the old town's. */
const MODERN = /\b(neon|cyber\w*|sci-?fi|science fiction|futur\w*|hologram\w*|holo|synthwave|megacity|mega-city|corporate|corporation|android|androids|modern|skyscraper\w*|high-tech|hi-tech)\b/;
/** Haunted woods (#feedback round). */
const SPOOKY = /\b(haunted|spooky|cursed|ghostly|eerie)\b/;
/** The inside of a clock or a machine (#59: a grandfather clock drawn as an outdoor castle). */
const MACHINE = /\b(clocks?|clockwork|clocktower|cogs?|cogwheels?|gears?|gearworks|machine room|engine room|boiler room|machinery|automatons?|music box)\b/;
/** A grand house or a hotel indoors (#59: a hotel lobby drawn as battlements and cannons). */
const MANOR = /\b(hotels?|motels?|inns?|manors?|manor house|mansions?|guest ?house|boarding house|town ?house|country house|chateau|villa|museums?)\b/;

/** A kitchen, a bakery or a pantry indoors (#231: a playful kitchen boss rush drawn as a dungeon with a gallows and bone chests, and a temple). */
const KITCHEN = /\b(kitchens?|bakery|bakeries|bakehouse|pantry|pantries|larder|ovens?|galley|cookhouse|scullery|canteen|patisserie|restaurants?|diners?)\b/;
/** A light tone, in the game's own description of itself. */
const PLAYFUL = /\b(playful|silly|cute|cosy|cozy|whimsical|cheerful|sweet|storybook|funny|goofy|warm|bright|wobbl\w*)\b/;

/** A desert place by its own words (round C: "Signal Tower Dunes" was green overgrown ruins in the rain, a "desert city" a red-brick old town with blossom trees). */
const ARID = /\b(deserts?|dunes?|canyons?|mesas?|oasis|oases|badlands|sandstorms?|saltpans?|sun-?baked|sands)\b/;
const ROOFS = /\b(rooftops?|roofs)\b/;
/** Biomes the model writes a desert place in when it means its ruins, its town or its edge: their art is green or brick. */
export const ARID_FROM = ["ruins", "temple", "city", "suburbs", "village", "meadow", "farm"];

const WOODS = ["forest", "autumn_woods"];
/** Biomes the model picks for a grand interior because it has stone halls; the words say what the place really is. */
const HALLS = ["castle", "dungeon", "temple", "ruins", "crypt", "library"];

/**
 * One line per rule: a region of one of `from`'s biomes draws the `to` art set when `words` are found in the
 * game's title, its tagline or the names of the regions of that biome (never the tone line: "a mild spooky edge
 * at night" is a mood, not a place). `all` widens the words to the synopsis, tone, hero look and every region
 * name, for rules about the whole game's era (a neon game's streets). `regional` rules leave open worlds alone:
 * their castle districts are towns, and they name the modern biomes themselves.
 */
interface ThemeRule { from: string[]; words: RegExp; to: string; all?: boolean; regional?: boolean }
/** The street biomes a station game's districts are written in. */
export const STATION_STREETS = ["city", "downtown", "harbor", "suburbs", "factory"];
export const THEME_RULES: ThemeRule[] = [
  // A wood the game itself calls haunted draws the dark forest set, not the sunny one.
  { from: WOODS, words: SPOOKY, to: "haunted" },
  // The inside of a clock or a machine is gears, brass and pipes, not battlements under a sky.
  { from: HALLS, words: MACHINE, to: "factory", regional: true },
  // A hotel or a manor is a panelled interior: the library set (desks, armchairs, lamps, portraits) is the
  // nearest the library has; the castle's halls bring cannons and battlements. Cellars stay cellars.
  { from: ["castle", "temple", "ruins"], words: MANOR, to: "library", regional: true },
  // The old-town `city` art (cobbles, gas lamps) is the only street a regional game can name, so a neon hub was
  // drawn as a Victorian lane (issue #27): a modern or neon game's city draws the modern downtown set.
  { from: ["city"], words: MODERN, to: "downtown", all: true, regional: true },
  // A desert game's ruins, town and outskirts are sand, adobe and palms: the title, the tagline or the region's own name says so.
  { from: ARID_FROM, words: ARID, to: "desert" },
  { from: ["village", "farm", "meadow", "suburbs"], words: ROOFS, to: "city", regional: true },
];

const CULTURE_ART: Record<Culture, { from: string[]; to: string }> = {
  egyptian: { from: ["temple", "ruins", "castle", "library", "city", "downtown", "suburbs", "village", "farm", "meadow"], to: "desert" },
  east_asian: { from: ["village", "castle", "library", "city", "downtown", "suburbs", "ruins"], to: "temple" },
  african_savanna: { from: ["autumn_woods", "village", "ruins"], to: "desert" },
};

/** Whether an open world's own title or tagline sets it in a desert (its street districts then draw the desert's road, walls and roofs first). */
export function aridWorld(spec: GameSpec): boolean {
  return ARID.test(`${spec.meta.title} ${spec.meta.tagline}`.toLowerCase());
}

/**
 * The art set a biome should draw from for this game's theme (THEME_RULES, first match wins), or undefined for the
 * biome's own. Rule-based and conservative: only words that leave no doubt about the place.
 */
export function themeArtBiome(spec: GameSpec, biome: string): string | undefined {
  // A kitchen is not a dungeon or a temple (#231). The library has no kitchen set, so the place draws from the set
  // nearest its tone: the sweet shop (cake tables, jars, ovens' worth of baking) for a light game, else the plain
  // village (barrels, crates, tables, lamps), which says nothing wrong about any kitchen.
  if (!spec.open && HALLS.includes(biome) && kitchenGame(spec, biome)) return PLAYFUL.test(`${spec.meta.tone} ${spec.meta.tagline}`.toLowerCase()) ? "candyland" : "village";
  // Aboard a station every street is a deck (#146), in open worlds and regional games alike.
  if (STATION_STREETS.includes(biome) && onStation(spec)) return "space_station";
  const culture = cultureOf(spec);
  if (culture && !everyday(spec) && CULTURE_ART[culture].from.includes(biome)) return CULTURE_ART[culture].to;
  for (const r of THEME_RULES) {
    if (!r.from.includes(biome) || (r.regional && spec.open)) continue;
    const words = (r.all
      ? [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.meta.tone, spec.player.look.tags, ...spec.regions.map((x) => x.name)]
      : [spec.meta.title, spec.meta.tagline, ...spec.regions.filter((x) => x.biome === biome).map((x) => x.name)]).join(" ").toLowerCase();
    if (r.words.test(words)) return r.to;
  }
  return undefined;
}

/** The subject words of a game: the longer words of its title and tagline, lower case. */
function themeWords(spec: GameSpec): string[] {
  return [...new Set(`${spec.meta.title} ${spec.meta.tagline}`.toLowerCase().match(/[a-z]{6,}/g) ?? [])];
}

/** Whether the game's title or tagline, or the names of this biome's regions, place it in a kitchen. */
function kitchenGame(spec: GameSpec, biome: string): boolean {
  return KITCHEN.test([spec.meta.title, spec.meta.tagline, ...spec.regions.filter((x) => x.biome === biome).map((x) => x.name)].join(" ").toLowerCase());
}

/**
 * The object family of a biome that suits the game where the biome's own does not: a hotel's cellar is a
 * dungeon by biome, but its chest and stairs are wood, not bone (#59). Undefined keeps the biome's own.
 */
export function themeObjectFamily(spec: GameSpec, biome: string): string | undefined {
  // A kitchen's chest, sign and door are wood, never bone (#231).
  if (!spec.open && HALLS.includes(biome) && kitchenGame(spec, biome)) return "wood";
  if (spec.open || !["dungeon", "crypt"].includes(biome)) return undefined;
  return MANOR.test([spec.meta.title, spec.meta.tagline, ...spec.regions.map((x) => x.name)].join(" ").toLowerCase()) ? "wood" : undefined;
}

const SHOOTERS = new Set(["shooter", "turret", "lobber", "sniper", "orbiter"]);
const PROJECTILE_WEAPONS = new Set(["ranged_shot", "ranged_charge", "thrown_bomb", "boomerang", "auto_shot", "orbit", "ranged_auto"]);

/**
 * Object types whose look never changes in play, or whose one look is all a player sees (a pylon is lit until it
 * breaks and is gone), so a prop with only an `idle` frame can draw them (#60), and whose mechanic picture is
 * another thing than the name (an obelisk for a lantern pumpkin, a stone block for a bookcase). Signs and altars
 * are left out: their role art already is a sign or an altar, and the props that share the noun are worse ones (a
 * broken altar, another setting's notice board). Types whose state is the mechanic
 * (a chest open or shut, a switch, a plate, a door, a checkpoint or torch lit or not) need `on`/`off` or
 * `open`/`closed` frames, which no plain prop has; hazards, platforms and ladders must read as what they do.
 */
const NAMEABLE = new Set(["pylon", "breakable", "push_block"]);
const ALTAR_BOXES = new Set(["mailbox", "letterbox", "postbox", "blind", "hide"]);
const PROJECTILE_PATTERNS = new Set<BossAttack["pattern"]>(["fan", "ring", "spiral", "aimed_burst", "rain", "wall", "bomb_lob"]);

/** Archetypes to the creature roles the library uses for them. */
const ARCHETYPE_ROLES: Record<string, string[]> = {
  flyer: ["flyer", "flying"], swarm: ["swarm", "flying"], brute: ["brute", "giant"], shielded: ["shielded", "guard"],
  guard: ["guard", "humanoid"], spawner: ["spawner"], splitter: ["splitter", "slime"], turret: ["turret", "construct"],
  healer: ["healer"], sniper: ["sniper"], teleporter: ["teleporter"], orbiter: ["orbiter", "flying"],
};

const WEAPON_ROLE = (kind: string, element: string): string[] =>
  kind.startsWith("melee") ? ["melee"] : kind === "orbit" || kind === "aura" || element === "arcane" ? ["magic", "ranged"] : ["ranged"];

export function entitySlots(spec: GameSpec): SlotNeed[] {
  const out: SlotNeed[] = [];
  const firstBiome = (pred: (r: GameSpec["regions"][number]) => boolean) => spec.regions.find(pred)?.biome;
  const startBiome = spec.regions.find((r) => r.id === spec.start)?.biome;
  // In a city open world the people who shoot carry guns (shots.ts).
  const firearms = spec.open?.family === "city" || spec.open?.family === "both";

  const sexOf = castSex(spec);
  out.push({ key: slot.player(), kind: "character", text: spec.player.look.tags, biome: startBiome, role: "hero", prefer: ["hero"], world: false, genPriority: onScreen(spec, slot.player()), theme: themeWords(spec), ...cast(spec.player.name, sexOf(spec.player.name, [])) });
  out.push({ key: slot.portrait("player"), kind: "character", text: spec.player.look.tags, prefer: [], world: false, genPriority: 0, sameAs: slot.player() });

  // Signature enemies: the ones that appear most across regions, then the toughest.
  const appearances = new Map<string, number>();
  for (const r of spec.regions) for (const m of r.enemies) appearances.set(m.enemy, (appearances.get(m.enemy) ?? 0) + m.weight);
  const ranked = [...spec.enemies].sort((a, b) => (appearances.get(b.id) ?? 0) + b.toughness - ((appearances.get(a.id) ?? 0) + a.toughness));
  for (const e of spec.enemies) {
    const rank = ranked.indexOf(e);
    out.push({
      key: slot.enemy(e.id), kind: "enemy", text: e.look.tags, group: "enemy", name: e.name,
      biome: firstBiome((r) => r.enemies.some((m) => m.enemy === e.id)),
      prefer: [...(ARCHETYPE_ROLES[e.archetype] ?? [e.archetype]), ...(e.flying ? ["flying"] : [])],
      world: false, genPriority: rank < 3 ? onScreen(spec, slot.enemy(e.id)) : 0,
    });
    // What flies: a gun in the hand fires bullets, a bottle in the hand flies as a flask, else the element's shot (#88).
    if (SHOOTERS.has(e.archetype)) out.push({ key: slot.projectile(e.id), kind: "projectile", ...creatureShot(e.look.tags, e.element, firearms, firstBiome((r) => r.enemies.some((m) => m.enemy === e.id))), world: false, genPriority: 0 });
  }
  for (const b of spec.bosses) {
    const patterns = [...new Set(b.phases.flatMap((p) => p.attacks.map((a) => a.pattern)))];
    out.push({
      key: slot.boss(b.id), kind: "boss", text: b.look.tags, group: "boss", biome: firstBiome((r) => r.boss === b.id), ...cast(b.name, sexOf(b.name, [])),
      prefer: [...(b.flying ? ["flying"] : []), ...((b.look.scale ?? 1) >= 1.4 ? ["giant"] : []), ...patterns],
      world: false, genPriority: onScreen(spec, slot.boss(b.id)),
    });
    if (b.phases.some((p) => p.attacks.some((a) => PROJECTILE_PATTERNS.has(a.pattern)))) {
      const el = b.phases.flatMap((p) => p.attacks).find((a) => a.element !== "none")?.element ?? "none";
      out.push({ key: slot.projectile(b.id), kind: "projectile", ...creatureShot(b.look.tags, el, firearms, firstBiome((r) => r.boss === b.id)), world: false, genPriority: 0 });
    }
  }
  for (const n of spec.npcs) {
    out.push({ key: slot.npc(n.id), kind: "character", text: `${n.look.tags} ${n.role}`, look: n.look.tags, ...(!n.shop.length && plainAnimal(n.look.tags) ? { animal: plainAnimal(n.look.tags) } : {}), group: "npc", biome: firstBiome((r) => r.id === n.region), prefer: n.shop.length ? ["merchant", "npc"] : ["npc"], world: false, genPriority: 0, ...cast(n.name, sexOf(n.name, strings(n.bible))) });
    out.push({ key: slot.portrait(n.id), kind: "character", text: n.look.tags, prefer: [], world: false, genPriority: 0, sameAs: slot.npc(n.id) });
  }
  for (const i of spec.items) out.push({ key: slot.item(i.id), kind: "item", text: `${i.name} ${i.look.tags}`, prefer: [i.kind], world: false, genPriority: 0, group: "item", name: i.name, look: i.look.tags });
  for (const w of spec.weapons) {
    if (w.kind === "none" || w.kind === "aura" || w.kind === "heal_pulse") continue;
    out.push({ key: slot.weapon(w.id), kind: "weapon", text: `${w.name} ${w.look?.tags ?? ""}`, prefer: WEAPON_ROLE(w.kind, w.element), world: false, genPriority: 0, name: w.name });
    if (PROJECTILE_WEAPONS.has(w.kind)) out.push({ key: slot.projectile(w.id), kind: "projectile", ...weaponShot(w), world: false, genPriority: 0 });
  }
  for (const o of spec.objects) {
    const biome = firstBiome((r) => r.id === o.region);
    const named = NAMEABLE.has(o.type) && o.name ? headNouns(o.name) : [];
    const box = o.type === "altar" && o.name ? headNouns(o.name).filter((w) => ALTAR_BOXES.has(w)) : [];
    const paper = o.type === "torch" && /\bpaper lanterns?\b/.test(`${o.name ?? ""} ${o.look?.tags ?? ""}`.toLowerCase());
    if (o.look) out.push({
      key: slot.object(o.id), kind: "prop", text: named.length ? `${o.name} ${o.look.tags}` : o.look.tags, biome, role: o.type, prefer: [o.type], world: true, genPriority: 0,
      ...(named.length ? { thing: named, named: o.name, ...(o.type === "push_block" ? { fit: true } : {}) } : {}),
      ...(box.length ? { thing: box, named: o.name } : {}),
      ...(paper ? { thing: ["lantern"], named: "Paper Lantern" } : {}),
    });
    // Spec objects are drawn with their type's generic look when they have none of their own.
    if (biome) out.push({ key: slot.objectType(o.type, biome), kind: "prop", text: o.type.replace(/_/g, " "), biome, role: o.type, prefer: [o.type], world: true, genPriority: 0 });
  }
  followBoss(spec, out);
  return dedupe(out);
}

const DRESSED = /\b(wear\w*|dressed|apron|robes?|coat|jacket|tunic|hat|cap|helmet|armou?r|vest|waistcoat|dress|gown|boots?|gloves?|glasses|spectacles|monocle|satchel|sword|staff|walking stick|cane|pole|cloak|shawl|veil|hood\w*|backpack|blanket|trader|holding|winged|brass|metal|clockwork|robot|mechanical|upright|anthropomorphic)\b/;

function plainAnimal(look: string): string | undefined {
  const species = figureOf(look).species;
  return species && species !== "human" && !DRESSED.test(look.toLowerCase()) ? species : undefined;
}

/** Every string in a value, depth first. */
function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) for (const x of v) strings(x, out);
  else if (v && typeof v === "object") for (const x of Object.values(v)) strings(x, out);
  return out;
}

/**
 * The sex a named character's own text gives it (issue #57: "Pim wants the full set for her garage wall", Pell
 * "after you free him"), read once per spec: its bible, then sentences that name it and no other character.
 */
function castSex(spec: GameSpec): (name: string, own: string[]) => "f" | "m" | undefined {
  const text = strings({ quests: spec.quests, dialogues: spec.dialogues, npcs: spec.npcs.map((n) => n.dialogue), items: spec.items, text: spec.text, brief: spec.brief });
  const names = [spec.player.name, ...spec.npcs.map((n) => n.name), ...spec.bosses.map((b) => b.name)].filter((x): x is string => !!x);
  return (name, own) => (name ? pronounSex(name, own, text, names) : undefined);
}

/** The kind-check words of a named character: the titles of its name and the sex its text gives it. */
function cast(name: string | undefined, sex: "f" | "m" | undefined): Pick<SlotNeed, "name" | "about"> {
  const titles = name ? titleWords(name) : "";
  return { ...(titles ? { name: titles } : {}), ...(sex ? { about: sex === "f" ? "she" : "he" } : {}) };
}

/**
 * One character, one look (issue #62): a named character who is also a boss (the same id, or the same name) is
 * drawn with the boss's asset, the more prominent slot and the one that may be generated. The NPC slot follows
 * it like a portrait follows its character; finish() draws it at person scale (`personScale`).
 */
function followBoss(spec: GameSpec, out: SlotNeed[]): void {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, " ").trim();
  for (const n of spec.npcs) {
    const b = spec.bosses.find((x) => x.id === n.id || norm(x.name) === norm(n.name));
    const need = b && out.find((x) => x.key === slot.npc(n.id));
    if (need) need.sameAs = slot.boss(b.id);
  }
}

/** The slot scale that draws a boss's asset (`tiles` tall) at a named character's height. */
export const personScale = (tiles: number): number => (tiles > PERSON_TILES ? Math.round((PERSON_TILES / tiles) * 100) / 100 : 1);
const PERSON_TILES = 1.5;

/** World slots from the generated world, with the query each resolves by. */
/** Search words for a room piece by its place (the interior's point-of-interest kind). */
export const PLACE_TEXT: Record<string, string> = {
  shop: "shop counter market stall",
  clinic: "hospital bed clinic cot",
  station: "station lockers office desk",
  home: "home sofa television fridge kitchen bed chair",
  hangout: "cafe tavern bar table stool cushions",
  workshop: "workshop workbench tools anvil forge",
};

export function landmarkNeeds(spec: GameSpec): SlotNeed[] {
  return spec.regions.flatMap((r) => r.landmarks.map((l): SlotNeed => {
    const thing = headNouns(l.name);
    return { key: slot.landmark(l.id), kind: "prop", text: `${l.name} ${l.tags}`, biome: r.biome, prefer: ["structure", "building"], world: true, genPriority: 0, ...(thing.length ? { thing, named: l.name } : {}) };
  }));
}

export function worldSlotNeeds(spec: GameSpec): { needs: SlotNeed[]; error?: string } {
  let keys: string[];
  try {
    keys = listSlots(buildWorld(spec, spec.meta.seed));
  } catch (err) {
    return { needs: [], error: String((err as Error).message).slice(0, 200) };
  }
  const landmarks = new Map(landmarkNeeds(spec).map((n) => [n.key, n]));
  const needs: SlotNeed[] = [];
  for (const key of keys) {
    const [head, a = "", b = ""] = key.split(":");
    const w = (n: Omit<SlotNeed, "key" | "world" | "genPriority" | "prefer"> & { prefer?: string[] }) =>
      needs.push({ key, world: true, genPriority: 0, prefer: n.prefer ?? (n.role ? [n.role] : []), ...n });
    switch (head) {
      case "terrain":
        w({ kind: "texture", text: `${a} ${b}`, biome: a, role: b });
        break;
      case "cap":
        w({ kind: "cap", text: `${a} cap`, biome: a, role: "cap" });
        break;
      case "backdrop":
        w({ kind: "backdrop", text: `${a} ${b} backdrop`, biome: a, role: b });
        break;
      case "prop": {
        // A room piece names its place (#27): a clinic's bed, a shop's counter. offline.ts keeps it to that kind of room.
        const place = key.split(":")[3];
        if (place) w({ kind: "prop", text: `${PLACE_TEXT[place] ?? place} ${a} ${b}`, biome: a, role: b, place });
        else w({ kind: "prop", text: `${a} ${b}`, biome: a, role: b });
        break;
      }
      case "objtype":
        w({ kind: "prop", text: a.replace(/_/g, " "), biome: b, role: a });
        break;
      case "landmark": {
        const hit = landmarks.get(key);
        // A named sight is drawn by the thing its name says when the library has one ("Long Table", "Front Desk"),
        // else the place's own structures (#59: a hotel's front desk, safe and fireplace were all battlement walls).
        if (hit) needs.push(hit);
        else w({ kind: "prop", text: a.replace(/_/g, " "), prefer: ["structure", "building"] });
        break;
      }
      default:
        w({ kind: "prop", text: key.replace(/[:_]/g, " ") });
    }
  }
  return { needs };
}

function dedupe(xs: SlotNeed[]): SlotNeed[] {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)));
}
