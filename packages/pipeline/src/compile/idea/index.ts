import { ACTIONS, shapeFlags, type GameSpec, type Quest } from "@gen/spec";
import type { IdeaParts } from "../../idea/parts";
import type { Ctx } from "../logic";
import { isIn } from "../view";
import { endingsOf, judgeCase } from "./endings";
import { finaleFlags, finalesFor } from "./finales";
import { attachScars, memoryOf, registerScars, scarsOf, settlePeople } from "./living";
import { artOf } from "./look";
import { oneEndingList, openMain, settleOpenShape, tieMoments } from "./open";
import { plainQuest, savedFlags, shapeQuest } from "./quest";
import { keepIdeaRefs, keepShape } from "./refs";
import { leaveEndingToEngine } from "./rules";
import { settleShape } from "./settle";
import { shapeOf } from "./shape";
import { signatureOf } from "./signature";
import type { Fix, IdeaFields, IdeaSection, IdeaWorld } from "./types";

export { keepIdeaRefs } from "./refs";
export { finaleQuests } from "./finales";
export { madeHud } from "./look";
export { choicesFirst } from "./starts";
export { dropSilentRules } from "./rules";
export type { IdeaFields, IdeaSection } from "./types";

export const bossless = (idea: IdeaSection | null | undefined): boolean => !!idea?.concept && !idea.concept.boss.trim();

export function openIdea(idea: IdeaSection | null | undefined, ctx: Ctx): void {
  if (idea) registerScars(idea.concept, idea.parts ?? {}, idea.fields?.scars, ctx);
}

export function buildIdea(idea: IdeaSection, w: IdeaWorld, ctx: Ctx, fix: Fix): IdeaFields {
  const main = openMain(w) ?? w.quests.find((q) => q.main);
  if (idea.fields) return rebuildIdea(idea.fields, main, w, ctx, fix);
  const c = idea.concept;
  if (!c) return {};
  const parts: IdeaParts = idea.parts ?? {};
  const art = artOf(c);
  const signature = signatureOf(c, parts, w, ctx, w.meta.view, fix);
  w.shape = shapeOf(c, parts, w, ctx, fix);
  settleOpenShape(w, fix);
  const memory = memoryOf(parts, w, ctx);
  const scars = parts.scars && isIn(ACTIONS, "scar") ? scarsOf(c, parts, ctx, fix) : undefined;
  tieMoments(w, fix);
  settleShape(w, ctx.flagsSet, false, fix);
  shapeQuest(main, w, parts, fix);
  knowFlags(w, ctx);
  const deciders = { flags: ctx.flagsSet, power: !!signature, scars: new Set((scars ?? []).map((s) => s.id)), memory: new Set(Object.keys(memory ?? {})), settled: false };
  if (!w.open) finalesFor(parts, w, deciders, ctx, fix);
  knowFlags(w, ctx);
  const endings = parts.endings ? endingsOf(c, parts, w, deciders, ctx, fix) : undefined;
  return {
    ...(signature ? { signature } : {}), shape: w.shape, ...(endings ? { endings } : {}), ...(scars ? { scars } : {}), ...(memory ? { memory } : {}), guidance: "goal", art,
  };
}

function rebuildIdea(f: IdeaFields, main: Quest | undefined, w: IdeaWorld, ctx: Ctx, fix: Fix): IdeaFields {
  if (!f.shape || f.shape.kind === "journey") return f;
  const kept = keepShape(structuredClone(f.shape), w);
  w.shape = kept ?? { kind: "journey" };
  if (kept) {
    settleOpenShape(w, fix);
    tieMoments(w, fix);
    knowFlags(w, ctx);
    settleShape(w, ctx.flagsSet, true, fix);
    shapeQuest(main, w, null, fix);
  } else {
    plainQuest(w, f.shape);
    fix(`shape: the ${f.shape.kind} lost a place or a person it needs; the game is a journey`);
  }
  return { ...f, shape: w.shape };
}

function knowFlags(w: IdeaWorld, ctx: Ctx): void {
  for (const flag of [...shapeFlags(w), ...finaleFlags(w)]) ctx.flagsSet.add(flag);
}

export function attachIdea(spec: GameSpec, f: IdeaFields, final: boolean, fix: Fix): void {
  if (f.signature) spec.signature = structuredClone(f.signature);
  if (f.shape) spec.shape = structuredClone(f.shape);
  if (f.endings) spec.endings = structuredClone(f.endings);
  if (f.scars) spec.scars = structuredClone(f.scars);
  if (f.guidance) spec.meta.guidance = f.guidance;
  if (f.art) spec.look.art = structuredClone(f.art);
  for (const n of spec.npcs) if (f.memory?.[n.id]) n.memory = structuredClone(f.memory[n.id]!);
  if (f.guidance) oneEndingList(spec, fix);
  leaveEndingToEngine(spec, fix);
  keepIdeaRefs(spec, fix, final);
  judgeCase(spec, fix);
  if (!final) return;
  attachScars(spec, fix);
  if (!spec.open) savedFlags(spec, fix);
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
