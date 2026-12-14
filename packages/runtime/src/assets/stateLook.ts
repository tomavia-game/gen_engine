/**
 * How the renderers stand in for an entity state the art does not carry (stream B, VISUAL_STATES
 * in @gen/spec). Pure: both regional renderers (render2d/entities.ts, render3d/entities.ts) and
 * the open worlds that share them read these, so a state looks alike in every view.
 */
import { Flag, type Anim, type AnimName, type EntityView, type GameSpec } from "@gen/spec";

/**
 * The stunned wobble. Enemies and bosses carry `anim: "stun"`; the player only carries
 * `Flag.Stunned` (its anim stays hurt, idle or move while it cannot act), so both count.
 */
export function isStunned(e: Pick<EntityView, "anim" | "flags">): boolean {
  return e.anim === "stun" || (e.flags & Flag.Stunned) !== 0;
}

/** Kinds whose bodies walk: the walk cycle (frames or a bob and lean) advances while they move. Animals and passers-by included. */
const WALKERS: ReadonlySet<string> = new Set(["player", "enemy", "boss", "npc", "creature", "ped"]);
export function walks(kind: string): boolean {
  return WALKERS.has(kind);
}

/**
 * A drawn stand-in for an object state whose frame the art lacks. Multipliers and offsets on
 * the body as the renderer already draws it; `null` when the art carries the state or the
 * base picture already is it (a shut chest or door, a switch at rest).
 */
export interface ObjectStandIn {
  /** Width multiplier: a door swung ajar shows its edge. */
  narrow: number;
  /** Sideways shift as a fraction of the drawn width: the door moves to its hinge. */
  shiftX: number;
  /** Height multiplier: a pressed plate sits lower. */
  squashY: number;
  /** Brightness multiplier (1 unchanged): the inside of an open chest, an unlit torch. */
  dim: number;
  /** Additive white over the body, 0..1: a switch that is on. */
  lit: number;
  /** Glow strength 0..1 and where it sits (fraction of the body height from the feet). */
  glow: number;
  glowAt: number;
  /** Warm (treasure, fire) or the palette's key light. */
  glowWarm: boolean;
}

const NONE: ObjectStandIn = { narrow: 1, shiftX: 0, squashY: 1, dim: 1, lit: 0, glow: 0, glowAt: 0.5, glowWarm: false };
const CONTAINER = /chest|crate|coffer|box|cache|stash/;
const PASSAGE = /door|gate/;
const LIGHT = /torch|campfire|checkpoint|altar|pylon|lamp|lantern|brazier|beacon|flame_jet|laser|beam/;
const PRESSED = /plate|button/;

export function objectStandIn(type: string, anim: Anim, has: (frame: AnimName) => boolean): ObjectStandIn | null {
  if (anim === "open" && !has("open")) {
    // A door or gate drawn ajar: narrowed toward its hinge and a little darker (the gap behind it).
    if (PASSAGE.test(type)) return { ...NONE, narrow: 0.3, shiftX: -0.35, dim: 0.8 };
    // A container with its lid up: darkened, with the glow of what is inside rising from the top.
    if (CONTAINER.test(type)) return { ...NONE, dim: 0.72, glow: 0.65, glowAt: 0.85, glowWarm: true };
    return { ...NONE, dim: 0.8, glow: 0.4, glowAt: 0.6, glowWarm: true };
  }
  if (anim === "on" && !has("on")) {
    if (PRESSED.test(type)) return { ...NONE, squashY: 0.7, lit: 0.25, glow: 0.35, glowAt: 0.2 };
    return { ...NONE, lit: 0.22, glow: 0.45, glowAt: 0.6, glowWarm: LIGHT.test(type) };
  }
  // At rest a switch or plate is its base picture; a light that may be painted lit goes dark.
  if (anim === "off" && !has("off") && LIGHT.test(type)) return { ...NONE, dim: 0.55 };
  return null;
}

/**
 * Where an item's picture comes from, the same in the HUD and the world: a gun item draws its
 * weapon, a block item (a workbench, a bed) its block's art, anything else its `item:` slot.
 * `slots` lists the keys to try in order; the last is always the item's own slot.
 */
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
