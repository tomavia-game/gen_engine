/**
 * A request to lose the game when a guarded thing falls (issue #199, with #69): "Let the beetles attack the
 * pumpkins, and I lose if all the pumpkins are smashed." The engine can make it in a regional game with waves:
 * a `defend` stage of the main quest on a pylon in the wave region (the wave attackers go for it, the arena stands
 * it in the fight, generator version 2) and a rule that loses the game when it falls during that stage
 * (compile/guard.ts guardPylons). The live edit of the study wrote text only and promised a loss the game did not
 * have; the truth gate now refuses that (truth.ts), and this file makes what was asked.
 *
 * - `asksGuardedLoss`: the request's own words ask for a loss when a thing falls.
 * - `guardUnsupported`: the reader's answer before any rewrite when this game cannot have that at all (an open
 *   world, no waves, no main quest that holds out against them).
 * - `wantsGuard`: whether this revision applies the guard to every build (`Sections.guard`, stages/repair.ts
 *   build), so the bots prove the game with the rule. Only when the stored game defended no object: then the
 *   edit adds the first defend stage, and the game takes generator version 2 with it (its levels are new and
 *   proven again; run.ts lets `meta.gen` move in exactly that case).
 * - `applyGuard`: the build hook: the stage and the rule, and each line that promises a loss (about the pylons, or
 *   any such line when the rule is the game's only way to lose) said as the rule is ("You lose if the Garden
 *   Pumpkin 1 falls while you defend it."): one pumpkin is defended, so "all the pumpkins" would not be true.
 *   We defend the first pylon only; a rule for "all of them fall" is not made, since only a defended pylon is
 *   stood in the fight and attacked, so the others would never fall and the loss would never come.
 * - `guardLines`: the change list's line in a creator's words.
 */
import type { GameSpec } from "@gen/spec";
import { guardPylons } from "../compile/guard";
import { setText } from "../text/keys";
import { collectText } from "@gen/verify";

/** Words that end the game (not "lose a heart", "lose 5 coins", "lose the mission"). */
const LOSS_WORDS = /\b(?:i|we|you|the player)\s+(?:should\s+|will\s+|would\s+|'ll\s+|can\s+)?lose(?=\s+(?:if|when|once|unless|as soon as|the (?:game|run|night))\b|\s*[.!,;]|\s*$)|\bgame over\b|\b(?:game|run|night|day|battle) (?:is|would be|will be) (?:lost|over)\b|\blose the (?:game|run|night)\b/i;
/** Words of a thing falling or being guarded. */
const FALL_WORDS = /\b(?:smash(?:ed|es)?|destroy(?:ed|s)?|break(?:s)?|broken|fall(?:s|en)?|fell|wreck(?:ed|s)?|burn(?:s|ed|t)? down|eaten|guard|defend|protect|keep\b[^.]{0,40}\bsafe)\b/i;

/** The request asks that the game be lost when a thing falls. */
export function asksGuardedLoss(request: string): boolean {
  return LOSS_WORDS.test(request) && FALL_WORDS.test(request);
}

const waveRegions = (spec: GameSpec) => spec.regions.filter((r) => r.waves && r.enemies.length);
const holdsWaves = (spec: GameSpec) => spec.quests.some((q) => q.main && q.stages.some((s) => s.objective.type === "survive"));

/** Why this game cannot be lost when a guarded thing falls, in a creator's words; undefined when it can. */
export function guardUnsupported(spec: GameSpec, request: string): string | undefined {
  if (!asksGuardedLoss(request)) return undefined;
  if (spec.open) return "In an open world the whole game can't be lost when something you guard falls. Your game is unchanged.";
  if (!waveRegions(spec).length || !holdsWaves(spec)) return "Losing the game when something you guard falls needs a place where waves of enemies attack it, and this game has none. Your game is unchanged.";
  return undefined;
}

/**
 * Whether this revision makes every build guard a pylon: the request asks for it and the stored game has no such
 * lose rule yet. A game whose side quest already defends a pylon (Straw Sentinel version 3, the game round B's
 * request was sent to) counts: its fall only restarts that step, which is not what was asked.
 */
export function wantsGuard(stored: GameSpec, request: string): boolean {
  return !stored.open && asksGuardedLoss(request) && !guardRule(stored) && waveRegions(stored).length > 0 && holdsWaves(stored);
}

/** Words that say the game is lost (as truth.ts reads them), sentence by sentence. */
const LOSE_SENTENCE = /\byou(?:'ll| will)? lose(?=\s+(?:if|when|once|unless|the (?:game|night|run|day|battle))\b|\s*[.!,])|\b(?:game|night|run|battle|day|all) is lost\b|\bgame over\b/i;

/** The lose rule guardPylons wrote, and its pylon. */
function guardRule(spec: GameSpec): { rule: GameSpec["rules"][number]; pylon: GameSpec["objects"][number] } | undefined {
  for (const rule of spec.rules) {
    if (rule.on !== "object_destroyed" || !rule.do.some((a) => a.do === "lose")) continue;
    const pylon = spec.objects.find((o) => o.id === rule.ref && o.type === "pylon");
    if (pylon && rule.if.some((c) => c.test === "flag" && c.ref === `guarding_${pylon.id}`)) return { rule, pylon };
  }
  return undefined;
}

const the = (name: string) => (/^the /i.test(name) ? name : `the ${name}`);

/** The rule in one sentence, as the game and the change list say it. */
function ruleSentence(spec: GameSpec): string | undefined {
  const g = guardRule(spec);
  return g ? `You lose if ${the(g.pylon.name)} falls while you defend it.` : undefined;
}

/**
 * The build hook of a revision that asked for the loss: the defend stage and the lose rule (guardPylons, asked), then
 * every sentence of the player's text that promises a loss when a pylon or "all" of them fall, said as the rule is.
 * Idempotent; returns guardPylons' lines.
 */
export function applyGuard(spec: GameSpec): string[] {
  const lines = guardPylons(spec, () => {}, { asked: true });
  const said = ruleSentence(spec);
  const g = guardRule(spec);
  if (!said || !g) return lines;
  const heads = [...new Set(spec.objects.filter((o) => o.type === "pylon").map((o) => o.name.replace(/\s+\d+$/, "").trim().split(/\s+/).pop()!.toLowerCase()))].filter((h) => h.length >= 3);
  // Where the rule is the game's only way to lose, every line that says the game is lost is about it.
  const only = spec.lose.death === "respawn" && !spec.lose.timeLimit && spec.rules.every((r) => r === g.rule || !r.do.some((x) => x.do === "lose"));
  const aboutThem = (s: string) => only || /\ball\b/i.test(s) || heads.some((h) => new RegExp(`\\b${h.replace(/[^a-z0-9]/g, "")}`, "i").test(s));
  for (const t of collectText(spec)) {
    // The losing message and the rule's own line say what happened, not the rule.
    if (!t.text || t.path === "lose.text" || /^rules\[/.test(t.path)) continue;
    const parts = t.text.split(/(?<=[.!?])\s+/);
    let changed = false;
    const out = parts.map((p) => {
      if (!LOSE_SENTENCE.test(p) || !aboutThem(p) || p.trim() === said) return p;
      changed = true;
      return said;
    });
    if (changed) setText(spec, t.path, [...new Set(out)].join(" "));
  }
  return lines;
}

/** The change list's line for the rule, when the edited game has it and the stored game did not. */
export function guardLines(stored: GameSpec, edited: GameSpec): string[] {
  if (guardRule(stored)) return [];
  const g = guardRule(edited);
  if (!g) return [];
  const region = edited.regions.find((r) => r.id === g.pylon.region);
  const name = the(g.pylon.name);
  return [`You now lose if ${name} falls while you defend it${region ? ` in ${the(region.name)}` : ""}: the enemies of the waves go for it.`];
}

/** What the creator reads when the bots could not prove the game with the rule (issue #199, outcome b). */
export const GUARD_UNPROVEN = "Our test player cannot yet play a game that is lost when the thing you guard falls, so we did not make the change. Your game is unchanged.";
