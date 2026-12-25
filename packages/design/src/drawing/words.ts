import { atLuma, blend, lumaOf } from "./tint";
import type { Rand } from "./rand";

const COLOR_WORDS: readonly (readonly [RegExp, string])[] = [
  [/crimson|scarlet|blood.?red/, "#8e1f24"], [/\bred\b|ruby/, "#a8322d"], [/maroon|burgundy|wine/, "#5e2430"], [/orange|hi.?vis|amber/, "#c96a24"], [/rust/, "#8a4a2c"],
  [/yellow|mustard/, "#c39a35"], [/gold|golden|brass|bronze/, "#a8803e"], [/olive|khaki|army/, "#5f6240"], [/mint/, "#8fb8a0"], [/green|emerald|moss/, "#48663f"], [/teal|turquoise/, "#33696b"],
  [/navy|midnight/, "#232f48"], [/\bblue\b|cobalt|azure/, "#36567e"], [/\bcyan\b/, "#4a9fb0"], [/purple|violet|plum/, "#573a68"], [/pink|magenta/, "#a85a78"],
  [/\bwhite\b|ivory|pale|snow/, "#cfcabd"], [/silver|chrome|steel/, "#8d949a"], [/\bgr[ea]y\b|ash|concrete/, "#6b6c6b"], [/\bblack\b|charcoal|obsidian|onyx/, "#232326"],
  [/\bbrown\b|leather|tan\b|wood/, "#6a4a32"], [/beige|sand|cream|canvas/, "#a3916f"], [/mirrored|glass/, "#7f98a6"],
];

export function colorIn(text: string): string | null {
  let best: string | null = null, at = Infinity;
  for (const [re, hex] of COLOR_WORDS) {
    const m = re.exec(text);
    if (m && m.index < at) (at = m.index), (best = hex);
  }
  return best;
}

export function colorOf(text: string, thing: RegExp): string | null {
  const m = thing.exec(text);
  if (!m) return null;
  const before = text.slice(Math.max(0, m.index - 26), m.index + m[0].length).split(/\b(?:and|with|in|holding|,)\b|,/).pop()!;
  let best: string | null = null, at = -1;
  for (const [re, hex] of COLOR_WORDS) {
    const g = new RegExp(re.source, "g");
    for (const q of before.matchAll(g)) if (q.index > at) (at = q.index), (best = hex);
  }
  return best;
}

export type Outfit = "coat" | "jacket" | "hoodie" | "suit" | "uniform" | "armor" | "robe" | "vest" | "overalls" | "dress" | "labcoat" | "cloak" | "rags" | "suitup" | "tactical" | "shirt" | "bare";
export type Hat = "none" | "fedora" | "cap" | "beanie" | "helmet" | "hood" | "crown" | "gasmask" | "bandana" | "wide" | "visor" | "knight" | "horns" | "peaked" | "goggles" | "hardhat" | "space" | "skull" | "pumpkin" | "straw";
export type Hair = "short" | "long" | "bun" | "tail" | "bald" | "swept" | "curly" | "bob";

export interface FigureTraits {
  build: number;
  height: number;
  old: boolean;
  outfit: Outfit;
  hat: Hat;
  hair: Hair;
  beard: number;
  mask: boolean;
  glasses: boolean;
  scarf: boolean;
  pack: boolean;
  bag: boolean;
  bone: boolean;
  dead: boolean;
  robot: boolean;
  ghost: boolean;
  skin: string;
  cloth: string;
  cloth2: string;
  hairCol: string;
  metal: string;
  hold: string;
  glow: string | null;
}

const OUTFITS: readonly (readonly [RegExp, Outfit])[] = [
  [/space ?suit|hazmat|diving suit/, "suitup"], [/lab ?coat/, "labcoat"], [/robe/, "robe"], [/cloak|\bcape\b/, "cloak"], [/tactical|kevlar|riot gear|body armou?r/, "tactical"], [/riot/, "tactical"], [/armou?r|chain ?mail|\bplate\b/, "armor"],
  [/trench|overcoat|peacoat|\bcoat\b|slicker|duster/, "coat"], [/uniform/, "uniform"], [/\bsuit\b|suited|tuxedo/, "suit"], [/gown|dress|skirt/, "dress"], [/hoodie|hooded sweat/, "hoodie"], [/overalls/, "overalls"], [/waistcoat|\bvest\b/, "vest"], [/jacket|bomber/, "jacket"], [/\brags\b|tattered|ragged/, "rags"], [/shirtless|bare.?chest/, "bare"], [/shirt|tracksuit|sweater|jumper|apron|\btee\b/, "shirt"],
  [/astronaut|diver\b/, "suitup"], [/scientist|doctor|surgeon|nurse|medic/, "labcoat"], [/monk|priest|wizard|mage\b|cultist|druid|lich|sorcer|warlock|shaman|\bnun\b/, "robe"], [/ranger|wraith|reaper|ghost|phantom|shadow|spectr/, "cloak"], [/swat|soldier|mercenar|commando|trooper|marine\b|armou?red (?:guard|officer)/, "tactical"], [/knight|sentinel|warden|gladiator|samurai/, "armor"],
  [/detective|inspector|captain|noir/, "coat"], [/police|officer|security|pilot|conductor|\bguard\b/, "uniform"], [/executive|butler|lawyer|banker|politician|mobster|gangster|\bboss\b|waiter/, "suit"], [/queen|singer|dancer/, "dress"], [/\bteen|courier|hacker/, "hoodie"], [/mechanic|farmer|dockhand|engineer|miner|worker/, "overalls"], [/bartender|dealer/, "vest"], [/racer|biker|driver/, "jacket"], [/zombie|beggar|undead|prisoner|raider|scaveng|ghoul/, "rags"], [/brawler|boxer|savage/, "bare"], [/survivor/, "jacket"],
];

const HATS: readonly (readonly [RegExp, Hat])[] = [
  [/astronaut|space ?suit|diving helmet/, "space"], [/pumpkin/, "pumpkin"], [/gas ?mask|respirator|hazmat/, "gasmask"], [/fedora|trilby/, "fedora"], [/hard ?hat/, "hardhat"], [/beanie|knit (?:cap|hat)|woolly hat/, "beanie"], [/crown/, "crown"], [/horned|horns/, "horns"], [/peaked|captain'?s hat/, "peaked"], [/straw hat/, "straw"], [/cowboy|wide.?brim|pointed hat/, "wide"], [/bandana/, "bandana"], [/goggles/, "goggles"], [/\bhelm\b|visored/, "knight"], [/riot|helmet/, "helmet"], [/\bcap\b/, "cap"], [/hooded|\bhood\b/, "hood"], [/visor/, "visor"],
  [/detective|private eye|noir|mobster|gangster/, "fedora"], [/foreman|construction/, "hardhat"], [/\bking\b|queen|emperor|prince/, "crown"], [/demon|viking|minotaur|devil/, "horns"], [/knight|sentinel|suit of armou?r|plumed/, "knight"], [/swat|soldier|trooper|marine\b|biker/, "helmet"], [/police|officer|captain|conductor|admiral|general\b/, "peaked"], [/courier|trucker/, "cap"], [/dockhand|burglar|thief/, "beanie"], [/cloak|monk|cultist|assassin|reaper|wraith|ranger/, "hood"], [/scarecrow|farmer/, "straw"], [/sheriff|outlaw|gunslinger|witch|wizard/, "wide"], [/pirate/, "bandana"], [/welder|engineer|pilot/, "goggles"], [/cyber|android/, "visor"], [/skull|skeleton|lich/, "skull"],
];

const HOLDS: readonly (readonly [RegExp, string])[] = [
  [/sniper|marksman|scoped/, "scoped rifle"], [/shotgun/, "shotgun"], [/rifle|carbine|assault/, "rifle"], [/smg|machine pistol|submachine|uzi/, "machine pistol"], [/pistol|revolver|handgun|\bgun\b|gunner|gunman|shooter/, "pistol"],
  [/flamethrower|torch gun/, "flamethrower"], [/crossbow/, "crossbow"], [/\bbow\b|archer/, "bow"], [/baton|truncheon/, "baton"], [/crowbar|cargo hook|\bhook\b/, "crowbar"], [/\bbat\b/, "bat"], [/wrench/, "wrench"], [/hammer|mallet/, "hammer"],
  [/great ?sword|claymore/, "greatsword"], [/katana|samurai/, "katana"], [/sword|knight|blade/, "sword"], [/machete|cleaver|butcher/, "machete"], [/\baxe\b|lumberjack|executioner/, "axe"], [/spear|halberd|pike|trident/, "spear"], [/scythe|reaper/, "scythe"],
  [/staff|wizard|mage|druid|monk|shaman|cane/, "staff"], [/knife|dagger|shiv|assassin/, "knife"], [/lantern/, "lantern"], [/\btorch\b/, "torch"], [/flashlight/, "flashlight"], [/pickaxe|miner|\bpick\b/, "pickaxe"], [/shovel|gravedigger/, "shovel"], [/chainsaw/, "chainsaw"], [/briefcase|suitcase/, "briefcase"], [/camera/, "camera"], [/clipboard|book|ledger/, "book"], [/chain|whip/, "chain"], [/pipe/, "pipe"],
];

const first = <T>(text: string, table: readonly (readonly [RegExp, T])[]): T | null => {
  let best: T | null = null;
  for (const [re, v] of table) if (re.test(text)) return v;
  return best;
};

export const holdWord = (text: string): string => first(text, HOLDS) ?? "";

const SKINS = ["#e0b695", "#c98f69", "#a96f4a", "#7d4e34", "#5a3828", "#d3a077"] as const;
const HAIRS = ["#1e1a18", "#33241c", "#5a3a24", "#7d5a35", "#8a8580", "#6e2f1e"] as const;
const CLOTHS = ["#4a4a44", "#5b4a3a", "#3e4a55", "#5a3f3a", "#454f3f", "#6a5d48", "#50455a", "#3a3f48"] as const;

export function figureTraits(text: string, r: Rand, gun = true): FigureTraits {
  const t = text.toLowerCase();
  const bone = /skeleton|\blich\b|bone|skull/.test(t);
  const robot = /robot|android|cyborg|droid|automaton|mech\b/.test(t);
  const ghost = /ghost|spirit|phantom|wraith|spectr|translucent/.test(t);
  const dead = /zombie|undead|ghoul|corpse|infected|mutant/.test(t);
  const old = /\bold\b|elder|aged|veteran|grandm|grandf|retired/.test(t);
  const heavy = /burly|brute|heavy|bruiser|hulking|huge|giant|towering|stout|massive|big\b|ogre|troll|fat\b|large|riot/.test(t);
  const slim = /slim|skinny|lean|wiry|thin|slender|gaunt|agile|young|tall/.test(t);
  const small = /child|\bkid\b|\bboy\b|\bgirl\b|small|short|dwarf|imp\b|goblin|gnome/.test(t);
  let outfit = first(t, OUTFITS) ?? r.pick<Outfit>(["jacket", "coat", "hoodie", "vest", "shirt", "jacket"]);
  if (bone && outfit === "suit") outfit = "rags";
  if (bone && outfit === "tactical") outfit = "armor";
  if (robot) outfit = "armor";
  let hat = first(t, HATS) ?? (["suit", "dress", "labcoat", "robe", "bare", "vest"].includes(outfit) || !r.chance(0.3) ? "none" : r.pick<Hat>(["cap", "beanie", "bandana", "goggles", "hood"]));
  if (hat === "none" && bone) hat = "skull";
  if (ghost && hat === "none") hat = "hood";
  if (robot && hat === "none") hat = "visor";
  const woman = /\bwoman\b|\bgirl\b|\bqueen\b|\blady\b|\bher\b|actress|waitress|witch|nun\b/.test(t);
  const hair: Hair = /bald|shaved/.test(t) ? "bald" : /ponytail/.test(t) ? "tail" : /long hair/.test(t) ? "long" : /curly|afro/.test(t) ? "curly" : /bun\b/.test(t) ? "bun" : woman ? r.pick<Hair>(["long", "bun", "tail", "bob"]) : r.pick<Hair>(["short", "swept", "short", "bald", "curly", "bob"]);
  const clothWord = colorOf(t, /coat|jacket|suit|uniform|armou?r|robe|cloak|cape|hoodie|gown|dress|shirt|vest|overalls|slicker|tracksuit|rags|plate/);
  const cloth = clothWord ?? colorIn(t.replace(/(?:red|blue|green|white|black|grey|gray|brown|golden) (?:hair|beard|eyes?)/g, "")) ?? (outfit === "labcoat" ? "#cfcabd" : outfit === "suit" ? "#2c2c32" : outfit === "armor" ? "#6f757a" : outfit === "tactical" ? "#33383a" : r.pick(CLOTHS));
  const beard = /beard/.test(t) ? 2 : woman || small ? 0 : r.chance(0.35) ? 1 : 0;
  const lum = lumaOf(cloth);
  const cloth2 = colorOf(t, /trousers|pants|jeans|leggings/) ?? blend(lum > 0.42 ? atLuma(cloth, 0.2) : r.pick(["#3b3a37", "#4d463b", "#2e333b", "#57503f"]), cloth, 0.2);
  return {
    build: heavy ? 1 : slim ? -0.35 : r.between(-0.15, 0.4),
    height: small ? 0.86 : /tall|towering/.test(t) ? 1.05 : old ? 0.96 : 1,
    old, outfit, hat, hair, beard,
    mask: /mask|ninja|bandit|robber|outlaw/.test(t),
    glasses: /glasses|sunglasses|shades|spectacles/.test(t),
    scarf: /scarf|plume/.test(t) || (outfit === "coat" && r.chance(0.35)),
    pack: /backpack|rucksack|explorer|scaveng|survivor|hiker/.test(t),
    bag: /satchel|messenger|bag\b|pouch|courier/.test(t),
    bone, dead, robot, ghost,
    skin: bone ? "#cfc5a8" : dead ? "#7f8a68" : robot ? "#8b9298" : ghost ? "#9fb6bd" : r.pick(SKINS),
    cloth, cloth2,
    hairCol: old || /grey (?:hair|beard)|gray (?:hair|beard)|white (?:hair|beard)|silver hair/.test(t) ? "#a9a49a" : /red hair|ginger/.test(t) ? "#8a4326" : /blond/.test(t) ? "#b2925a" : r.pick(HAIRS),
    metal: /gold|brass|bronze/.test(t) ? "#a8803e" : /blackened|obsidian|dark/.test(t) ? "#4c4e52" : "#8d9296",
    hold: gun ? holdWord(t) : "",
    glow: /glowing|cyber|neon|ember|lantern|energy|electric|arcane|magic/.test(t) ? (colorOf(t, /glow(?:ing)?|eyes|light|cracks/) ?? "#ffcf7a") : null,
  };
}
