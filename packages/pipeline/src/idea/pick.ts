import {
  ART_FAMILIES, SHAPES, signatureFits, type ArtFamily, type GameFingerprint, type PowerId, type PowerUse, type ShapeId, type SubstanceId, type View,
} from "@gen/spec";
import { fittingUse, sameness } from "@gen/design";
import type { ReadyVocab } from "@gen/verify";
import { hash } from "../util/text";
import { hasPower, type Concept } from "./concept";

export interface PickContext {
  view: View;
  open: boolean;
  ready: ReadyVocab;
  recent: readonly GameFingerprint[];
  peaceful: boolean;
  cute: boolean;
  look?: ArtFamily | undefined;
  seed: number;
}

export interface ScoredConcept {
  concept: Concept;
  score: number;
  nearest: number;
  faults: string[];
}

const FIGHTS = new Set(["defeat", "clear", "chase", "survive", "defend"]);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function settleConcept(raw: Concept, ctx: PickContext): { concept: Concept; faults: string[] } {
  const c: Concept = structuredClone(raw);
  const faults: string[] = [];
  const p = c.power;
  if (hasPower(c)) {
    const power = p.id as PowerId;
    const substance = power === "pour" && ctx.ready.substances.includes(p.substance as SubstanceId) ? (p.substance as SubstanceId) : undefined;
    const use = fittingUse(power, p.use, ctx.view, substance);
    if (!ctx.ready.powers.includes(power) || !use || (power === "pour" && !substance)) {
      faults.push("power");
      p.id = "none";
    } else {
      if (!signatureFits({ power, use: p.use as PowerUse, ...(substance ? { substance } : {}) }, ctx.view)) faults.push("use");
      p.use = use;
      if (power !== "pour") p.substance = "none";
    }
  } else if (ctx.ready.powers.length) faults.push("no power");
  if (!ctx.ready.shapes.includes(c.shape as ShapeId)) {
    if (c.shape !== "journey") faults.push("shape");
    c.shape = "journey";
  }
  if (ctx.peaceful) {
    if (c.boss || p.finale === "duel" || p.finale === "siege" || c.shape === "hold" || c.steps.some((s) => FIGHTS.has(s))) faults.push("fighting");
    c.boss = "";
    if (p.finale === "duel" || p.finale === "siege") p.finale = "mastery";
    if (c.shape === "hold") c.shape = "journey";
    c.steps = c.steps.filter((s) => !FIGHTS.has(s));
  }
  if (!ctx.ready.endings && !ctx.open) c.endings = c.endings.slice(-1);
  if (!ctx.ready.scars) c.changes = [];
  if (!Object.hasOwn(SHAPES, c.shape)) c.shape = "journey";
  if (ctx.look) c.look.family = ctx.look;
  else if (c.look.family === "storybook" && !ctx.cute) {
    faults.push("look");
    c.look.family = "ink";
  } else if (!Object.hasOwn(ART_FAMILIES, c.look.family)) c.look.family = "ink";
  c.steps = c.steps.filter((s, i) => i === 0 || s !== c.steps[i - 1]);
  return { concept: c, faults };
}

export function conceptFingerprint(c: Concept, view: View, open: boolean): GameFingerprint {
  const p = c.power;
  const power = hasPower(c);
  const last = c.steps[c.steps.length - 1] ?? "";
  return {
    v: 1, view, open,
    signature: power ? [p.id, p.id === "pour" ? p.substance : "", p.use].filter(Boolean).join(":") : "",
    terms: power ? [p.limit, p.price] : [],
    shape: c.shape, verbs: c.steps, opening: c.steps[0] ?? "", ending: power ? `${p.finale}:${last}` : last, endings: Math.max(1, c.endings.length),
    bosses: [], layouts: [], graph: "", lasting: c.changes.map((x) => `scar:${x.kind}`), spoken: 0,
    art: c.look.family as ArtFamily, hud: [c.screen.motif, c.screen.gauge, c.screen.place, c.screen.face].join(":"),
  };
}

const known = (f: GameFingerprint): GameFingerprint => ({ ...f, bosses: [], layouts: [], graph: "" });

const FAULT_COST: Record<string, number> = { power: 0.5, "no power": 0.35, use: 0.05, shape: 0.2, fighting: 0.4, look: 0.1 };

export function scoreConcept(raw: Concept, ctx: PickContext): ScoredConcept {
  const { concept, faults } = settleConcept(raw, ctx);
  const print = conceptFingerprint(concept, ctx.view, ctx.open);
  const nearest = ctx.recent.length ? Math.max(...ctx.recent.map((r) => sameness(print, known(r)))) : 0;
  let score = 1 - nearest * 0.6;
  for (const f of faults) score -= FAULT_COST[f] ?? 0.1;
  if (concept.shape !== "journey") score += 0.1;
  if (concept.endings.length > 1) score += 0.05;
  if (concept.changes.length) score += 0.05;
  if (new Set(concept.steps).size >= Math.min(4, concept.steps.length)) score += 0.1;
  if (concept.steps[0] === "talk") score -= 0.05;
  if (concept.boss && concept.power.finale !== "duel") score -= 0.05;
  if (words(concept.surprise) < 5 || words(concept.onlyHere) < 5) score -= 0.15;
  return { concept, score: Math.round(score * 1000) / 1000, nearest, faults };
}

export function pickConcept(concepts: readonly Concept[], ctx: PickContext): { picked: ScoredConcept; all: ScoredConcept[] } | null {
  const all = concepts.map((c) => scoreConcept(c, ctx));
  if (!all.length) return null;
  const order = [...all].sort((a, b) => b.score - a.score || hash(`${ctx.seed}|${a.concept.name}`) - hash(`${ctx.seed}|${b.concept.name}`));
  return { picked: order[0]!, all };
}
