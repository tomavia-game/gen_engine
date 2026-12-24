/**
 * Promises the game as it ships keeps. The text a model wrote describes the game it
 * authored; repair can cut regions, missions and stages, simplify a stage or move an item
 * out of reach, and code changes objectives. These checks read the text against the final
 * game and find what it no longer keeps:
 *
 * - `text.promise_unkept`: a line names an ability, key, quest item or upgrade the player can
 *   never get (no source left, or the ability's item is never placed), so the tagline sells a
 *   double jump nobody can earn; or (#50, `mechanics.ts`) promises a mechanic the game lacks: a
 *   gift nobody gives, an item's giver or place that is not its source, a fight with a character
 *   nobody fights, an ability the player starts with or never needs, an object to guard that
 *   cannot be lost, an enemy never placed, an item effect its kind cannot have, a "buy" for
 *   something free or not sold;
 * - `text.condition_unkept` (open worlds): a mission's text sets a condition its stage does not
 *   enforce ("without being seen" on a stage nobody can be seen on, "before time runs out" with
 *   no timer, "catch" on a fish the stage puts on the ground);
 * - `text.stray_item` (open worlds): a mission's description or stage line names a tool, weapon
 *   or other thing to make or get that none of its stages is about ("craft a Wooden Pick" on a
 *   mission whose stage makes the Stone Pick);
 * - `open.craft_repeated`: two story missions each ask the player to make the same one-off tool,
 *   weapon, armour or station;
 * - `text.count_mismatch`: a line quotes a number of an item or foe ("bring me 10 Sparks") that is not
 *   the count the game asks of it.
 *
 * All are warnings: the pipeline rewrites what they find from the final stages
 * (`@gen/pipeline` text/final.ts), so a shipped game never carries them.
 */
import { plural as nounPlural, splitSentences, type GameSpec, type Item, type Quest, type QuestStage } from "@gen/spec";
import type { Ctx } from "./context";
import { obtainableAbilities } from "./checklist";
import { livingSpec } from "./living";
import { scatteredItems, staticSupply } from "./supply";
import { namesPhrase, readableText } from "./text";
import { mechanicMessage, mechanicPromiseHits } from "./mechanics";

type Spec = GameSpec;

/* ----------------------------------------------------------- unkept promises */

/** Item kinds whose name in a line promises the player will get one. */
const PROMISED_KINDS = new Set<Item["kind"]>(["ability", "key", "quest", "upgrade"]);

/** Does anything in the spec give the player this item (start items, chests, drops, shops, actions, recipes, scatter)? */
export function hasSource(spec: Spec, item: string, scattered = scatteredItems(spec)): boolean {
  return staticSupply(spec, item, scattered).sources > 0;
}

/** "double_jump" -> "double jump". */
export const abilityPhrase = (id: string) => id.replace(/_/g, " ").trim();

/** Abilities the game promises (an item grants it, or the brief's checklist asks for it) that the player can never gain. */
export function unkeptAbilities(spec: Spec): string[] {
  const have = obtainableAbilities(livingSpec(spec));
  const promised = new Set<string>();
  for (const it of spec.items) if (it.kind === "ability" && it.ref) promised.add(it.ref);
  for (const c of spec.brief.checklist) if (c.check === "has_ability" && c.ref) promised.add(c.ref);
  return [...promised].filter((a) => !have.has(a)).sort();
}

/** Items of the promised kinds that nothing gives the player. */
export function unsourcedItems(spec: Spec): Item[] {
  const scattered = scatteredItems(spec);
  const living = livingSpec(spec);
  return spec.items.filter((it) => PROMISED_KINDS.has(it.kind) && !hasSource(living, it.id, scattered));
}

/** Names a line must not promise: items of the promised kinds nothing gives, and abilities nobody can gain. */
export function unkeptNames(spec: Spec): string[] {
  const out = new Set<string>();
  for (const it of unsourcedItems(spec)) if (it.name.trim().length >= 3) out.add(it.name);
  for (const a of unkeptAbilities(spec)) if (abilityPhrase(a).length >= 3) out.add(abilityPhrase(a));
  return [...out];
}

/** Lines that name something from `unkeptNames`. An unsourced item's own description is not read without the item, so it is skipped. */
export function unkeptPromiseHits(spec: Spec, names = unkeptNames(spec)): { path: string; text: string; names: string[] }[] {
  if (!names.length) return [];
  const own = new Set(unsourcedItems(spec).map((it) => `items[${spec.items.indexOf(it)}].desc`));
  const out: { path: string; text: string; names: string[] }[] = [];
  for (const s of readableText(spec)) {
    if (own.has(s.path)) continue;
    const hit = names.filter((n) => namesPhrase(s.text, n));
    if (hit.length) out.push({ path: s.path, text: s.text, names: hit });
  }
  return out;
}

/* ------------------------------------------------------- unkept conditions */

export interface Condition {
  what: "stealth" | "timer" | "fishing";
  /** Words that set the condition. */
  re: RegExp;
  /** Clauses that can be cut out of a sentence without losing the rest of it. */
  clause: RegExp;
}

export const CONDITIONS: readonly Condition[] = [
  {
    what: "stealth",
    re: /\b(?:without (?:being|getting) (?:seen|spotted|noticed|caught|detected)|unseen|unnoticed|undetected|stay hidden|keep hidden|quietly|stealthily|silently|sneak(?:s|ing)?|on the quiet)\b/i,
    clause: /,?\s*\b(?:without (?:being|getting) (?:seen|spotted|noticed|caught|detected)|unseen|unnoticed|undetected|quietly|stealthily|silently|on the quiet)\b/gi,
  },
  {
    what: "timer",
    re: /\b(?:before (?:the )?(?:time|clock|timer) runs out|against the clock|beat the clock|within \d+ (?:seconds|minutes)|in under \d+ (?:seconds|minutes))\b/i,
    clause: /,?\s*\b(?:before (?:the )?(?:time|clock|timer) runs out|against the clock|within \d+ (?:seconds|minutes)|in under \d+ (?:seconds|minutes))\b/gi,
  },
  {
    what: "fishing",
    re: /\b(?:catch(?:es|ing)?|fish(?:ing)? for|reel(?:s|ing)? in|cast(?:ing)? (?:a|your) line)\b/i,
    clause: /$^/g,
  },
];

/** What a reward teaches or lets the player do is not a condition on the stage ("Rook teaches you to sneak"). */
const TAUGHT = /\b(?:teach(?:es)?(?: you)?|learns?|lets? you|how) to (?:sneak|move quietly|stay hidden)\w*/gi;

/** Does the text set this condition? */
export function sets(c: Condition, text: string): boolean {
  return c.re.test(text.replace(TAUGHT, " "));
}

/** Items only fish give (a catch). */
function fishItems(spec: Spec): Set<string> {
  return new Set((spec.creatures ?? []).filter((c) => c.kind === "fish").flatMap((c) => c.drops.map((d) => d.item)));
}

/** Does this stage keep the condition its text sets? */
export function keepsCondition(spec: Spec, st: QuestStage, what: Condition["what"]): boolean {
  const o = st.objective;
  const fails = st.fail ?? [];
  switch (what) {
    case "stealth": return o.type === "tail" || fails.some((f) => f.kind === "spotted");
    case "timer": return !!st.timer || fails.some((f) => f.kind === "time_out");
    case "fishing": {
      // "Catch" on anything but a fish is a chase or a capture: only a catch of fish is held to fishing.
      if (!["collect", "deliver", "gather"].includes(o.type) || !fishItems(spec).has(o.ref)) return true;
      return !(st.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === o.ref);
    }
  }
}

export interface ConditionHit {
  path: string;
  quest: number;
  /** The stage, or -1 for the quest's description. */
  stage: number;
  what: Condition["what"];
  text: string;
}

/**
 * Mission text that sets a condition its stage does not keep. A stage line is read against
 * its own stage; a description against every stage of the mission. Open worlds only: no
 * other game has stealth, timers or fishing.
 */
export function unkeptConditions(spec: Spec): ConditionHit[] {
  if (!spec.open) return [];
  const out: ConditionHit[] = [];
  spec.quests.forEach((q, qi) => {
    q.stages.forEach((st, si) => {
      for (const c of CONDITIONS) if (sets(c, st.text) && !keepsCondition(spec, st, c.what)) out.push({ path: `quests[${qi}].stages[${si}].text`, quest: qi, stage: si, what: c.what, text: st.text });
    });
    for (const c of CONDITIONS) {
      if (c.what === "fishing" || !q.desc || !sets(c, q.desc)) continue;
      if (!q.stages.some((st) => keepsCondition(spec, st, c.what))) out.push({ path: `quests[${qi}].desc`, quest: qi, stage: -1, what: c.what, text: q.desc });
    }
  });
  return out;
}

/* ------------------------------------------------------------ stray items */

/** Item kinds a mission's text names as something to make or get (not materials, food or money). */
const THING_KINDS = new Set<Item["kind"]>(["tool", "weapon", "armor", "ability", "key", "quest", "upgrade", "blueprint", "vehicle"]);

/** What one stage is about: its refs, what a craft is made from and where, a built block's item, and its actions. */
export function stageRefs(spec: Spec, st: QuestStage): Set<string> {
  const out = new Set<string>();
  const o = st.objective;
  if (o.ref) out.add(o.ref);
  if (o.to) out.add(o.to);
  if (o.type === "craft") for (const r of spec.recipes ?? []) if (r.item === o.ref) { for (const i of r.inputs) out.add(i.item); if (r.station) out.add(r.station); }
  if (o.type === "build") for (const b of spec.blocks ?? []) if (b.id === o.ref && b.item) out.add(b.item);
  // A gather or collect done with a tool names the tool ("Mine 6 Stone with your Stone Pick").
  if (o.type === "gather") for (const b of spec.blocks ?? []) if (b.drops.some((d) => d.item === o.ref)) for (const it of spec.items) if (it.kind === "tool" && it.ref === b.tool) out.add(it.id);
  // Reaching a place names what opens its way ("open the Spire Gate with the Sunkey").
  if (o.type === "reach" || o.type === "drive") {
    const to = o.type === "reach" ? o.ref : o.to;
    const region = spec.regions.find((r) => r.id === to || r.landmarks.some((l) => l.id === to))?.id ?? to;
    for (const r of spec.regions) for (const c of r.connections) {
      if (c.to !== region || !c.gate?.ref) continue;
      out.add(c.gate.ref);
      // A tool seal names the tool of that kind and tier ("break the seal with your Stone Pick").
      if (c.gate.kind === "tool") for (const it of spec.items) if (it.kind === "tool" && it.ref === c.gate.ref && it.n >= c.gate.n) out.add(it.id);
    }
  }
  for (const ob of spec.objects) if (ob.gate?.ref && (ob.id === o.ref || ob.at === o.ref || ob.at === o.to)) out.add(ob.gate.ref);
  addActions(spec, out, [...(st.begin ?? []), ...st.then]);
  // A station block and the item that places it are one thing to a player.
  for (const b of spec.blocks ?? []) if (b.item && out.has(b.id)) out.add(b.item);
  return out;
}

/** Action refs and places, and what an unlocked recipe makes. */
function addActions(spec: Spec, out: Set<string>, actions: readonly { do: string; ref: string; at?: string }[]): void {
  for (const a of actions) {
    if (a.ref) out.add(a.ref);
    if (a.at) out.add(a.at);
    if (a.do === "unlock_recipe") for (const r of spec.recipes ?? []) if (r.id === a.ref) out.add(r.item);
  }
}

/** What a mission as a whole is about: every stage, its rewards and requirements. */
export function questRefs(spec: Spec, q: Quest): Set<string> {
  const out = new Set<string>();
  for (const st of q.stages) for (const r of stageRefs(spec, st)) out.add(r);
  addActions(spec, out, q.rewards);
  for (const g of q.mission?.requires ?? []) if (g.ref) out.add(g.ref);
  return out;
}

const plural = (name: string) => (/s$/i.test(name) ? name : /(x|z|ch|sh)$/i.test(name) ? `${name}es` : `${name}s`);

/** A material said two ways: a text's "Wooden Pick" names the item called "Wood Pick", and the other way round. */
const MATERIAL_FORMS: Record<string, string> = { wood: "wooden", wooden: "wood", gold: "golden", golden: "gold" };

/** The ways a text can name an item: its name, the plural, and its material said the other way ("Wooden Pick" for "Wood Pick"). */
export function nameForms(name: string): string[] {
  const out = [name, plural(name)];
  const m = /^(\S+)(\s.+)$/.exec(name.trim());
  const other = m ? MATERIAL_FORMS[m[1]!.toLowerCase()] : undefined;
  if (m && other) {
    const alt = `${/^[A-Z]/.test(m[1]!) ? other.charAt(0).toUpperCase() + other.slice(1) : other}${m[2]}`;
    out.push(alt, plural(alt));
  }
  return out;
}

/**
 * Items of `kinds` a text names, longest names first, each match taken out of the text before
 * shorter names are tried ("Stone Pick" is not also "Stone").
 */
export function itemsNamed(spec: Spec, text: string, kinds: ReadonlySet<Item["kind"]> = THING_KINDS): Item[] {
  let rest = ` ${text} `;
  const out: Item[] = [];
  const all = [...spec.items].filter((it) => it.name.trim().length >= 3).sort((a, b) => b.name.length - a.name.length);
  for (const it of all) {
    const forms = nameForms(it.name);
    const hit = forms.find((f) => namesPhrase(rest, f));
    if (!hit) continue;
    if (kinds.has(it.kind)) out.push(it);
    for (const f of forms.filter((x, i) => i % 2 === 0)) {
      const esc = f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      rest = rest.replace(new RegExp(`${esc}(?:e?s)?`, "gi"), " ");
    }
  }
  return out;
}

export interface StrayHit {
  path: string;
  quest: number;
  stage: number;
  items: string[];
  text: string;
}

/** Mission descriptions and stage lines that name a thing to make or get none of their stages is about (open worlds). */
export function strayItems(spec: Spec): StrayHit[] {
  if (!spec.open) return [];
  const out: StrayHit[] = [];
  spec.quests.forEach((q, qi) => {
    if (!q.mission) return;
    const all = questRefs(spec, q);
    const stray = (text: string, refs: Set<string>) => itemsNamed(spec, text).filter((it) => !refs.has(it.id)).map((it) => it.id);
    const d = q.desc ? stray(q.desc, all) : [];
    if (d.length) out.push({ path: `quests[${qi}].desc`, quest: qi, stage: -1, items: d, text: q.desc });
    q.stages.forEach((st, si) => {
      const s = stray(st.text, stageRefs(spec, st));
      if (s.length) out.push({ path: `quests[${qi}].stages[${si}].text`, quest: qi, stage: si, items: s, text: st.text });
    });
  });
  return out;
}

/* -------------------------------------------------------- repeated crafts */

/** Things made once and kept: tools, weapons, armour and crafting stations. */
export function oneOff(spec: Spec, item: string): boolean {
  const it = spec.items.find((i) => i.id === item);
  if (!it) return false;
  if (it.kind === "tool" || it.kind === "weapon" || it.kind === "armor") return true;
  return it.kind === "block" && (spec.blocks ?? []).some((b) => b.id === it.ref && b.kind === "station");
}

/** Is the item used up somewhere (a recipe input, a hand-over, an items gate)? Then making it twice can be meant. */
export function consumed(spec: Spec, item: string): boolean {
  if ((spec.recipes ?? []).some((r) => r.inputs.some((i) => i.item === item))) return true;
  if (spec.quests.some((q) => q.stages.some((s) => s.objective.type === "deliver" && s.objective.ref === item))) return true;
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate), ...spec.quests.flatMap((q) => q.mission?.requires ?? [])];
  return gates.some((g) => !!g && g.kind === "items" && g.ref === item);
}

export interface RepeatedCraft {
  /** The later mission and stage that asks again. */
  quest: number;
  stage: number;
  item: string;
  /** The mission that asked first. */
  first: string;
}

/**
 * The story missions and the finale (quest indices) in the order the player plays them: after
 * every mission they require, ties in list order. Missions a cycle leaves out come last.
 */
export function storyOrder(spec: Spec): number[] {
  const story = spec.quests.map((q, i) => ({ q, i })).filter(({ q }) => q.mission?.kind === "story" || q.mission?.kind === "finale");
  const ids = new Set(story.map(({ q }) => q.id));
  const out: number[] = [];
  const placed = new Set<string>();
  for (let round = 0; round < story.length && out.length < story.length; round++) {
    for (const { q, i } of story) {
      if (placed.has(q.id)) continue;
      const needs = (q.mission?.requires ?? []).filter((r) => r.kind === "quest" && r.ref && ids.has(r.ref)).map((r) => r.ref!);
      if (needs.every((r) => placed.has(r))) (placed.add(q.id), out.push(i));
    }
  }
  for (const { q, i } of story) if (!placed.has(q.id)) out.push(i);
  return out;
}

/** Story missions (and the finale) that ask the player to make a one-off thing an earlier one already asked for, in story order. */
export function repeatedCrafts(spec: Spec): RepeatedCraft[] {
  const out: RepeatedCraft[] = [];
  const made = new Map<string, string>();
  for (const qi of storyOrder(spec)) {
    const q = spec.quests[qi]!;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "craft" || o.n > 1 || !oneOff(spec, o.ref) || consumed(spec, o.ref)) return;
      const first = made.get(o.ref);
      if (first && first !== q.id) out.push({ quest: qi, stage: si, item: o.ref, first });
      else made.set(o.ref, q.id);
    });
  }
  return out;
}

/* ------------------------------------------------------------ quoted counts */

const COUNTED = new Set(["collect", "deliver", "gather", "craft", "build", "defeat", "destroy", "tame"]);
const escRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const HANDED = new Set(["deliver"]);
const BEATEN = new Set(["defeat", "destroy"]);
const bareName = (name: string) => name.trim().replace(/^the\s+/i, "");
const sum = (ns: readonly number[]) => ns.reduce((s, n) => s + n, 0);

function stageCounts(q: Quest, id: string): { handed: number[]; beaten: number[]; got: number[] } {
  const ns = (pick: (type: string) => boolean) => q.stages.filter((st) => COUNTED.has(st.objective.type) && st.objective.ref === id && pick(st.objective.type)).map((st) => Math.max(1, st.objective.n));
  return { handed: ns((t) => HANDED.has(t)), beaten: ns((t) => BEATEN.has(t)), got: ns((t) => !HANDED.has(t) && !BEATEN.has(t)) };
}

const itemGates = (spec: Spec, id: string): number[] =>
  [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)].flatMap((g) => (g && g.kind === "items" && g.ref === id ? [g.n] : []));

function questTotal(q: Quest, id: string): number | null {
  const { handed, beaten, got } = stageCounts(q, id);
  const totals = new Set([handed, beaten, got].filter((ns) => ns.length).map(sum));
  if (got.length > 1 && !totals.has(sum(handed))) totals.add(Math.max(...got));
  return totals.size === 1 ? [...totals][0]! : null;
}

/**
 * Every count a text may quote for an item or a foe: a stage's own count, what the stages of a quest come to so far
 * or from there on (five deliveries of one letter: "5 Letters"), what all quests come to, and an items gate's count.
 */
export function askedCounts(spec: Spec, id: string, quest?: Quest): number[] {
  const out = new Set<number>();
  const quests = (quest ? [quest] : spec.quests).map((q) => stageCounts(q, id));
  for (const by of ["handed", "beaten", "got"] as const) {
    for (const c of quests) c[by].forEach((n, i) => [n, sum(c[by].slice(0, i + 1)), sum(c[by].slice(i))].forEach((x) => out.add(x)));
    const all = sum(quests.flatMap((c) => c[by]));
    if (all) out.add(all);
  }
  if (!quest) for (const n of itemGates(spec, id)) out.add(n);
  return [...out];
}

export function askedTotal(spec: Spec, id: string, quest?: Quest): number | null {
  const quests = (quest ? [quest] : spec.quests).filter((q) => Object.values(stageCounts(q, id)).some((ns) => ns.length));
  const totals = new Set(quests.map((q) => questTotal(q, id)));
  const own = new Set(quests.flatMap((q) => askedCounts(spec, id, q)));
  if (!quest) for (const n of itemGates(spec, id)) if (!own.has(n)) totals.add(n);
  return totals.size === 1 ? [...totals][0]! : null;
}

export function copiesAsked(spec: Spec, id: string): number {
  return Math.max(1, ...itemGates(spec, id), ...spec.quests.flatMap((q) => { const c = stageCounts(q, id); return [sum(c.handed), sum(c.beaten), ...c.got]; }));
}

export interface CountHit { path: string; text: string; name: string; said: number; asked: number; at: number; noun: string; len: number; say: string }
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const THERE_ARE = /\b(?:hidden|scattered|lies?|there are|holds?)\b/i;

function mostAsked(spec: Spec, id: string): { one: number; all: number } {
  const own = spec.quests.map((q) => Math.max(0, ...askedCounts(spec, id, q)));
  const one = Math.max(0, ...own);
  const any = Math.max(0, ...askedCounts(spec, id));
  return { one: one || any, all: Math.max(any, own.reduce((a, b) => a + b, 0)) };
}

function sayCount(said: string, asked: number): string {
  const word = /^\d/.test(said) ? String(asked) : NUMBER_WORDS[asked] ?? String(asked);
  return /^[A-Z]/.test(said) ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

/**
 * A number quoted before an item or foe ("bring me 10 Sparks") that is no count the game asks of it (`askedCounts`;
 * a quest's description: that quest's own, a stage's line: its own or its quest's), where the game asks for one
 * count that can be put in its place; and a "1" before a plural. The same reading as the pipeline's final text pass
 * (`fixQuotedCounts`), which rewrites what this finds: money is left alone, and so is a thing asked in two sizes.
 */
export function quotedCountHits(spec: Spec, was?: Spec): CountHit[] {
  const out: CountHit[] = [];
  const things = [
    ...spec.items.filter((i) => i.kind !== "currency" && i.id !== spec.progression.currency).map((i) => ({ id: i.id, name: i.name })),
    ...spec.enemies.map((e) => ({ id: e.id, name: e.name })),
  ].filter((x) => x.name.trim().length >= 3);
  const paths: { path: string; text: string; quest?: Quest; stage?: Quest["stages"][number]; item?: string }[] = [];
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => paths.push({ path: `dialogues[${di}].nodes[${ni}].text`, text: n.text })));
  spec.quests.forEach((q, qi) => {
    paths.push({ path: `quests[${qi}].desc`, text: q.desc, quest: q });
    q.stages.forEach((stage, si) => paths.push({ path: `quests[${qi}].stages[${si}].text`, text: stage.text, quest: q, stage }));
  });
  spec.items.forEach((it, i) => paths.push({ path: `items[${i}].desc`, text: it.desc, item: it.id }));
  spec.text.intro.forEach((t, i) => paths.push({ path: `text.intro[${i}]`, text: t }));
  paths.push(
    { path: "meta.tagline", text: spec.meta.tagline }, { path: "meta.synopsis", text: spec.meta.synopsis },
    { path: "text.goal", text: spec.text.goal }, { path: "win.text", text: spec.win.text }, { path: "lose.text", text: spec.lose.text },
  );
  for (const p of paths) {
    if (!/\d/.test(p.text)) continue;
    const found = new Map<number, CountHit>();
    const right = new Set<number>();
    for (const t of p.item ? things.filter((x) => x.id === p.item) : things) {
      const o = p.stage?.objective;
      const quest = p.quest && (p.stage || askedCounts(spec, t.id, p.quest).length) ? p.quest : undefined;
      if (o && !(COUNTED.has(o.type) && o.ref === t.id)) continue;
      const total = o ? Math.max(1, o.n) : askedTotal(spec, t.id, quest);
      const most = total === null && !p.stage ? mostAsked(spec, t.id) : undefined;
      if (total === null && !most?.one) continue;
      const mine = p.quest && !p.stage ? askedCounts(spec, t.id, p.quest) : [];
      const asked = total ?? (mine.length === 1 ? mine[0]! : most!.one);
      const sound = new Set(askedCounts(spec, t.id, quest));
      const one = bareName(t.name), many = nounPlural(one);
      const named = new RegExp(`\\b(\\d+)\\s+(?:more\\s+)?(?:the\\s+)?(${escRe(many)}|${escRe(one)}(?:e?s)?)\\b`, "gi");
      const itself = p.item === t.id ? [...p.text.matchAll(/\ball (\d+)\b(?=\s*(?:$|[.,;:!?]|(?:of them|to|and|for|before)\b))/gi)] : [];
      for (const m of [...p.text.matchAll(named), ...itself]) {
        const at = m.index + m[0].indexOf(m[1]!);
        const said = Number(m[1]), noun = m[2] ?? "";
        if (most && (said <= most.all || THERE_ARE.test(splitSentences(p.text).find((x) => x.includes(m[0])) ?? ""))) continue;
        const broken = said === 1 && (noun ? many !== one && noun.toLowerCase() !== one.toLowerCase() : true);
        if ((found.get(at)?.name.length ?? 0) >= t.name.length) continue;
        found.set(at, { path: p.path, text: p.text, name: t.name, said, asked, at, noun, len: m[1]!.length, say: String(asked) });
        if (!most && (sound.has(said) || said > 999) && !broken) right.add(at);
        else right.delete(at);
      }
    }
    out.push(...[...found.values()].filter((h) => !right.has(h.at)));
  }
  return [...out, ...looseCountHits(spec, out, was)];
}

function looseCountHits(spec: Spec, plain: CountHit[], was?: Spec): CountHit[] {
  const out: CountHit[] = [];
  const last = (name: string) => name.trim().split(/\s+/).at(-1)!.toLowerCase();
  const names = [...spec.items, ...spec.enemies, ...spec.objects, ...spec.npcs, ...(spec.creatures ?? []), ...(spec.blocks ?? [])];
  for (const it of spec.items) {
    if (it.kind === "currency" || it.id === spec.progression.currency || it.name.trim().length < 3) continue;
    const now = askedCounts(spec, it.id);
    const asked = mostAsked(spec, it.id).one;
    if (!asked) continue;
    const wrong = new Set([...plain.filter((h) => h.name === it.name).map((h) => h.said), ...(was ? askedCounts(was, it.id).filter((n) => n > asked) : [])].filter((n) => n > 1 && !now.includes(n)));
    if (!wrong.size) continue;
    const numbers = `(${[...wrong].flatMap((n) => [String(n), ...(NUMBER_WORDS[n] ? [NUMBER_WORDS[n]!] : [])]).join("|")})`;
    const noun = last(it.name);
    const nouns = [escRe(it.name.replace(/^the\s+/i, "")), ...(noun.length >= 4 && !names.some((x) => x.id !== it.id && last(x.name) === noun) ? [escRe(noun)] : [])];
    const counted = `\\b${numbers}\\s+(?:more\\s+|of (?:the|your|my)\\s+)?(?:the\\s+)?((?:${nouns.join("|")})(?:e?s)?)\\b`;
    const bare = `\\b(?:collect|find|gather|bring|need|get|all)\\s+${numbers}\\b(?=\\s*(?:$|[.,;:!?]|(?:of them|to|and|for|before)\\b))`;
    const own = `items[${spec.items.indexOf(it)}].desc`;
    const about = new Set(spec.quests.flatMap((q, i) => (askedCounts(spec, it.id, q).length ? [`quests[${i}].title`] : [])));
    for (const { path, text } of readableText(spec)) {
      const patterns = [counted, ...(path === own ? [bare] : []), ...(about.has(path) ? [`\\b${numbers}\\b`] : [])];
      for (const m of patterns.flatMap((r) => [...text.matchAll(new RegExp(r, "gi"))])) {
        const at = m.index + m[0].indexOf(m[1]!);
        if ([...plain, ...out].some((h) => h.path === path && h.at === at)) continue;
        const said = /^\d/.test(m[1]!) ? Number(m[1]) : NUMBER_WORDS.indexOf(m[1]!.toLowerCase());
        const q = /^quests\[(\d+)\]/.exec(path);
        const mine = q ? askedCounts(spec, it.id, spec.quests[Number(q[1])]) : [];
        const right = mine.length === 1 ? mine[0]! : asked;
        out.push({ path, text, name: it.name, said, asked: right, at, noun: m[2] ?? "", len: m[1]!.length, say: sayCount(m[1]!, right) });
      }
    }
  }
  return out;
}

export interface PriceHit { path: string; text: string; name: string; said: number; price: number; at: number }

export function quotedPriceHits(spec: Spec): PriceHit[] {
  const money = spec.items.find((i) => i.id === spec.progression.currency)?.name.trim();
  if (!money || money.length < 3) return [];
  const out: PriceHit[] = [];
  const bare = money.replace(/^the\s+/i, "");
  const said = new RegExp(`\\b(?:for|costs?|price is|pay)\\s+(?:only\\s+|just\\s+)?(\\d+)\\s+(?:${[...new Set([bare, nounPlural(bare), bare.replace(/s$/i, "")])].map(escRe).join("|")})\\b`, "gi");
  const read = (path: string, text: string, sentence: string, from: number, name: string, prices: readonly number[]) => {
    const quoted = [...sentence.matchAll(said)];
    if (quoted.length !== 1 || new Set(prices).size !== 1) return;
    const m = quoted[0]!;
    if (Number(m[1]) !== prices[0]) out.push({ path, text, name, said: Number(m[1]), price: prices[0]!, at: from + m.index + m[0].indexOf(m[1]!) });
  };
  const each = (text: string, f: (sentence: string, from: number) => void) => {
    let from = 0;
    for (const s of splitSentences(text)) {
      const at = text.indexOf(s, from);
      if (at < 0) return;
      f(s, at);
      from = at + s.length;
    }
  };
  spec.items.forEach((it, i) => {
    const prices = spec.npcs.flatMap((n) => n.shop.filter((s) => s.item === it.id).map((s) => s.price));
    if (prices.length) each(it.desc, (s, from) => {
      if (/\b(?:sells?|sold|trade|swap)\b/i.test(s) || itemsNamed(spec, s, new Set(spec.items.map((x) => x.kind))).some((x) => x.id !== it.id && x.id !== spec.progression.currency)) return;
      read(`items[${i}].desc`, it.desc, s, from, it.name, prices);
    });
  });
  spec.dialogues.forEach((d, di) => {
    const seller = spec.npcs.find((n) => n.dialogue === d.id && n.shop.length);
    const deals = JSON.stringify(d.nodes).includes(`"take_item","ref":"${spec.progression.currency}"`);
    if (seller && !deals) d.nodes.forEach((n, ni) => each(n.text, (s, from) => {
      const sold = itemsNamed(spec, s, new Set(spec.items.map((x) => x.kind))).filter((x) => x.id !== spec.progression.currency);
      if (sold.length === 1) read(`dialogues[${di}].nodes[${ni}].text`, n.text, s, from, sold[0]!.name, seller.shop.filter((x) => x.item === sold[0]!.id).map((x) => x.price));
    }));
  });
  return out;
}

/* ------------------------------------------------------------- the check */

const nameOf = (spec: Spec, id: string) => spec.items.find((i) => i.id === id)?.name ?? id;

export function checkPromises(ctx: Ctx): void {
  const spec = ctx.spec;
  for (const h of unkeptPromiseHits(spec)) {
    ctx.add("text.promise_unkept", h.path, `"${h.text.slice(0, 120)}" promises ${h.names.map((n) => `"${n}"`).join(", ")}, which the player can never get.`,
      "Place what grants it where the player can reach it, or drop the sentence that promises it.");
  }
  // #50: promises about mechanics (who gives what, who is fought, what an item does, what can be lost).
  for (const h of mechanicPromiseHits(spec)) {
    const m = mechanicMessage(h);
    ctx.add("text.promise_unkept", h.path, m.message, m.hint);
  }
  for (const h of unkeptConditions(spec)) {
    const why = h.what === "stealth" ? "says to stay unseen, but nothing fails when the player is seen" : h.what === "timer" ? "says there is a time limit, but the stage has no timer" : "says to catch fish, but the stage puts the fish on the ground";
    ctx.add("text.condition_unkept", h.path, `"${h.text.slice(0, 120)}" ${why}.`, "Rewrite the line from what the stage asks, or give the stage the condition.");
  }
  for (const h of strayItems(spec)) {
    ctx.add("text.stray_item", h.path, `"${h.text.slice(0, 120)}" names ${h.items.map((i) => nameOf(spec, i)).join(", ")}, which ${h.stage < 0 ? "none of the mission's stages asks for" : "the stage does not ask for"}.`,
      "Name what the stages ask for, or rewrite the line from them.");
  }
  for (const h of quotedCountHits(spec)) {
    ctx.add("text.count_mismatch", h.path, `"${h.text.slice(0, 120)}" asks for ${h.said} ${h.name}, but the game asks for ${h.asked}.`,
      `Say ${h.asked}, or change the objective's count.`);
  }
  for (const h of quotedPriceHits(spec)) {
    ctx.add("text.price_mismatch", h.path, `"${h.text.slice(0, 120)}" says ${h.name} costs ${h.said}, but the shop sells it for ${h.price}.`, `Say ${h.price}, or leave the price to the shop.`);
  }
  for (const r of repeatedCrafts(spec)) {
    const q = spec.quests[r.quest]!;
    ctx.add("open.craft_repeated", `quests[${r.quest}].stages[${r.stage}].objective`, `Mission ${q.id} asks the player to make ${nameOf(spec, r.item)} again; mission ${r.first} already did, and it is kept.`,
      "Ask for the next tier, or drop the stage.");
  }
}
