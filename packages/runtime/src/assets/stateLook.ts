import { Flag, type Anim, type AnimName, type EntityView, type GameSpec } from "@gen/spec";

export function isStunned(e: Pick<EntityView, "anim" | "flags">): boolean {
  return e.anim === "stun" || (e.flags & Flag.Stunned) !== 0;
}

const WALKERS: ReadonlySet<string> = new Set(["player", "enemy", "boss", "npc", "creature", "ped"]);
export function walks(kind: string): boolean {
  return WALKERS.has(kind);
}

export interface ObjectStandIn {
  narrow: number;
  shiftX: number;
  squashY: number;
  dim: number;
  lit: number;
  glow: number;
  glowAt: number;
  glowWarm: boolean;
}

const NONE: ObjectStandIn = { narrow: 1, shiftX: 0, squashY: 1, dim: 1, lit: 0, glow: 0, glowAt: 0.5, glowWarm: false };
const CONTAINER = /chest|crate|coffer|box|cache|stash/;
const PASSAGE = /door|gate/;
const LIGHT = /torch|campfire|checkpoint|altar|pylon|lamp|lantern|brazier|beacon|flame_jet|laser|beam/;
const PRESSED = /plate|button/;

export function objectStandIn(type: string, anim: Anim, has: (frame: AnimName) => boolean): ObjectStandIn | null {
  if (anim === "open" && !has("open")) {
    if (PASSAGE.test(type)) return { ...NONE, narrow: 0.3, shiftX: -0.35, dim: 0.8 };
    if (CONTAINER.test(type)) return { ...NONE, dim: 0.72, glow: 0.65, glowAt: 0.85, glowWarm: true };
    return { ...NONE, dim: 0.8, glow: 0.4, glowAt: 0.6, glowWarm: true };
  }
  if (anim === "on" && !has("on")) {
    if (PRESSED.test(type)) return { ...NONE, squashY: 0.7, lit: 0.25, glow: 0.35, glowAt: 0.2 };
    return { ...NONE, lit: 0.22, glow: 0.45, glowAt: 0.6, glowWarm: LIGHT.test(type) };
  }
  if (anim === "off" && !has("off") && LIGHT.test(type)) return { ...NONE, dim: 0.55 };
  return null;
}

export interface ItemIconRef {
  kind: "weapon" | "block" | "item";
  ref: string;
  slots: string[];
}

export function itemIconRef(spec: Pick<GameSpec, "items">, item: string): ItemIconRef {
  const it = spec.items.find((i) => i.id === item);
  const own = `item:${item}`;
  if (it?.kind === "weapon" && it.ref) return { kind: "weapon", ref: it.ref, slots: [`weapon:${it.ref}`, own] };
  if (it?.kind === "block" && it.ref) return { kind: "block", ref: it.ref, slots: [`block:${it.ref}`, own] };
  return { kind: "item", ref: item, slots: [own] };
}
