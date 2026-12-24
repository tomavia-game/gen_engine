import type { Asset, AssetManifest } from "@gen/spec";
import { tokenize } from "@gen/assets/search";
import { standing, type Culture } from "./culture";
import { namesFigure } from "./figure";
import { fitsKind, kindOf } from "./kind";
import type { SlotNeed } from "./slots";
import { headNouns, singular } from "./shots";

const list = (words: string): ReadonlySet<string> => new Set(words.split(" "));

const PLAIN_KINDS = list("key consumable quest currency ability upgrade collectible heal material");

const LOOK_WORDS = new Set(tokenize(`small tiny big large huge giant little old young new ancient round long short tall square oval flat wide narrow low high thin
  thick heavy light slim deep curved bent red orange yellow green blue purple violet pink white black grey gray brown gold golden silver teal cyan navy amber
  cream dark pale bright warm cold hot soft hard glowing glow shiny shining sparkling glossy polished dull wet dry fresh frosted frozen cracked broken torn worn
  dented rusty dusty mossy tarnished battered faded folded sealed tied wrapped crumpled painted carved stamped etched engraved woven wooden wood iron steel brass
  copper bronze metal stone glass cloth leather paper plastic straw clay ceramic edge edges rim trim side front back top bottom end tip corner corners center
  middle inside handle handles strap straps band bands string cord ribbon loop loops lines line spots stripes pattern shape shaped piece pieces part set pair
  bundle pile stack single two three four five several many tiny half with one lost magic secret hidden lucky special item icon quest pickup inventory
  collectible consumable ability upgrade currency key heal weapon tool material storybook flow wave dot dots mark marks drop drops block plate cube wire water leaf`));

const SAME: Record<string, string[]> = {
  kelp: ["seaweed"], seaweed: ["kelp"], biscuit: ["cookie"], cookie: ["biscuit"], bun: ["loaf"], waistcoat: ["vest"], logbook: ["journal"],
  storybook: ["book", "tome"], book: ["tome", "journal"], cash: ["banknote"], photo: ["photograph"], tonic: ["potion"], rag: ["cloth"], fin: ["flipper"],
};
const VAGUE = list("charm token trinket relic keepsake talisman");

const MATERIALS = list("paper stone wooden iron steel brass copper bronze gold golden silver glass cloth leather straw clay");

const HOLDERS = list("box bag pouch sack jar bundle basket pile stack bottle can pack packet tin cup bowl string slice pail satchel case crate roll bunch coil chunk lump");
const AMOUNTS = list("pile stack string roll bunch coil bundle slice chunk lump clump");
const PARTS = list("piece part bit bundle pile stack set pack half");
const SIGNALS = ["key", "currency"];

const NOT_CARRIED = new Set(["object", "structure", "building", "poi", "hanging", "wall", "wreck", "sign"]);
const CARRIED_TILES = 1.5;
const HELD_TILES = 0.75;

export const NO_PICTURE = ["itm_hidden_package", "itm_mysterious_box"];

interface ItemWords {
  key: string;
  kind: string;
  text: string;
  prefer: string[];
  name?: string;
  look?: string;
  steps?: unknown[];
  culture?: Culture;
  daily?: boolean;
}

export const plainItem = (need: ItemWords): boolean => need.kind === "item" && need.key.startsWith("item:") && PLAIN_KINDS.has(need.prefer[0] ?? "") && !need.steps?.length;

const joined = (s: string): string => s.toLowerCase().replace(/jack[- ]?o['’]?[- ]?lantern/g, "jackolantern");
const said = (s: string): string[] => joined(s).replace(/[’']s\b/g, "").split(/[^a-z]+/).filter(Boolean).map(singular);

const PHRASE_END = /\b(?:with|in|on|of|from|for|to|holding|tied|wrapped|filled|like|under|over|at|by|that|shaped|stamped|made|hung|threaded|covered)\b/;

const phraseOf = (s: string): string => joined(s).split(/[,;.]/)[0]!.split(PHRASE_END)[0]!.trim();

function headsOf(phrase: string): string[] {
  const cut = phraseOf(phrase);
  const words = cut.split(/\s+/);
  while (words.length > 1 && PARTS.has(singular(words[words.length - 1]!)) && !LOOK_WORDS.has(singular(words[words.length - 2]!))) words.pop();
  return cut ? headNouns(words.join(" ")).flatMap((h) => [joined(h), ...(SAME[h] ?? [])]) : [];
}

interface Wanted {
  named: string[];
  looks: string[];
  own: Set<string>;
  first: Set<string>;
}

const wants = new WeakMap<ItemWords, Wanted>();
function wanted(need: ItemWords): Wanted {
  const hit = wants.get(need);
  if (hit) return hit;
  const own = headsOf(need.name ?? "");
  const written = own.includes("log") && need.prefer[0] !== "material" && !TIMBER.test(need.text.toLowerCase());
  const named = [...own.filter((w) => !(written && w === "log")), ...(written ? ["logbook", "journal"] : []), ...(need.prefer[0] === "key" && own.includes("card") ? ["keycard"] : [])];
  const before = VAGUE.has(named[0] ?? "") ? said(phraseOf(need.name ?? "")).slice(-2, -1) : [];
  const out = { named, looks: [...headsOf(need.look ?? ""), ...before].filter((h) => !LOOK_WORDS.has(h)), own: new Set([...said(need.text), ...named]), first: new Set(tokenize(`${need.name ?? ""} ${phraseOf(need.look ?? "")}`)) };
  wants.set(need, out);
  return out;
}

const shown = new WeakMap<Asset, { name: string[]; tags: Set<string> }>();
function shows(a: Asset): { name: string[]; tags: Set<string> } {
  const hit = shown.get(a);
  if (hit) return hit;
  const name = said(a.name);
  const out = { name, tags: new Set(a.tags.filter((t) => !PLAIN_KINDS.has(t)).flatMap(said).filter((t) => !name.includes(t))) };
  shown.set(a, out);
  return out;
}

const COLOURS = list("red blue green yellow orange purple black white");
const lastWord = (a: Asset): string => {
  const { name } = shows(a);
  return (name.length === 2 && COLOURS.has(name.at(-1)!) ? name.at(-2) : name.at(-1)) ?? "";
};
const TIMBER = /\b(wood\w*|timber|firewood|bark|palm|tree|oak|pine|birch|logs)\b/;

export function itemRank(need: ItemWords, a: Asset): number {
  if (!plainItem(need)) return 0;
  const { named, looks } = wanted(need);
  const last = lastWord(a);
  if (named.includes(last) && AMOUNTS.has(last) && strangeWords(need, a) >= 1.5) return 1;
  const { name: words, tags } = shows(a);
  if (named.includes(last)) return VAGUE.has(last) && !(words.length > 1 && words.every((w) => said(need.name ?? "").includes(w))) ? 3 : 4;
  const held = HOLDERS.has(last) || VAGUE.has(last);
  if (held && named.some((n) => words.includes(n))) return 4;
  if (looks.includes(last) || (held && looks.some((n) => words.includes(n)))) return 3;
  if (named.some((n) => (tags.has(n) || words.includes(n)) && !LOOK_WORDS.has(n))) return 2;
  return looks.some((n) => tags.has(n) || words.includes(n)) ? 1 : 0;
}

export function colourMatch(need: ItemWords, a: Asset): number {
  const { name } = shows(a);
  if (name.length !== 2 || !COLOURS.has(name[1]!)) return 0;
  return said(need.name ?? "").includes(name[1]!) ? 6 : wanted(need).own.has(name[1]!) ? 0 : -2;
}

export function strangeWords(need: ItemWords, a: Asset): number {
  const { own } = wanted(need);
  const made = [...own].some((w) => MATERIALS.has(w));
  const other = made && !shows(a).name.some((w) => MATERIALS.has(w) && own.has(w)) ? 4 * shows(a).name.filter((w) => MATERIALS.has(w)).length : 0;
  return other + shows(a).name.filter((w) => !own.has(w) && !LOOK_WORDS.has(w)).reduce((n, w) => n + (namesFigure(w) ? 3 : 1.5), 0);
}

export function relatedItem(need: ItemWords, a: Asset): boolean {
  if (itemRank(need, a) >= 2) return true;
  const signal = a.roles.find((r) => SIGNALS.includes(r));
  if (signal) return signal === need.prefer[0] && signal === "currency";
  const { first } = wanted(need);
  return tokenize(a.name).some((t) => !LOOK_WORDS.has(t) && first.has(t));
}

const an = (w: string) => (/^[aeiou]/.test(w) ? `an ${w}` : `a ${w}`);

export function unnamedItem(need: ItemWords, a: Asset, ofKind: boolean): string | undefined {
  if (!plainItem(need) || itemRank(need, a) >= 2 || (ofKind && relatedItem(need, a))) return undefined;
  if (need.prefer[0] === "currency" && a.roles.includes("currency")) return undefined;
  const { named, looks } = wanted(need);
  const head = named[0] ?? looks[0];
  return head ? `${an(head)} drawn by ${a.name}` : undefined;
}

export const itemMismatch = (need: ItemWords & SlotNeed, a: Asset): string | undefined => {
  if (!plainItem(need)) return undefined;
  const kind = kindOf(need);
  return unnamedItem(need, a, !!kind && fitsKind(a, kind));
};

export function itemPool(manifest: AssetManifest, need: ItemWords, pool: Asset[]): Asset[] {
  if (!plainItem(need)) return pool;
  const { named } = wanted(need);
  const none = !pool.some((a) => itemRank(need, a) >= 4);
  const same = (a: Asset) => named.includes(lastWord(a)) && ((none && HOLDERS.has(lastWord(a))) || !strangeWords(need, a));
  const props = manifest.assets.filter((a) => a.kind === "prop" && a.tiles <= CARRIED_TILES && !a.roles.some((r) => NOT_CARRIED.has(r)) && same(a) && standing(a, need) !== "foreign");
  return props.length ? [...pool, ...props] : pool;
}

export const itemScale = (need: { kind: string }, a: Asset): number => (need.kind === "item" && a.kind === "prop" ? Math.round((HELD_TILES / a.tiles) * 100) / 100 : 1);
