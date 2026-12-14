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
      target: S.en(["game", "boss", "enemy", "region"]),
      ref: S.str("The boss, enemy or region id from the summary; \"\" for the game."),
      direction: S.en(["easier", "harder"]),
      amount: S.en(["a_little", "a_lot"]),
      aspect: S.en(["strength", "speed"], "speed when the request is about how fast it moves (slower is easier, faster is harder); strength for everything else."),
    }), "One per thing to make easier or harder; [] when the request is not about difficulty."),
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
  /** "model" or "keywords" (the call failed). */
  by: "model" | "keywords";
  /** The provider refused the request: nothing is tried. */
  refused?: boolean;
}

const TRIAGE_MS = 25_000;

/** Words that make a difficulty request one about how fast things move, and words that make it about more than that. */
const SPEED_WORDS = /\b(slower|faster|slow(s|ed)? down|speed(s|ed)? up|quicker|less fast|not so fast|too fast|too slow)\b/i;
const STRENGTH_WORDS = /\b(easier|harder|weaker|stronger|tougher|less damage|more damage|health|hit points)\b/i;

export async function triage(run: Run, spec: GameSpec, request: string, earlier: string[]): Promise<Triage> {
  try {
    const out = await timed(run, "revise_triage", () =>
      run.models.json<TriageOut>({
        role: "small", label: "revise_triage", system: TRIAGE_SYSTEM, user: triageUser(request, digest(spec), earlier),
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
  const areas = REVISION_AREAS.filter((a) => (out.areas ?? []).includes(a));
  const balance: BalanceOp[] = (out.balance ?? []).map((b) => ({ target: b.target as BalanceOp["target"], ref: b.ref ?? "", direction: b.direction === "harder" ? "harder" : "easier", steps: b.amount === "a_lot" ? 2 : 1, ...(b.aspect === "speed" || SPEED_WORDS.test(request) && !STRENGTH_WORDS.test(request) ? { aspect: "speed" as const } : {}) }));
  const supported = out.supported !== false;
  const k = keywordTriage(spec, request);
  const renames = cleanRenames(spec, (out.renames ?? []).map((r) => [r.from ?? "", r.to ?? ""] as [string, string]));
  const t: Triage = {
    areas, supported, rename: !!out.rename || renames.length > 0, balance, by: "model",
    renames, renameOnly: !!out.renameOnly && renames.length > 0,
    concerns: uniqIds(spec, [...(out.concerns ?? []), ...k.concerns]),
    adds: !!out.adds || k.adds,
    reason: supported ? "" : clip(out.reason || "This engine can't make that change.", 200),
    suggestions: supported ? [] : (out.suggestions ?? []).map((s) => clip(s, 120)).filter(Boolean).slice(0, 3),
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
  if (t.supported && t.renames.length && !t.adds && !/\b(add|remove|delete|replace|swap|cut|drop|another|more|fewer|extra|steps?|stages?|rewards?|order)\b/i.test(request)) {
    const slug = (x: string) => x.toLowerCase().replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
    const renamedIds = [...namedThings(spec), ...spec.quests.map((q) => ({ id: q.id, name: q.title }))].filter((x) => t.renames.some(([from]) => same(from, x.name))).map((x) => x.id);
    const explained = new Set([...t.renames.map(([from]) => slug(from)), ...renamedIds, ...t.balance.map((o) => o.ref).filter(Boolean)]);
    // A new name may contain the name of something else in the game ("First Blood Money" and an item called Money).
    for (const id of namedIds(spec, t.renames.map(([, to]) => to).join(" . "))) explained.add(id);
    if (t.concerns.every((c) => explained.has(c))) {
      t.areas = t.areas.filter((a) => a === "text" || a === "balance" || a === "look");
      if (!t.areas.includes("text")) t.areas.unshift("text");
    }
  }
  if (t.renameOnly && t.areas.some((a) => a !== "text")) t.renameOnly = false;
  if (!t.supported && !t.suggestions.length) t.suggestions = ["Change a name or a line of dialogue.", "Make the game easier or harder.", "Add or remove an enemy or an item."];
  return t;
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
  const pats = [
    /\brename\s+(.+?)\s+(?:to|as|into)\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
    /\bchange\s+(.+?)(?:'s|s')\s+name\s+to\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
    /\bchange\s+the\s+name\s+of\s+(.+?)\s+to\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
    /\b(?:call|name)\s+(.+?)\s+(?:instead\s+)?["']?([A-Z][^"'.;!?,]*?)["']?(?=$|[.;!?]|\s+and\s|,|\s+instead)/g,
    /\b(.+?)\s+should\s+be\s+(?:called|named)\s+(.+?)(?=$|[.;!?]|\s+and\s|,)/gi,
  ];
  const pairs: [string, string][] = [];
  for (const re of pats) for (const m of request.matchAll(re)) pairs.push([m[1]!.replace(/^(the\s+)?(character|boss|enemy|item|place|region|mission|quest|town|village)\s+/i, "").trim(), m[2]!.trim()]);
  return cleanRenames(spec, pairs);
}

/** The request read by keywords alone (the fallback when the triage call fails). */
export function keywordTriage(spec: GameSpec, request: string): Triage {
  const base = { rename: false, renames: [] as [string, string][], renameOnly: false, concerns: namedIds(spec, request), adds: /\b(add|adds|new|another|more|extra|create|put in)\b/i.test(request), balance: [] as BalanceOp[], by: "keywords" as const };
  for (const [re, reason] of UNSUPPORTED) {
    if (re.test(request)) return { ...base, areas: [], supported: false, reason, suggestions: [...NOT_SUPPORTED_TIPS] };
  }
  const areas = AREA_WORDS.filter(([, re]) => re.test(request)).map(([a]) => a);
  const balance: BalanceOp[] = [];
  if (areas.includes("balance")) {
    const easier = /\b(easier|easy|weaker|less damage|forgiving|too hard)\b/i.test(request);
    const steps = /\b(much|far|a lot|way|lots|really|very)\b/i.test(request) ? 2 : 1;
    const named = [...spec.bosses, ...spec.enemies, ...spec.regions].find((x) => new RegExp(`\\b${esc(x.name)}\\b`, "i").test(request));
    const target: BalanceOp["target"] = named ? (spec.bosses.some((b) => b.id === named.id) ? "boss" : spec.enemies.some((e) => e.id === named.id) ? "enemy" : "region") : /\bboss\b/i.test(request) ? "boss" : "game";
    const speed = SPEED_WORDS.test(request) && !STRENGTH_WORDS.test(request);
    const slower = /\b(slower|slow(s|ed)? down|less fast|not so fast)\b/i.test(request);
    balance.push({ target, ref: named?.id ?? "", direction: (speed ? slower : easier) ? "easier" : "harder", steps: steps as 1 | 2, ...(speed ? { aspect: "speed" as const } : {}) });
    // A difficulty request that names an enemy or boss is still balance only, unless it asks for more than that.
    const only = !/\b(add|new|remove|replace|rename|more enemies|fewer enemies)\b/i.test(request);
    if (only) return { ...base, areas: ["balance"], supported: true, reason: "", suggestions: [], balance };
  }
  const renames = renamesIn(spec, request);
  const rename = renames.length > 0 || /\b(rename|call (him|her|it|them)|named?)\b/i.test(request);
  // Only renames: what is left of the request once its renames are taken out says nothing else.
  const rest = renames.length ? request.replace(/\b(rename|change|call|name|should be called|should be named|'s name|the name of|to|as|into|and|please|instead|also)\b/gi, " ").replace(/[\s,.;!?"']+/g, " ") : request;
  const left = renames.reduce((s, [f, t]) => s.replace(new RegExp(esc(bare(f)), "i"), " ").replace(new RegExp(esc(t), "i"), " "), rest).replace(/\b(the|a|an|character|boss|enemy|item|place|region|mission|quest|game)\b/gi, " ").trim();
  const renameOnly = renames.length > 0 && !left;
  const out: RevisionArea[] = areas.length ? areas : ["text"];
  return { ...base, areas: renameOnly ? ["text"] : out.includes("text") || !rename ? out : ["text", ...out], supported: true, reason: "", suggestions: [], rename, renames, renameOnly, balance };
}
