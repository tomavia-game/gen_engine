import { MAKE_CHECK, evaluateChecklist, promisesMaking } from "@gen/verify";
import type { ChecklistItem, GameSpec } from "@gen/spec";
import { clip } from "../util/text";

export const MAKE_VERBS = ["cook", "bake", "brew", "craft", "forge", "mix", "make"] as const;
export type MakeVerb = (typeof MAKE_VERBS)[number];
export interface Making { verb: MakeVerb; thing: string }

const PAST: Record<MakeVerb, string> = { cook: "cooked", bake: "baked", brew: "brewed", craft: "crafted", forge: "forged", mix: "mixed", make: "made" };
const NOTHING_SAID: Partial<Record<MakeVerb, string>> = { cook: "meal", bake: "cake" };
export const pastOf = (verb: MakeVerb): string => PAST[verb];

const DISHES = "ramen|noodles?|soups?|stews?|curr(?:y|ies)|pizzas?|burgers?|sushi|tacos?|sandwich(?:es)?|pancakes?|dumplings?|cakes?|cupcakes?|pies?|breads?|loa(?:f|ves)|buns?|cookies|pastr(?:y|ies)|chocolates?|sweets|teas?|coffees?|lemonades?|juices?|smoothies?|cocktails?";
const PLAIN_FOOD = "meals?|dish(?:es)?|dinners?|lunch(?:es)?|breakfasts?|feasts?|bowls?|plates?|drinks?|orders?|food";
const REMEDIES = "potions?|elixirs?|remed(?:y|ies)|medicines?|antidotes?|perfumes?";
const FOOD = `(?:${DISHES}|${PLAIN_FOOD}|${REMEDIES})`;
const GENERIC = new RegExp(`^(?:${PLAIN_FOOD})$`);
const DISH_IN = new RegExp(`\\b(?:${DISHES})\\b`);

const BEFORE = "(?:^|[.!?;:,(] ?|\\b(?:i|we|you|and|or|then|can|must|will|to|last|also|by|about|where i|am|i'm|help|let me|days?|time|start|keep|love|enjoy)\\s)";
const LOOK = 60;
const FORMS: { verb: MakeVerb; word: string; bare?: boolean; needs?: RegExp }[] = [
  { verb: "cook", word: "cook(?:ing)?", bare: true },
  { verb: "bake", word: "bak(?:e|ing)", bare: true },
  { verb: "brew", word: "brew(?:ing)?" },
  { verb: "craft", word: "craft(?:ing)?" },
  { verb: "forge", word: "forg(?:e|ing)" },
  { verb: "mix", word: "mix(?:ing)?", needs: new RegExp(`\\b${FOOD}\\b`) },
  { verb: "make", word: "(?:mak(?:e|ing)|serv(?:e|ing)|prepar(?:e|ing))", needs: new RegExp(`\\b${FOOD}\\b`) },
];
const GAME = /\b(cooking|baking|brewing|crafting|potion[- ]making)\s+(?:\w+\s+)?(?:game|adventure|sim|simulator|simulation|puzzle|story|contest|competition)\b/g;
const GAME_VERB: Record<string, MakeVerb> = { cooking: "cook", baking: "bake", brewing: "brew", crafting: "craft" };
const DENIED = /\b(?:not|no|never|without|instead of|rather than|isn't|don't|can't|cannot|nor|wants to|tries to)\b[^.;:!?]{0,24}$/;
const DROPPED = /^(?:(?:a|an|the|my|our|your|his|her|their|this|that|these|those|some|any|every|each|all|more|many|new|new kinds of|different|enough|other|one|two|three|four|five|six|seven|eight|nine|ten|\d+|fresh|up|at least|kinds of|sorts of|for)\s+)+/;
const STOP = /[^a-z' -]|(?:^|\s)(?:for|to|that|which|who|when|while|where|with|without|from|out|and|or|but|in|into|on|at|as|before|after|until|so|using|by|if|of|people|customers?|guests?|villagers?|everyone|i|we|you|they|he|she|it|them|him|me|myself|together|again|every|each|is|are|was|has|have|over|under)(?=\s|$)/;
const EMPTY = /^(?:things?|stuff|something|anything|everything|what|whatever|items?|goods|well|better|best|fast|faster|time|sure|it|them|gear|recipes?|customers?|friends?|way|contest|game|adventure|sense|peace|deals?|choices?|trouble|war|plans?|scheme|storm)$/;
const FIGURES = /\b(?:alliances?|friendships?|bonds?|paths?|ahead|destiny|future|identity|legends?|stor(?:y|ies)|ways?|signature|documents?|papers)\b/;

function singular(word: string): string {
  if (/ves$/.test(word) && /^(?:loaves|knives)$/.test(word)) return word === "loaves" ? "loaf" : "knife";
  if (/[^aeiou]ies$/.test(word)) return word === "cookies" || word === "smoothies" || word === "pies" ? word.slice(0, -1) : `${word.slice(0, -3)}y`;
  if (/(?:ch|sh|x|ss|z)es$/.test(word)) return word.slice(0, -2);
  return /[^su'i]s$/.test(word) && word !== "noodles" ? word.slice(0, -1) : word;
}

function thingIn(rest: string): string {
  const said = rest.replace(DROPPED, "");
  const at = STOP.exec(said);
  const words = (at ? said.slice(0, at.index) : said).trim().split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 4) return "";
  const last = singular(words[words.length - 1]!);
  return EMPTY.test(last) || EMPTY.test(words[words.length - 1]!) ? "" : [...words.slice(0, -1), last].slice(-3).join(" ");
}

export function makeRequest(prompt: string): Making | null {
  const p = prompt.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
  let bare: MakeVerb | null = null;
  const denied = (at: number) => DENIED.test(p.slice(Math.max(0, at - LOOK), at));
  const dressed = (verb: MakeVerb, thing: string): Making => {
    const dish = GENERIC.test(thing) ? DISH_IN.exec(p)?.[0] : undefined;
    return { verb, thing: clip(dish ? `${singular(dish)} ${thing === "food" || thing === "order" ? "bowl" : thing}` : thing === "food" || thing === "order" ? "meal" : thing, 30) };
  };
  for (const f of FORMS) {
    for (const m of p.matchAll(new RegExp(`${BEFORE}(?:${f.word})(?=[\\s.,;!?]|$)`, "g"))) {
      const start = m.index + m[0].length;
      const word = m.index + m[0].search(/\S+$/);
      if (denied(word)) continue;
      const rest = p.slice(start).trimStart();
      if (f.needs && !f.needs.test(rest.split(/[.;,!?]/)[0]!.slice(0, LOOK))) continue;
      const thing = /^[.,;!?]/.test(rest) ? "" : thingIn(rest);
      if (thing && (FIGURES.test(thing) || (f.needs && !f.needs.test(thing)))) continue;
      if (thing) return dressed(f.verb, thing);
      if (f.bare && !/^,|^(?:and|or|who|of|is|has)\b/.test(rest)) bare ??= f.verb;
    }
  }
  for (const m of p.matchAll(GAME)) if (!denied(m.index)) bare ??= GAME_VERB[m[1]!] ?? "brew";
  if (!bare) return null;
  const dish = DISH_IN.exec(p)?.[0];
  const thing = bare === "cook" || bare === "bake" ? (dish ? singular(dish) : NOTHING_SAID[bare]!) : bare === "brew" ? "potion" : "";
  return thing ? { verb: bare, thing } : null;
}

export const makingRef = (m: Making): string => `${m.verb} ${m.thing}`;

export function makingOf(ref: string): Making | null {
  const [verb = "", ...thing] = ref.split(" ");
  return (MAKE_VERBS as readonly string[]).includes(verb) && thing.length ? { verb: verb as MakeVerb, thing: thing.join(" ") } : null;
}

const a = (s: string) => `${/^[aeiou]/.test(s) ? "an" : "a"} ${s}`;

export const makePreference = (m: Making): string =>
  `The prompt asks the player to ${m.verb} ${a(m.thing)}. This engine makes that as one hand-over: the player finds two or three different ingredients or parts, puts them on a work place at home, gets the finished ${m.thing} for them, and brings it to a person. Plan the main quest that way: name the ingredients as separate items, name the person who asked for the ${m.thing}, and end the quest with giving it to them. The engine adds its own requirement for the making: leave it out of the checklist. There are no customers who come and order, no days that pass, and nothing is made a second time: never promise those in the plan or in the game's text.`;

export function makingBlock(m: Making): string {
  return `# The ${m.thing} the player makes
The creator asked for a game in which the player ${m.verb === "make" ? "makes" : `${m.verb}s`} ${a(m.thing)}. The engine adds the making itself, from the main quest you write: the work place, the finished item, the step that takes the ingredients and the step that hands the ${m.thing} over. Write the main quest so that it can:
- Two or three collect stages in the main quest, each for a different item of kind quest: the ingredients or parts. No gate, shop or other quest needs these items.
- After them, a talk stage with the person who asked for the ${m.thing}. Talking to them is where it is handed over, so nothing else that is needed comes from that talk.
- Do not write an item for the finished ${m.thing}, an object to make it on, or a stage for making it.`;
}

export function withMakePromise<T extends { checklist?: unknown[] }>(brief: T, ref: string | undefined): T {
  const m = ref ? makingOf(ref) : null;
  if (!m) return brief;
  const list = (brief.checklist ?? []) as { check?: string }[];
  if (list.some((c) => c.check === MAKE_CHECK)) return brief;
  const promise: Omit<ChecklistItem, "id"> = { text: clip(`You ${m.verb} ${a(m.thing)} from what you gather and hand it to someone.`, 160), check: MAKE_CHECK, ref: makingRef(m), n: 0 };
  return { ...brief, checklist: [...list.slice(0, 15), promise] };
}

const LACKS: { asked: RegExp; text: string }[] = [
  { asked: /\b(?:customers?|people ask|orders?|guests|diners|stall|stand|shop|caf[eé]|restaurant|bakery|diner|tavern|kitchen)\b/, text: "customers who come and order" },
  { asked: /\b(?:each|every) (?:day|morning|evening|night)\b|\bday (?:by|after) day\b|\bdaily\b/, text: "days that pass" },
  { asked: /\b(?:earn|sell|selling|profit|tips)\b/, text: "pay for each one you make" },
];
const orList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);

export function makingNotice(prompt: string, open = false): string {
  const m = open ? null : makeRequest(prompt);
  if (!m) return "";
  const p = prompt.toLowerCase();
  const lacks = LACKS.filter((l) => l.asked.test(p)).map((l) => l.text);
  const none = lacks.length ? ` There are no ${orList(lacks)}.` : "";
  return `This engine makes only part of a game where you ${m.verb} things: you find the ingredients or parts, put them on a work place, get the finished ${m.thing} and bring it to someone, once.${none}`;
}

export function makingLine(spec: GameSpec): string[] {
  const item = promisesMaking(spec);
  const m = item && makingOf(item.ref);
  if (!m || evaluateChecklist(spec).find((r) => r.id === item.id)?.pass) return [];
  return [`The game was asked to let you ${m.verb} ${a(m.thing)}. Nothing in it is ${pastOf(m.verb)}: no step takes what you gathered, gives you something new for it and has you hand that over.`];
}
