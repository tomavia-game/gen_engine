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
    balance: S.arr(S.obj({
      target: S.en(["game", "boss", "enemy", "region"]),
      ref: S.str("The boss, enemy or region id from the summary; \"\" for the game."),
      direction: S.en(["easier", "harder"]),
      amount: S.en(["a_little", "a_lot"]),
    }), "One per thing to make easier or harder; [] when the request is not about difficulty."),
  });
export type TriageOut = Infer<ReturnType<typeof triageSchema>>;

export interface Triage {
  areas: RevisionArea[];
  supported: boolean;
  reason: string;
  suggestions: string[];
  rename: boolean;
  balance: BalanceOp[];
  /** "model" or "keywords" (the call failed). */
  by: "model" | "keywords";
  /** The provider refused the request: nothing is tried. */
  refused?: boolean;
}

const TRIAGE_MS = 25_000;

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

function normalise(out: TriageOut, spec: GameSpec, request: string): Triage {
  const areas = REVISION_AREAS.filter((a) => (out.areas ?? []).includes(a));
  const balance: BalanceOp[] = (out.balance ?? []).map((b) => ({ target: b.target as BalanceOp["target"], ref: b.ref ?? "", direction: b.direction === "harder" ? "harder" : "easier", steps: b.amount === "a_lot" ? 2 : 1 }));
  const supported = out.supported !== false;
  const t: Triage = {
    areas, supported, rename: !!out.rename, balance, by: "model",
    reason: supported ? "" : clip(out.reason || "This engine can't make that change.", 200),
    suggestions: supported ? [] : (out.suggestions ?? []).map((s) => clip(s, 120)).filter(Boolean).slice(0, 3),
  };
  // A model that found nothing to touch: fall back to the keywords so a plain request is not wasted.
  if (t.supported && !t.areas.length) {
    const k = keywordTriage(spec, request);
    t.areas = k.areas;
    if (!t.balance.length) t.balance = k.balance;
  }
  if (t.balance.length && !t.areas.includes("balance")) t.areas.push("balance");
  if (!t.balance.length && t.areas.includes("balance")) t.balance = keywordTriage(spec, request).balance;
  if (!t.supported && !t.suggestions.length) t.suggestions = ["Change a name or a line of dialogue.", "Make the game easier or harder.", "Add or remove an enemy or an item."];
  return t;
}

/* ------------------------------------------------------------- keywords */

const AREA_WORDS: [RevisionArea, RegExp][] = [
  ["balance", /\b(easier|harder|easy|hard|difficult(y)?|tough(er)?|weaker|stronger|too (hard|easy)|less damage|more damage|forgiving|challenging)\b/i],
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
];

/** The request read by keywords alone (the fallback when the triage call fails). */
export function keywordTriage(spec: GameSpec, request: string): Triage {
  for (const [re, reason] of UNSUPPORTED) {
    if (re.test(request)) return { areas: [], supported: false, reason, suggestions: ["Change a name or a line of dialogue.", "Make the game easier or harder.", "Add or remove an enemy or an item."], rename: false, balance: [], by: "keywords" };
  }
  const areas = AREA_WORDS.filter(([, re]) => re.test(request)).map(([a]) => a);
  const balance: BalanceOp[] = [];
  if (areas.includes("balance")) {
    const easier = /\b(easier|easy|weaker|less damage|forgiving|too hard)\b/i.test(request);
    const steps = /\b(much|far|a lot|way|lots|really|very)\b/i.test(request) ? 2 : 1;
    const named = [...spec.bosses, ...spec.enemies, ...spec.regions].find((x) => new RegExp(`\\b${x.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(request));
    const target: BalanceOp["target"] = named ? (spec.bosses.some((b) => b.id === named.id) ? "boss" : spec.enemies.some((e) => e.id === named.id) ? "enemy" : "region") : /\bboss\b/i.test(request) ? "boss" : "game";
    balance.push({ target, ref: named?.id ?? "", direction: easier ? "easier" : "harder", steps: steps as 1 | 2 });
    // A difficulty request that names an enemy or boss is still balance only, unless it asks for more than that.
    const only = !/\b(add|new|remove|replace|rename|more enemies|fewer enemies)\b/i.test(request);
    if (only) return { areas: ["balance"], supported: true, reason: "", suggestions: [], rename: false, balance, by: "keywords" };
  }
  const rename = /\b(rename|call (him|her|it|them)|named?)\b/i.test(request);
  return { areas: areas.length ? areas : ["text"], supported: true, reason: "", suggestions: [], rename, balance, by: "keywords" };
}
