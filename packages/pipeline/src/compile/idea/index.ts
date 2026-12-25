import { ACTIONS, type GameSpec, type View } from "@gen/spec";
import type { IdeaParts } from "../../idea/parts";
import type { Ctx } from "../logic";
import { isIn } from "../view";
import { endingsOf } from "./endings";
import { late } from "./late";
import { attachScars, memoryOf, registerScars, scarsOf, settlePeople } from "./living";
import { artOf } from "./look";
import { savedFlags, shapeQuest } from "./quest";
import { keepIdeaRefs } from "./refs";
import { leaveEndingToEngine } from "./rules";
import { shapeOf } from "./shape";
import { signatureOf } from "./signature";
import type { Fix, IdeaFields, IdeaSection, IdeaWorld } from "./types";

export { keepIdeaRefs } from "./refs";
export { madeHud } from "./look";
export { choicesFirst } from "./starts";
export { dropSilentRules } from "./rules";
export type { IdeaFields, IdeaSection } from "./types";

export const bossless = (idea: IdeaSection | null | undefined): boolean => !!idea?.concept && !idea.concept.boss.trim();

export function openIdea(idea: IdeaSection | null | undefined, ctx: Ctx): void {
  if (idea) registerScars(idea.concept, idea.parts ?? {}, idea.fields?.scars, ctx);
}

export function buildIdea(idea: IdeaSection, w: IdeaWorld, ctx: Ctx, o: { view: View; open: boolean }, fix: Fix): IdeaFields {
  const main = w.quests.find((q) => q.main);
  if (idea.fields) {
    if (main && late.applyShape) shapeQuest(idea.fields.shape, main, w, o.view, fix);
    return withFlags(idea.fields, ctx);
  }
  const c = idea.concept;
  if (!c) return {};
  const parts: IdeaParts = idea.parts ?? {};
  const art = artOf(c);
  if (o.open) return { art };
  const signature = signatureOf(c, parts, w, ctx, o.view, fix);
  const shape = shapeOf(c, parts, w, ctx, fix);
  const memory = memoryOf(parts, w, ctx);
  const scars = parts.scars && isIn(ACTIONS, "scar") ? scarsOf(c, parts, ctx, fix) : undefined;
  if (main) shapeQuest(shape, main, w, o.view, fix);
  const endings = parts.endings ? endingsOf(c, parts, { shape, power: !!signature, scars: (scars ?? []).map((s) => s.id), memory: Object.keys(memory ?? {}) }, w, ctx, fix) : undefined;
  return withFlags({
    ...(signature ? { signature } : {}), ...(shape ? { shape } : {}), ...(endings ? { endings } : {}), ...(scars ? { scars } : {}), ...(memory ? { memory } : {}), guidance: "goal", art,
  }, ctx);
}

function withFlags(f: IdeaFields, ctx: Ctx): IdeaFields {
  if (f.shape) for (const flag of late.shapeFlags?.({ shape: f.shape }) ?? []) ctx.flagsSet.add(flag);
  return f;
}

export function attachIdea(spec: GameSpec, f: IdeaFields, final: boolean, fix: Fix): void {
  if (f.signature) spec.signature = structuredClone(f.signature);
  if (f.shape) spec.shape = structuredClone(f.shape);
  if (f.endings) spec.endings = structuredClone(f.endings);
  if (f.scars) spec.scars = structuredClone(f.scars);
  if (f.guidance) spec.meta.guidance = f.guidance;
  if (f.art) spec.look.art = structuredClone(f.art);
  for (const n of spec.npcs) if (f.memory?.[n.id]) n.memory = structuredClone(f.memory[n.id]!);
  leaveEndingToEngine(spec, fix);
  keepIdeaRefs(spec, fix);
  if (!final) return;
  attachScars(spec, fix);
  savedFlags(spec, fix);
  settlePeople(spec, fix);
}

export function ideaOf(spec: GameSpec): IdeaSection | undefined {
  const memory = Object.fromEntries(spec.npcs.filter((n) => n.memory).map((n) => [n.id, n.memory!]));
  const f: IdeaFields = {
    ...(spec.signature ? { signature: spec.signature } : {}), ...(spec.shape ? { shape: spec.shape } : {}), ...(spec.endings ? { endings: spec.endings } : {}), ...(spec.scars ? { scars: spec.scars } : {}),
    ...(Object.keys(memory).length ? { memory } : {}), ...(spec.meta.guidance ? { guidance: spec.meta.guidance } : {}), ...(spec.look.art ? { art: spec.look.art } : {}),
  };
  return Object.keys(f).length ? { fields: structuredClone(f) } : undefined;
}
