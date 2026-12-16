/**
 * Reading a revision request (docs/feedback/streams/e-revise.md, step 1): one small-model
 * call reads the request against a digest of the game and returns what it touches,
 * whether the engine can do it, and for difficulty requests typed balance operations.
 * Tiers and directions only: the schema has no number for a model to fill.
 *
 * If the call fails (a timeout, a provider error), a keyword reading in code decides, so
 * a revision still runs. A provider's refusal is not retried or rephrased: it becomes
 * the outcome "refused".
 */
import { REVISION_AREAS, type GameSpec, type RevisionArea } from "@gen/spec";
import { S, type Infer } from "../schema/builder";
import { TRIAGE_SYSTEM, triageUser } from "../prompts/revise";
import { digest, timed, type Run } from "../stages/context";
import { RefusalError } from "../util/retry";
import { clip } from "../util/text";
import type { BalanceOp } from "./balance";
import { cannotLines, cannotMake } from "./capabilities";
import { PART_KINDS, cleanParts, wholeRequest, type AskPart } from "./asked";
import { WORLD_DIALS, canonicalMissing, dialSummary, hasDial, DIALS, readDials, type WorldDial } from "./dials";
import { guardUnsupported } from "./guard";

export const triageSchema = () =>
  S.obj({
    areas: S.arr(S.en(REVISION_AREAS), "Every area the request touches."),
    supported: S.bool("False only when the engine cannot do this at all."),
    reason: S.str("When not supported: one plain sentence to the creator saying why. Else \"\"."),
    suggestions: S.arr(S.str(), "When not supported: one to three short changes the creator could ask for instead. Else []."),
    rename: S.bool("The request renames a character, place, item, enemy or the game."),
    renames: S.arr(S.obj({
      from: S.str("The current name, exactly as the summary writes it."),
      to: S.str("The new name."),
    }), "Every rename the request asks for; [] when it renames nothing."),
    renameOnly: S.bool("True when the request does nothing but rename things."),
    concerns: S.arr(S.str(), "Ids from the summary of every thing the request is about (a character, boss, enemy, item, place, quest or mission); [] when it is about the whole game."),
    adds: S.bool("The request adds something new to the game (an enemy, item, place, mission, line of dialogue)."),
    balance: S.arr(S.obj({
      target: S.en(["game", "boss", "enemy", "region", "faction"]),
      ref: S.str("The boss, enemy, region or faction id from the summary; \"\" for the game."),
      direction: S.en(["easier", "harder"]),
      amount: S.en(["a_little", "a_lot"]),
      aspect: S.en(["strength", "speed", "power"], "speed when the request is about how fast it moves (slower is easier, faster is harder); power when it is only about how hard it hits; strength for everything else."),
    }), "One per thing to make easier or harder; [] when the request is not about difficulty."),
    dials: S.arr(S.obj({
      dial: S.en(WORLD_DIALS),
      direction: S.en(["up", "down"], "up: longer days, more dangerous nights, faster hunger, deeper cold, stricter police, falling costs more; down the opposite."),
      amount: S.en(["a_little", "a_lot"]),
    }), "World settings the request turns, only from the game's list of world settings; [] for none."),
    missing: S.arr(S.str(), "Settings the request asks to change that the game's list of world settings does not have, each in a few plain words (\"how quickly guards notice you\"); [] for none."),
    parts: S.arr(S.obj({ ask: S.str("This part in the creator's own words, short."), kind: S.en(PART_KINDS), ref: S.str("The id from the summary of the thing it is about; \"\" for none.") }), "The request split into its separate asks, at most six."),
  });
export type TriageOut = Infer<ReturnType<typeof triageSchema>>;

export interface Triage {
  areas: RevisionArea[];
  supported: boolean;
  reason: string;
  suggestions: string[];
  rename: boolean;
  /** Renames the request asks for: [current name, new name]. */
  renames: [string, string][];
  /** The request only renames things: no other change is asked for. */
  renameOnly: boolean;
  /** Ids of the things the request is about ([] for the whole game or when nothing is named). */
  concerns: string[];
  /** The request adds something new. */
  adds: boolean;
  balance: BalanceOp[];
  /** Changes the reader would have made in place of a setting the game does not have: offered to the creator, never made unasked. */
  offers?: string[];
  /** Settings the request asks to change that this game has no tier for, in plain words (dials.ts): named back, never faked. */
  missing: string[];
  /** Names the request asks a thing to take that it already has ("rename the rival boss to Silas Crane" when he is Silas Crane). */
  alreadyNamed: string[];
  /** "model" or "keywords" (the call failed). */
  by: "model" | "keywords";
  /** The provider refused the request: nothing is tried. */
  refused?: boolean;
  /** The request split into its parts (asked.ts judges each against the built change); absent or [] for none. */
  parts?: AskPart[];
}

const TRIAGE_MS = 25_000;

/** Words that make a difficulty request one about how fast things move, and words that make it about more than that. */
const SPEED_WORDS = /\b(slower|faster|slow(s|ed)? down|speed(s|ed)? up|quicker|less fast|not so fast|too fast|too slow)\b/i;
const STRENGTH_WORDS = /\b(easier|harder|weaker|stronger|tougher|less damage|more damage|health|hit points)\b/i;

export async function triage(run: Run, spec: GameSpec, request: string, earlier: string[]): Promise<Triage> {
  try {
    const out = await timed(run, "revise_triage", () =>
      run.models.json<TriageOut>({
        role: "small", label: "revise_triage", system: TRIAGE_SYSTEM, user: triageUser(request, `${digest(spec)}\n${dialSummary(spec)}`, earlier, cannotLines(spec)),
        schema: triageSchema().json, schemaName: "revise_triage", effort: "low", maxTokens: 2000, timeoutMs: run.deadline.callTimeout(TRIAGE_MS),
      }),
    );
    return normalise(out, spec, request);
  } catch (err) {
    if (err instanceof RefusalError) return { ...keywordTriage(spec, request), refused: true };
    run.log(`[revise_triage] failed, reading by keywords: ${String((err as Error).message).slice(0, 160)}`);
    run.notes.push("revision request read by keywords (the reading call failed)");
    return keywordTriage(spec, request);
  }
}

export function normalise(out: TriageOut, spec: GameSpec, request: string): Triage {
  const k = keywordTriage(spec, request);
  // "Quicker to notice me" is not about speed: the phrases of settings the game has no tier for are read out first.
  const plain = readDials(spec, request).rest;
  // A model that turned a reading down although the request only turns dials this game has: the keywords decide.
  const dialOnly = out.supported === false && k.supported && k.balance.some((o) => o.target === "world" || o.target === "faction");
  if (dialOnly) out = { ...out, supported: true, areas: [...(out.areas ?? []), ...k.areas], reason: "", suggestions: [] };
  const areas = REVISION_AREAS.filter((a) => (out.areas ?? []).includes(a));
  const balance: BalanceOp[] = (out.balance ?? []).map((b) => ({ target: b.target as BalanceOp["target"], ref: b.ref ?? "", direction: b.direction === "harder" ? "harder" : "easier", steps: b.amount === "a_lot" ? 2 : 1, ...(b.aspect === "power" ? { aspect: "power" as const } : b.aspect === "speed" || SPEED_WORDS.test(plain) && !STRENGTH_WORDS.test(plain) ? { aspect: "speed" as const } : {}) }));
  // World dials as balance operations ("up" is harder), and the keywords' dials the model left out.
  const missing = canonicalMissing([...(out.missing ?? []), ...k.missing]);
  for (const d of out.dials ?? []) {
    if (!(WORLD_DIALS as readonly string[]).includes(d.dial)) continue;
    if (!hasDial(spec, d.dial as WorldDial)) missing.push(DIALS[d.dial as WorldDial].plain);
    else if (!balance.some((o) => o.target === "world" && o.ref === d.dial)) balance.push({ target: "world", ref: d.dial, direction: d.direction === "down" ? "easier" : "harder", steps: d.amount === "a_lot" ? 2 : 1 });
  }
  // Which way a dial turns is in the creator's words: where they name a dial ("nights longer"), the words decide the
  // direction, not the model (the replay of a live request read "longer nights" as a shorter day).
  for (const o of balance) {
    const said = o.target === "world" ? k.balance.find((x) => x.target === "world" && x.ref === o.ref) : undefined;
    if (said) o.direction = said.direction;
  }
  // The model read no difficulty change at all where the words turn a dial or a faction's fighters (a gang and a boss
  // that hit harder): the words' whole reading. Otherwise only the dials and factions the model left out are added.
  const takeAll = !balance.length && k.balance.some((o) => o.target === "world" || o.target === "faction");
  for (const o of k.balance) {
    if (takeAll) {
      balance.push(o);
      continue;
    }
    if (o.target === "world" && !balance.some((x) => x.target === "world" && x.ref === o.ref)) balance.push(o);
    // A faction the model did not reach through its members' ids.
    const members = o.target === "faction" ? (spec.factions ?? []).find((f) => f.id === o.ref)?.members ?? [] : [];
    if (o.target === "faction" && !balance.some((x) => (x.target === "faction" && x.ref === o.ref) || (x.target === "enemy" && members.includes(x.ref)))) balance.push(o);
  }
  const supported = out.supported !== false;
  const renames = cleanRenames(spec, (out.renames ?? []).map((r) => [r.from ?? "", r.to ?? ""] as [string, string]));
  const t: Triage = {
    areas, supported, rename: !!out.rename || renames.length > 0, balance, by: "model",
    renames, renameOnly: !!out.renameOnly && renames.length > 0,
    concerns: uniqIds(spec, [...(out.concerns ?? []), ...k.concerns]),
    adds: !!out.adds || k.adds,
    reason: supported ? "" : clip(out.reason || "This engine can't make that change.", 200),
    suggestions: supported ? [] : (out.suggestions ?? []).map((s) => clip(s, 120)).filter(Boolean).slice(0, 3),
    missing: [...new Set(missing)],
    alreadyNamed: alreadyNamed(spec, [...(out.renames ?? []).map((r) => [r.from ?? "", r.to ?? ""] as [string, string]), ...rawRenamesIn(request)]),
    parts: cleanParts(spec, out.parts ?? []),
  };
  // A model that found nothing to touch: fall back to the keywords so a plain request is not wasted.
  if (t.supported && !t.areas.length) {
    t.areas = k.areas;
    if (!t.balance.length) t.balance = k.balance;
  }
  if (t.balance.length && !t.areas.includes("balance")) t.areas.push("balance");
  if (!t.balance.length && t.areas.includes("balance")) t.balance = k.balance;
  // A rename the model did not spell out but the words do ("rename X to Y").
  if (t.rename && !t.renames.length && k.renames.length) {
    t.renames = k.renames;
    t.renameOnly = k.renameOnly;
  }
  // "Rename the first mission to X" is a rename, not a change to the missions: when the request adds and removes
  // nothing and everything it concerns is either renamed or only re-balanced, the areas that would rebuild the
  // game are dropped and the edit is made on the stored spec.
  if (t.supported && (t.renames.length || t.alreadyNamed.length) && !t.adds && !/\b(add|remove|delete|replace|swap|cut|drop|another|more|fewer|extra|steps?|stages?|rewards?|order)\b/i.test(request)) {
    const slug = (x: string) => x.toLowerCase().replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
    const renamedIds = [...namedThings(spec), ...spec.quests.map((q) => ({ id: q.id, name: q.title }))].filter((x) => t.renames.some(([from]) => same(from, x.name)) || t.alreadyNamed.some((n) => same(n, x.name))).map((x) => x.id);
    const explained = new Set([...t.renames.map(([from]) => slug(from)), ...renamedIds, ...t.balance.map((o) => o.ref).filter(Boolean)]);
    // A new name may contain the name of something else in the game ("First Blood Money" and an item called Money).
    for (const id of namedIds(spec, t.renames.map(([, to]) => to).join(" . "))) explained.add(id);
    if (t.concerns.every((c) => explained.has(c))) {
      t.areas = t.areas.filter((a) => a === "text" || a === "balance" || a === "look");
      if (!t.areas.includes("text")) t.areas.unshift("text");
    }
  }
  // Difficulty and dials only (design review: dials are direct edits): an area that is there only because the request
  // names the enemies, places or factions it makes harder or easier, or a setting the game has no tier for, is not a
  // change to them, unless the request also adds, removes or reworks something.
  if (t.supported && (t.balance.length || t.missing.length) && !STRUCTURE.test(request)) {
    const explained = new Set(t.balance.flatMap((o) => [o.ref, ...(o.target === "faction" ? (spec.factions ?? []).find((f) => f.id === o.ref)?.members ?? [] : [])]).filter(Boolean));
    const extra: RevisionArea[] = t.areas.filter((a) => a !== "balance" && a !== "text" && a !== "look");
    if (extra.every((a) => a === "enemies" || a === "places") && t.concerns.every((c) => explained.has(c) || spec.npcs.some((n) => n.id === c) || (spec.factions ?? []).some((f) => f.id === c))) {
      t.areas = t.areas.filter((a) => !(extra as RevisionArea[]).includes(a));
      if (t.balance.length && !t.areas.includes("balance")) t.areas.push("balance");
      if (!t.balance.length) t.areas = t.areas.filter((a) => a !== "balance");
    }
  }
  // A substitute is not what was asked (a live edit, 2026-12-16: "Give me one more life per run" was answered "this
  // game has no setting for lives", then the whole game was made easier and one of the three edits spent). When the
  // request names a setting the game does not have and its own words ask for no difficulty change, the difficulty
  // operations the reader wrote are its substitute: they are not made. They are offered, in words, and the creator
  // decides. (Where the creator's words do ask for difficulty, as in "tougher and quicker to notice me", it is made.)
  if (t.missing.length && t.balance.length && !k.balance.length) {
    t.offers = [...new Set(t.balance.map((o) => offerOf(spec, o)).filter((x): x is string => !!x))];
    t.balance = [];
    t.areas = t.areas.filter((a) => a !== "balance");
  }
  // How a place looks is a look edit, not a change to the place (a live edit, 2026-12-16: "Make the caves darker and
  // more mysterious" was read as places and look, the place was rewritten, a quest step fell out, and the edit was
  // refused for changing a mission). When the words are about looks and add, remove or rework nothing, the place
  // itself is left alone and its palette and look are changed on the stored game.
  if (t.supported && LOOK_WORDS.test(request) && !STRUCTURE.test(request) && !t.balance.length && t.areas.length && t.areas.every((a) => a === "look" || a === "places" || a === "text")) {
    t.areas = t.areas.filter((a) => a !== "places");
    if (!t.areas.includes("look")) t.areas.push("look");
    t.adds = false;
  }
  // Nothing but settings the game does not have: no area is left to edit (the reader named none), so the request ends
  // as not supported with those settings named, instead of running a rewrite that has nothing to do.
  if (t.missing.length && !(out.areas ?? []).length && !t.balance.length && !t.renames.length && !t.alreadyNamed.length) t.areas = [];
  if (t.renameOnly && t.areas.some((a) => a !== "text")) t.renameOnly = false;
  // A loss when a guarded thing falls, in a game that cannot have one (revise/guard.ts): said before any rewrite.
  const guardNo = guardUnsupported(spec, request);
  if (guardNo) Object.assign(t, { supported: false, areas: [], balance: [], reason: guardNo, suggestions: [...NOT_SUPPORTED_TIPS] });
  // What the request's own words show this game cannot have (capabilities.ts): not supported, whatever the reader said,
  // so no rewrite is paid for (GitHub #266).
  const cannot = cannotMake(spec, request);
  // A request already answered as a setting the game lacks keeps that answer (substitute.test.ts); weather is turned
  // away with no stock list of other things to try (#256).
  if (cannot && !t.missing.length) Object.assign(t, { supported: false, reason: cannot.line, suggestions: cannot.id === "weather" ? [] : [...NOT_SUPPORTED_TIPS], areas: [], balance: [] });
  // A request that is turned away is offered the nearest change the engine can make, or nothing: never a stock list
  // of things that have nothing to do with it.
  return t;
}

/** A difficulty operation said as something the creator could ask for. */
function offerOf(spec: GameSpec, o: BalanceOp): string | undefined {
  const way = o.direction === "harder" ? "harder" : "easier";
  if (o.target === "game") return `Make the whole game a little ${way}.`;
  if (o.target === "world") return undefined;
  const name = [...spec.bosses, ...spec.enemies, ...spec.regions, ...(spec.factions ?? [])].find((x) => x.id === o.ref)?.name;
  return name ? `Make ${name} ${way}.` : undefined;
}

/** Words about how something looks or feels to the eye. */
const LOOK_WORDS = /\b(dark|darker|bright|brighter|gloomy|gloomier|spooky|spookier|mysterious|eerie|eerier|moody|moodier|cheerful|colou?rs?|colou?rful|palette|misty|foggy|look|looks)\b/i;

/** Words that make a request more than a difficulty change: it adds, removes or reworks things. */
const STRUCTURE = /\b(add|adds|new|remove|delete|replace|swap|another|extra|fewer|more (enemies|foes|guards|police|cops|gunmen|monsters|missions?|quests?|items?|weapons?|places?))\b/i;

/** Names a request asks a thing to take that some thing of the game already has, when no other thing is renamed to it. */
function alreadyNamed(spec: GameSpec, pairs: [string, string][]): string[] {
  const names = namedThings(spec).map((x) => x.name).concat(spec.meta.title);
  const out: string[] = [];
  for (const [f, t] of pairs) {
    const to = t.trim().replace(/^["']|["'.]$/g, "").trim();
    const has = names.find((n) => bare(n) === bare(to));
    if (!has) continue;
    // "Rename Ma Dolan to Silas Crane" renames another thing to a name in use: that is a rename, not this.
    const from = names.find((n) => bare(n) === bare(f.replace(/^["']|["']$/g, "")));
    if (from && bare(from) !== bare(has)) continue;
    if (!out.includes(has)) out.push(has);
  }
  return out;
}

/* ------------------------------------------------------------- keywords */

const AREA_WORDS: [RevisionArea, RegExp][] = [
  ["balance", /\b(easier|harder|easy|hard|difficult(y)?|tough(er)?|weaker|stronger|too (hard|easy|fast|slow)|less damage|more damage|forgiving|challenging|slower|faster|slow(s|ed)? down|speed(s|ed)? up|quicker)\b/i],
  ["text", /\b(rename|renamed|call (him|her|it|them)|name|names|named|dialog(ue)?|says?|line|lines|text|word(ing)?|goal|intro|title|reword|spelling|typo|description)\b/i],
  ["enemies", /\b(enem(y|ies)|monsters?|boss(es)?|creatures?|foes?|mobs?|minions?)\b/i],
  ["items", /\b(items?|weapons?|swords?|bows?|guns?|potions?|keys?|shops?|upgrades?|recipes?|tools?|armou?r|coins?)\b/i],
  ["missions", /\b(quests?|missions?|objectives?|tasks?|steps?|rewards?|side ?quests?)\b/i],
  ["places", /\b(regions?|districts?|levels?|areas?|places?|maps?|worlds?|biomes?|villages?|towns?|caves?|forests?|landmarks?)\b/i],
  ["look", /\b(colou?rs?|palettes?|look(s)?|music|songs?|sounds?|art|style|darker|brighter|theme|hud)\b/i],
];

const UNSUPPORTED: [RegExp, string][] = [
  [/\b(multi-?player|co-?op|online|pvp|split-?screen)\b/i, "This engine makes single-player games only, so it can't add multiplayer or online play."],
  [/\b(voice(d| acting| lines)?|spoken|narrat(ed|ion) audio)\b/i, "This engine has no recorded voices, so it can't add voice acting."],
  [/\b(3d|first[- ]person view|vr|virtual reality)\b/i, "This engine can't change the game's view to that."],
  [/\b(racing game|card game|chess|strategy game|rhythm game|turn-based|puzzle game)\b/i, "That is a different kind of game from the one this engine made, so it can't turn this game into it."],
  [/\b(physics|ragdolls?|destructible)\b/i, "This engine has no physics simulation, so it can't add physics to the game."],
  [/\b(leaderboards?|achievements?|cloud saves?|in-app purchases?|microtransactions?)\b/i, "This engine makes the game itself, not online services, so it can't add that."],
  [/\b(level editor|map editor|mod support|modding)\b/i, "This engine can't add an editor to the game. Ask for the change you want and it will be made for you."],
];

const NOT_SUPPORTED_TIPS = ["Change a name or a line of dialogue.", "Make the game easier or harder.", "Add or remove an enemy or an item."];

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (n: string) => n.trim().replace(/^the\s+/i, "").toLowerCase();

/** Every named thing of a game: id, name (or title) and, for characters, their role. */
export function namedThings(spec: GameSpec): { id: string; name: string; role?: string }[] {
  const out: { id: string; name: string; role?: string }[] = [{ id: "player", name: spec.player.name }];
  for (const t of [spec.weapons, spec.enemies, spec.bosses, spec.items, spec.upgrades, spec.regions, spec.objects, spec.vehicles ?? [], spec.factions ?? [], spec.creatures ?? [], spec.jobs ?? [], spec.properties ?? []] as { id: string; name?: string }[][]) {
    for (const x of t) if (x.name) out.push({ id: x.id, name: x.name });
  }
  for (const n of spec.npcs) out.push({ id: n.id, name: n.name, role: n.role });
  for (const r of spec.regions) for (const l of r.landmarks) out.push({ id: l.id, name: l.name });
  for (const q of spec.quests) out.push({ id: q.id, name: q.title });
  return out;
}

/** Ids of the things a request names (by name, by id, or a character by a word of their role: "the shopkeeper"). */
export function namedIds(spec: GameSpec, request: string): string[] {
  const out: string[] = [];
  for (const x of namedThings(spec)) {
    const n = bare(x.name);
    if (n.length >= 3 && new RegExp(`(?<![\\w'])${esc(n)}(?![\\w'])`, "i").test(request)) out.push(x.id);
    else if (x.id.length >= 4 && new RegExp(`\\b${esc(x.id)}\\b`).test(request)) out.push(x.id);
    else if (x.role) {
      const words = x.role.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 5 && !ROLE_NOISE.has(w));
      if (words.some((w) => new RegExp(`\\b${esc(w)}s?\\b`, "i").test(request))) out.push(x.id);
    }
  }
  return [...new Set(out)];
}
const ROLE_NOISE = new Set(["giver", "quest", "errand", "friend", "helper", "character", "person", "other"]);

/** Known ids only, without repeats (a model may write a name instead of an id). */
function uniqIds(spec: GameSpec, ids: string[]): string[] {
  const things = namedThings(spec);
  const out = new Set<string>();
  for (const raw of ids) {
    const id = raw.trim();
    const hit = things.find((x) => x.id === id) ?? things.find((x) => bare(x.name) === bare(id));
    if (hit) out.add(hit.id);
  }
  return [...out];
}

/** Renames whose current name is a name of this game, and whose new name is a different, short name. */
function cleanRenames(spec: GameSpec, pairs: [string, string][]): [string, string][] {
  const names = namedThings(spec).map((x) => x.name).concat(spec.meta.title);
  const out: [string, string][] = [];
  for (const [f, t] of pairs) {
    const from = names.find((n) => bare(n) === bare(f.replace(/^["']|["']$/g, "")));
    const to = t.trim().replace(/^["']|["'.]$/g, "").trim();
    if (from && to && to.length <= 40 && bare(to) !== bare(from) && !out.some(([a]) => a === from)) out.push([from, to]);
  }
  return out;
}

/** "rename X to Y", "call X Y", "change X's name to Y", "X should be called Y". */
export function renamesIn(spec: GameSpec, request: string): [string, string][] {
  return cleanRenames(spec, rawRenamesIn(request));
}

/** The renames a request's words spell out, before they are checked against the game's names. */
function rawRenamesIn(request: string): [string, string][] {
  const pats = [
    /\brename\s+(.+?)\s+(?:to|as|into)\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
    /\bchange\s+(.+?)(?:'s|s')\s+name\s+to\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
    /\bchange\s+the\s+name\s+of\s+(.+?)\s+to\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
    /\b(?:call|name)\s+(.+?)\s+(?:instead\s+)?["']?([A-Z][^"'.;!?,]*?)["']?(?=$|[.;!?]|\s+and\s|,|\s+instead)/g,
    /\b(.+?)\s+should\s+be\s+(?:called|named)\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
  ];
  const pairs: [string, string][] = [];
  for (const re of pats) for (const m of request.matchAll(re)) pairs.push([m[1]!.replace(/^(the\s+)?(character|boss|enemy|item|place|region|mission|quest|town|village)\s+/i, "").trim(), m[2]!.trim()]);
  return pairs;
}

/** The request read by keywords alone (the fallback when the triage call fails). */
export function keywordTriage(spec: GameSpec, request: string): Triage {
  const dials = readDials(spec, request);
  const base = { rename: false, renames: [] as [string, string][], renameOnly: false, concerns: namedIds(spec, request), adds: /\b(add|adds|new|another|more|extra|create|put in)\b/i.test(request), balance: [] as BalanceOp[], by: "keywords" as const, missing: dials.missing, alreadyNamed: alreadyNamed(spec, rawRenamesIn(request)), parts: wholeRequest(request) };
  for (const [re, reason] of UNSUPPORTED) {
    if (re.test(request)) return { ...base, areas: [], supported: false, reason, suggestions: [...NOT_SUPPORTED_TIPS] };
  }
  const guardNo = guardUnsupported(spec, request);
  if (guardNo) return { ...base, areas: [], supported: false, reason: guardNo, suggestions: [...NOT_SUPPORTED_TIPS] };
  const cannot = cannotMake(spec, request);
  if (cannot) return { ...base, areas: [], supported: false, reason: cannot.line, suggestions: cannot.id === "weather" ? [] : [...NOT_SUPPORTED_TIPS] };
  // The request without the phrases of settings the game has no tier for ("quicker to notice me" is not speed).
  const rest = dials.rest;
  const areas = AREA_WORDS.filter(([, re]) => re.test(rest)).map(([a]) => a);
  if (dials.ops.length && !areas.includes("balance")) areas.unshift("balance");
  const balance: BalanceOp[] = [...dials.ops];
  if (areas.includes("balance")) {
    // "Too easy" asks for harder.
    const easier = /\b(easier|weaker|less damage|forgiving|too hard)\b|(?<!\b(too|so|very) )\beasy\b/i.test(rest);
    const steps = /\b(much|far|a lot|way|lots|really|very)\b/i.test(rest) ? 2 : 1;
    const named = [...spec.bosses, ...spec.enemies, ...spec.regions].find((x) => new RegExp(`\\b${esc(x.name)}\\b`, "i").test(rest));
    const target: BalanceOp["target"] | undefined = named ? (spec.bosses.some((b) => b.id === named.id) ? "boss" : spec.enemies.some((e) => e.id === named.id) ? "enemy" : "region") : /\bboss\b/i.test(rest) ? "boss" : dials.ops.length ? undefined : "game";
    const speed = SPEED_WORDS.test(rest) && !STRENGTH_WORDS.test(rest);
    const power = /\bhit(s|ting)?\s+(harder|softer|hard)\b|\b(more|less) damage\b/i.test(rest);
    const slower = /\b(slower|slow(s|ed)? down|less fast|not so fast)\b/i.test(rest);
    // Only with difficulty words of its own: the dials read above are not the whole game made harder.
    if (target) {
      balance.push({ target, ref: named?.id ?? "", direction: (speed ? slower : easier) ? "easier" : "harder", steps: steps as 1 | 2, ...(speed ? { aspect: "speed" as const } : power && target !== "boss" ? { aspect: "power" as const } : {}) });
    }
    // A difficulty request that names an enemy or boss is still balance only, unless it asks for more than that.
    const only = !/\b(add|new|remove|replace|rename|more enemies|fewer enemies)\b/i.test(request);
    if (only) return { ...base, areas: balance.length ? ["balance"] : [], supported: true, reason: "", suggestions: [], balance };
  }
  // Only settings the game has no tier for: nothing else to do, and the creator is told so.
  if (dials.missing.length && !areas.length) return { ...base, areas: [], supported: true, reason: "", suggestions: [] };
  const renames = renamesIn(spec, request);
  const rename = renames.length > 0 || /\b(rename|call (him|her|it|them)|named?)\b/i.test(request);
  // Only renames: what is left of the request once its renames are taken out says nothing else.
  const unnamed = renames.length ? request.replace(/\b(rename|change|call|name|should be called|should be named|'s name|the name of|to|as|into|and|please|instead|also)\b/gi, " ").replace(/[\s,.;!?"']+/g, " ") : request;
  const left = renames.reduce((s, [f, t]) => s.replace(new RegExp(esc(bare(f)), "i"), " ").replace(new RegExp(esc(t), "i"), " "), unnamed).replace(/\b(the|a|an|character|boss|enemy|item|place|region|mission|quest|game)\b/gi, " ").trim();
  const renameOnly = renames.length > 0 && !left;
  const out: RevisionArea[] = areas.length ? areas : ["text"];
  return { ...base, areas: renameOnly ? ["text"] : out.includes("text") || !rename ? out : ["text", ...out], supported: true, reason: "", suggestions: [], rename, renames, renameOnly, balance };
}
