import type { GameSpec } from "@gen/spec";
import { guardPylons } from "../compile/guard";
import { setText } from "../text/keys";
import { collectText } from "@gen/verify";

const LOSS_WORDS = /\b(?:i|we|you|the player)\s+(?:should\s+|will\s+|would\s+|'ll\s+|can\s+)?lose(?=\s+(?:if|when|once|unless|as soon as|the (?:game|run|night))\b|\s*[.!,;]|\s*$)|\bgame over\b|\b(?:game|run|night|day|battle) (?:is|would be|will be) (?:lost|over)\b|\blose the (?:game|run|night)\b/i;
const FALL_WORDS = /\b(?:smash(?:ed|es)?|destroy(?:ed|s)?|break(?:s)?|broken|fall(?:s|en)?|fell|wreck(?:ed|s)?|burn(?:s|ed|t)? down|eaten|guard|defend|protect|keep\b[^.]{0,40}\bsafe)\b/i;

export function asksGuardedLoss(request: string): boolean {
  return LOSS_WORDS.test(request) && FALL_WORDS.test(request);
}

const waveRegions = (spec: GameSpec) => spec.regions.filter((r) => r.waves && r.enemies.length);
const holdsWaves = (spec: GameSpec) => spec.quests.some((q) => q.main && q.stages.some((s) => s.objective.type === "survive"));

export function guardUnsupported(spec: GameSpec, request: string): string | undefined {
  if (!asksGuardedLoss(request)) return undefined;
  if (spec.open) return "In an open world the whole game can't be lost when something you guard falls. Your game is unchanged.";
  if (!waveRegions(spec).length || !holdsWaves(spec)) return "Losing the game when something you guard falls needs a place where waves of enemies attack it, and this game has none. Your game is unchanged.";
  return undefined;
}

export function wantsGuard(stored: GameSpec, request: string): boolean {
  return !stored.open && asksGuardedLoss(request) && !guardRule(stored) && waveRegions(stored).length > 0 && holdsWaves(stored);
}

const LOSE_SENTENCE = /\byou(?:'ll| will)? lose(?=\s+(?:if|when|once|unless|the (?:game|night|run|day|battle))\b|\s*[.!,])|\b(?:game|night|run|battle|day|all) is lost\b|\bgame over\b/i;

function guardRule(spec: GameSpec): { rule: GameSpec["rules"][number]; pylon: GameSpec["objects"][number] } | undefined {
  for (const rule of spec.rules) {
    if (rule.on !== "object_destroyed" || !rule.do.some((a) => a.do === "lose")) continue;
    const pylon = spec.objects.find((o) => o.id === rule.ref && o.type === "pylon");
    if (pylon && rule.if.some((c) => c.test === "flag" && c.ref === `guarding_${pylon.id}`)) return { rule, pylon };
  }
  return undefined;
}

const the = (name: string) => (/^the /i.test(name) ? name : `the ${name}`);

function ruleSentence(spec: GameSpec): string | undefined {
  const g = guardRule(spec);
  return g ? `You lose if ${the(g.pylon.name)} falls while you defend it.` : undefined;
}

export function applyGuard(spec: GameSpec): string[] {
  const lines = guardPylons(spec, () => {}, { asked: true });
  const said = ruleSentence(spec);
  const g = guardRule(spec);
  if (!said || !g) return lines;
  const heads = [...new Set(spec.objects.filter((o) => o.type === "pylon").map((o) => o.name.replace(/\s+\d+$/, "").trim().split(/\s+/).pop()!.toLowerCase()))].filter((h) => h.length >= 3);
  const only = spec.lose.death === "respawn" && !spec.lose.timeLimit && spec.rules.every((r) => r === g.rule || !r.do.some((x) => x.do === "lose"));
  const aboutThem = (s: string) => only || /\ball\b/i.test(s) || heads.some((h) => new RegExp(`\\b${h.replace(/[^a-z0-9]/g, "")}`, "i").test(s));
  for (const t of collectText(spec)) {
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

export function guardLines(stored: GameSpec, edited: GameSpec): string[] {
  if (guardRule(stored)) return [];
  const g = guardRule(edited);
  if (!g) return [];
  const region = edited.regions.find((r) => r.id === g.pylon.region);
  const name = the(g.pylon.name);
  return [`You now lose if ${name} falls while you defend it${region ? ` in ${the(region.name)}` : ""}: the enemies of the waves go for it.`];
}

export const GUARD_UNPROVEN = "Our test player cannot yet play a game that is lost when the thing you guard falls, so we did not make the change. Your game is unchanged.";
