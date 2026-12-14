/**
 * Visual states (feedback round, stream B; docs/feedback/streams/b-visuals.md).
 *
 * A mechanic can put a thing on screen into a state: a vehicle smokes, burns, blows up
 * and lies wrecked; a crate breaks; a tree is felled. This file is the one list of those
 * states: how a renderer recognises each from an `EntityView`, which slot holds its art,
 * and how the runtime stands in for art a bundle does not have. The runtime's presentation
 * coverage test and the pipeline's visual plan both read it, so "covered" means the same
 * thing in both.
 *
 * A vehicle's stage is read with `damageStage` (destruction.ts, stream C): intact, dented,
 * smoking, burning, wreck. This file never derives it a second way.
 *
 * Pure data. Additive: a bundle made before this file existed has none of
 * the state slots and every state then falls to its stand-in.
 */

/** Size classes that share one wreck. A mount is an animal and has none. */
export type WreckClass = "car" | "heavy" | "bike" | "boat" | "cart" | "hover";
export const WRECK_CLASSES: readonly WreckClass[] = ["car", "heavy", "bike", "boat", "cart", "hover"];
/** The class whose wreck art a vehicle kind uses first, and the older class it falls back to (bundles made before the round have car, heavy and bike only). */
export const WRECK_CLASS_OF: Record<string, { cls: WreckClass; legacy: "car" | "heavy" | "bike" } | undefined> = {
  car: { cls: "car", legacy: "car" },
  fast_car: { cls: "car", legacy: "car" },
  heavy: { cls: "heavy", legacy: "heavy" },
  bike: { cls: "bike", legacy: "bike" },
  boat: { cls: "boat", legacy: "heavy" },
  cart: { cls: "cart", legacy: "heavy" },
  hover: { cls: "hover", legacy: "car" },
};

/** Game-wide effects a bundle may carry art for (`slot.fx`). Every one has a procedural stand-in in each renderer. */
export const FX_NAMES = ["explosion", "fire", "smoke", "debris_metal", "debris_wood", "debris_stone", "scorch", "water_blast"] as const;
export type FxName = (typeof FX_NAMES)[number];

/** How the runtime stands in for a state when the bundle has no art for it. */
export type StandIn =
  /** Baked from the base sprite: charred, windows burnt out, crumpled. */
  | "char"
  /** Drawn from the base sprite with a tint, a tilt or a squash at draw time. */
  | "tint"
  /** Particles, decals and lights made in code. */
  | "procedural"
  /** The state is a frame of the base asset (`AnimName`), animated in code when the frame is missing. */
  | "frame";

export interface VisualStateDef {
  /** `<family>.<state>`, stable: used in reports and in the verify issue. */
  id: string;
  family: "vehicle" | "object" | "block" | "enemy" | "boss" | "player" | "ped" | "creature" | "pickup" | "world";
  state: string;
  /** One line: what the player sees. */
  shows: string;
  /** Effects the state needs besides the body's own look. */
  fx: readonly FxName[];
  /** How the runtime covers it without art; every state must have one. */
  standIn: StandIn;
}

/**
 * The states a mechanic can reach. The coverage test (packages/runtime/src/presentation)
 * holds every row to a presentation in every renderer; the visual plan
 * (packages/pipeline/src/visuals) lists which rows a spec can reach.
 */
export const VISUAL_STATES: readonly VisualStateDef[] = [
  { id: "vehicle.dented", family: "vehicle", state: "dented", shows: "Light grey smoke from the engine end.", fx: ["smoke"], standIn: "procedural" },
  { id: "vehicle.smoking", family: "vehicle", state: "smoking", shows: "Dark smoke, sparks and at most a small flicker of flame.", fx: ["smoke"], standIn: "procedural" },
  { id: "vehicle.burning", family: "vehicle", state: "burning", shows: "The body chars in place, large flames, a smoke column.", fx: ["fire", "smoke"], standIn: "char" },
  { id: "vehicle.explode", family: "vehicle", state: "explode", shows: "Flash, fireball, shock ring, debris, rising smoke, shake.", fx: ["explosion", "debris_metal", "smoke"], standIn: "procedural" },
  { id: "vehicle.wreck", family: "vehicle", state: "wreck", shows: "A burnt, crumpled hulk in the vehicle's heading on a scorch mark.", fx: ["scorch", "smoke"], standIn: "char" },
];

/** What the visual plan found for one game. Small and typed: the evals read it as a metric. */
export interface VisualCoverage {
  /** States the game's mechanics can reach. */
  reachable: number;
  /** Covered by art the bundle resolves. */
  matched: number;
  /** Covered by the runtime's stand-in. */
  derived: number;
  /** Covered by an image made for this game. */
  generated: number;
  /** Covered by nothing. Must be zero for a game to ship without a `visual.state_uncovered` issue. */
  missing: number;
  /** Per state: `VisualStateDef.id`, the subject (a spec id or "*"), and how it is covered. */
  items: { state: string; subject: string; how: "matched" | "derived" | "generated" | "missing"; slot?: string }[];
  /** Milliseconds the plan took. */
  ms?: number;
}
