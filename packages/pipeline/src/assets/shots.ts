import type { GameSpec } from "@gen/spec";

type Weapon = GameSpec["weapons"][number];

export const GUN_WORDS = /\b(pistols?|guns?|rifles?|snipers?|shotguns?|carbines?|revolvers?|muskets?|flintlocks?|blunderbuss|smg|submachine|handguns?|derringers?|sawn-off|six-shooter|tommy gun)\b/;
const NOT_BULLET = /\b(water|bubble|ray|laser|plasma|blaster|toy|foam|paint|glue|flame\w*|stun|taser|nerf|confetti|snow|seed|pea|potato|candy|ink|harpoon|net|grapple|grappling)\b/;
const FIRING = new Set(["ranged_shot", "ranged_auto", "ranged_charge", "auto_shot", "ranged_spray"]);
const SELF_FLYING = new Set(["thrown_bomb", "boomerang", "orbit"]);
const THROWN_WORDS = /\b(throw\w*|thrown|toss\w*|hurl\w*|lob\w*|flung|fling\w*)\b/;
const LAUNCHER = /\b(slings?|slingshots?|bows?|longbows?|crossbows?|launchers?|cannons?|staffs?|staves|wands?|catapults?|blowpipes?|blowguns?)\b/;

const ELEMENT_SHOT: Record<string, string> = {
  none: "rock", fire: "fire fireball", ice: "ice shard", poison: "poison glob", electric: "lightning orb electric", arcane: "arcane orb",
};

const PLACE_SHOT: Record<string, string> = {
  lab: "laser bolt", space_station: "laser bolt", alien: "plasma shot", underwater: "water bubble", beach: "water bubble",
  candyland: "candy shot", snow: "snowball", jungle: "seed bullet", swamp: "seed bullet", volcano: "lava ball",
};

const SHOT_NOUNS: [RegExp, string][] = [
  [/\bink\w*/, "ink blob"], [/\b(slime|goo|ooze)\b/, "poison glob"], [/\b(acid|venom\w*|poison\w*|toxic)\b/, "poison glob"],
  [/\b(spores?|mushroom\w*)\b/, "spore cloud"], [/\b(seeds?|pods?)\b/, "seed bullet"], [/\b(bubbles?)\b/, "water bubble"],
  [/\b(lava|magma)\b/, "lava ball"], [/\b(fire|flames?|embers?|burning)\b/, "fire fireball"], [/\b(hail|icicles?|ice|frost\w*)\b/, "ice shard"],
  [/\b(snow\w*)\b/, "snowball"], [/\b(lightning|sparks?|electric\w*|static)\b/, "lightning orb"], [/\b(laser\w*)\b/, "laser bolt"],
  [/\b(plasma)\b/, "plasma shot"], [/\b(bones?|skull\w*|skeleton\w*)\b/, "bone"], [/\b(candy|sweets?)\b/, "candy shot"],
  [/\b(coconuts?)\b/, "coconut"], [/\b(crossbows?)\b/, "crossbow bolt"], [/\b(bows?|arrows?|archer\w*)\b/, "wooden arrow"],
  [/\b(rockets?|missiles?|bazooka)\b/, "rocket missile"], [/\b(bombs?|dynamite|grenades?|cannon\w*)\b/, "black bomb"],
  [/\b(bottles?|flasks?|molotov)\b/, "flask bottle"],
];

const HELD_SHOT: [RegExp, string][] = [
  [/\bcrossbows?\b/, "crossbow bolt"], [/\b(bows?|longbows?)\b/, "arrow"], [/\b(slings?|slingshots?)\b/, "pebble stone"],
  [/\b(harpoons?)\b/, "harpoon spear arrow bolt"], [/\b(blowpipes?|blowguns?|darts?)\b/, "dart"], [/\b(cannons?)\b/, "black bomb"],
  [/\b(launchers?|bazookas?)\b/, "rocket missile"],
];

export interface Shot {
  text: string;
  prefer: string[];
}

function bullet(words: string, element: string): Shot {
  return /\bshotguns?|sawn-off|blunderbuss\b/.test(words)
    ? { text: "pellet spread shotgun bullet", prefer: ["shotgun", "gun", element] }
    : { text: "bullet tracer shot", prefer: ["gun", "bullet", element] };
}

export const firesBullets = (words: string): boolean => GUN_WORDS.test(words) && !NOT_BULLET.test(words);

export function isThrown(w: Weapon): boolean {
  if (w.kind === "thrown_bomb" || w.kind === "boomerang") return true;
  const words = `${w.name} ${w.look?.tags ?? ""}`.toLowerCase();
  return FIRING.has(w.kind) && THROWN_WORDS.test(words) && !firesBullets(words) && !LAUNCHER.test(words);
}

const STOP = new Set(["a", "an", "the", "of", "with", "and", "in", "on", "small", "large", "big", "tiny", "huge", "long", "short", "round", "old", "new",
  "wooden", "wood", "golden", "gold", "silver", "brass", "iron", "steel", "metal", "bronze", "copper", "black", "white", "red", "blue", "green",
  "yellow", "orange", "purple", "pink", "grey", "gray", "brown", "dark", "pale", "bright", "glowing", "shiny", "worn", "sharp", "curved", "handle", "handles", "grip"]);
const clean = (t: string) => t.toLowerCase().split(/[^a-z-]+/).filter((w) => w && !STOP.has(w)).join(" ");

const SHAPES: [RegExp, string][] = [[/\b(spears?|javelins?|harpoons?)\b/, "spear arrow bolt"], [/\b(knives|knife|daggers?)\b/, "knife shuriken"]];

const elementRole = (e: string) => (e === "none" ? [] : [e]);

export function weaponShot(w: Weapon): Shot {
  const words = `${w.name} ${w.look?.tags ?? ""}`.toLowerCase();
  const el = w.element === "none" ? "" : ELEMENT_SHOT[w.element] ?? "";
  if (FIRING.has(w.kind) && firesBullets(words)) return bullet(words, w.element);
  const shape = SHAPES.find(([re]) => re.test(words))?.[1] ?? "";
  if (SELF_FLYING.has(w.kind) || isThrown(w)) return { text: `${clean(words)} ${shape} ${el} thrown`, prefer: elementRole(w.element) };
  const held = HELD_SHOT.find(([re]) => re.test(words))?.[1];
  return { text: `${clean(words)} ${held ?? ""} ${el || (held ? "" : ELEMENT_SHOT.none)} projectile shot`, prefer: elementRole(w.element) };
}

export function creatureShot(look: string, element: string, firearms = false, biome?: string): Shot {
  const t = look.toLowerCase().replace(/\blaser[- ]sights?\b/g, "sight");
  if (firesBullets(t)) return bullet(t, element);
  const carried = SHOT_NOUNS.filter(([re]) => re.test(t)).map(([, w]) => w).slice(0, 2).join(" ");
  if (!carried && element === "none" && firearms) return bullet(t, element);
  const place = element === "none" || (element === "fire" && biome === "volcano") ? PLACE_SHOT[biome ?? ""] : undefined;
  const el = place ?? ELEMENT_SHOT[element] ?? "";
  return { text: `${carried || el} ${carried && element !== "none" ? el : ""} projectile shot`, prefer: carried || place ? [] : elementRole(element) };
}

const SYNONYMS: Record<string, string[]> = {
  cog: ["gear"], gear: ["cog"], bookcase: ["bookshelf"], bookshelf: ["bookcase"], knife: ["dagger"], bottle: ["flask"],
  flask: ["bottle"], grenade: ["bomb", "canister"], stone: ["pebble", "rock"], pebble: ["stone"], rock: ["stone"], lantern: ["lamp"], lamp: ["lantern"],
  pumpkin: ["jack-o-lantern"], crate: ["box"], barrel: ["keg", "cask"], keg: ["barrel"], statue: ["statuette"], shrine: ["altar"], altar: ["shrine"],
};
const ACTIONS = new Set(["toss", "throw", "shot", "shots", "strike", "blast", "volley", "barrage", "rain", "storm", "whirl", "spin", "burst", "fling", "lob", "west", "east", "north", "south", "a", "b", "c", "i", "ii", "iii"]);

export const singular = (w: string) => (w.length > 3 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

export function headNouns(name: string): string[] {
  const words = name.toLowerCase().split(/\s+of\s+/)[0]!.replace(/'s\b/g, "").split(/[^a-z-]+/).filter(Boolean);
  while (words.length > 1 && (ACTIONS.has(words[words.length - 1]!) || /^\d+$/.test(words[words.length - 1]!))) words.pop();
  const head = words.length ? singular(words[words.length - 1]!) : "";
  return head ? [head, ...(SYNONYMS[head] ?? [])] : [];
}

export function namesThing(a: { name: string; tags: string[] }, nouns: string[]): boolean {
  if (!nouns.length) return false;
  const own = new Set([...a.name.toLowerCase().split(/[^a-z-]+/), ...a.tags.map((t) => t.toLowerCase())].map(singular));
  return nouns.some((n) => own.has(n));
}
