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
 * Pure data and pure helpers. Additive: a bundle made before this file existed has none of
 * the state slots and every state then falls to its stand-in.
 */
import { Flag, type EntityView } from "./sim";

/**
 * Share of health at which a vehicle shows dents, and at which it smokes (the stage names agreed with
 * stream C: intact, dented, smoking, burning, wreck). Looks only: no behaviour hangs on these.
 */
export const VEHICLE_VISUAL = {
  dentedAt: 0.6,
  smokingAt: 0.3,
} as const;

/** What a vehicle looks like right now, worst first when several hold. */
export type VehicleVisualState = "intact" | "dented" | "smoking" | "burning" | "wreck";

/**
 * A vehicle's visual state from its view alone, so every renderer agrees and games
 * published before this round show damage with no new sim state.
 * `wreck`: the hulk left after the blast (`anim: "dead"`). `burning`: the fuse (`Flag.Wrecking`).
 */
export function vehicleVisualState(e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">): VehicleVisualState {
  if (e.anim === "dead") return "wreck";
  if (e.flags & Flag.Wrecking) return "burning";
  if (e.maxHp <= 0) return "intact";
  const k = e.hp / e.maxHp;
  if (k <= VEHICLE_VISUAL.smokingAt) return "smoking";
  if (k <= VEHICLE_VISUAL.dentedAt) return "dented";
  return "intact";
}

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
  { id: "vehicle.dented", family: "vehicle", state: "dented", shows: "Dents and a little grey smoke from the engine end.", fx: ["smoke"], standIn: "procedural" },
  { id: "vehicle.smoking", family: "vehicle", state: "smoking", shows: "Dark smoke, small flames and sparks.", fx: ["smoke", "fire"], standIn: "procedural" },
  { id: "vehicle.burning", family: "vehicle", state: "burning", shows: "The body chars in place, large flames, a smoke column.", fx: ["fire", "smoke"], standIn: "char" },
  { id: "vehicle.explode", family: "vehicle", state: "explode", shows: "Flash, fireball, shock ring, debris, rising smoke, shake.", fx: ["explosion", "debris_metal", "smoke"], standIn: "procedural" },
  { id: "vehicle.wreck", family: "vehicle", state: "wreck", shows: "A burnt, crumpled hulk in the vehicle's heading on a scorch mark.", fx: ["scorch", "smoke"], standIn: "char" },
  // Added by the visual plan (stream B, P5). Each stand-in was checked against render2d and render3d
  // (which the open-world layers share for entities and effects); rows the runtime does not yet show
  // everywhere are listed in docs/PIPELINE.md ("The visual plan") as runtime gaps.
  /** A bomb, a lobbed shot, an exploder, a bomb_lob or rain pattern, a behaviour's `explode` step. */
  { id: "world.explosion", family: "world", state: "explosion", shows: "Flash, fireball, shock ring and smoke where the blast lands.", fx: ["explosion", "smoke"], standIn: "procedural" },
  /** A breakable or pylon destroyed, or a weak wall tile broken by a blast or a ground pound. */
  { id: "object.broken", family: "object", state: "broken", shows: "The object bursts into debris and dust and is gone.", fx: ["debris_wood"], standIn: "procedural" },
  { id: "object.open", family: "object", state: "open", shows: "A chest or door stands open.", fx: [], standIn: "frame" },
  { id: "object.closed", family: "object", state: "closed", shows: "A chest or door stands shut.", fx: [], standIn: "frame" },
  { id: "object.on", family: "object", state: "on", shows: "A switch, plate, torch, beam or jet is on (lit, pressed, firing).", fx: [], standIn: "frame" },
  { id: "object.off", family: "object", state: "off", shows: "A switch, plate, torch, beam or jet is off.", fx: [], standIn: "frame" },
  /** Open worlds: a block being chopped, mined or dug. */
  { id: "block.cracked", family: "block", state: "cracked", shows: "Cracks deepen on the block with each hit, with a ring that fills toward the break.", fx: [], standIn: "procedural" },
  { id: "block.mined", family: "block", state: "mined", shows: "The block breaks into chips and dust and is gone; a felled tree falls.", fx: ["debris_stone"], standIn: "procedural" },
  { id: "enemy.hurt", family: "enemy", state: "hurt", shows: "A white flash and a recoil when hit.", fx: [], standIn: "frame" },
  { id: "enemy.tell", family: "enemy", state: "tell", shows: "The wind-up before an attack: a pulsing tint, then the telegraph.", fx: [], standIn: "frame" },
  { id: "enemy.dead", family: "enemy", state: "dead", shows: "The body fades out in a burst of light and dust.", fx: [], standIn: "frame" },
  { id: "enemy.burning", family: "enemy", state: "burning", shows: "Orange tint and small flames while fire burns it.", fx: ["fire"], standIn: "tint" },
  { id: "enemy.chilled", family: "enemy", state: "chilled", shows: "Pale blue tint while ice slows it.", fx: [], standIn: "tint" },
  { id: "enemy.poisoned", family: "enemy", state: "poisoned", shows: "Green tint and rising drops while poison hurts it.", fx: [], standIn: "tint" },
  { id: "enemy.shocked", family: "enemy", state: "shocked", shows: "A stunned wobble after an electric hit.", fx: [], standIn: "frame" },
  { id: "boss.hurt", family: "boss", state: "hurt", shows: "A white flash when hit.", fx: [], standIn: "frame" },
  { id: "boss.tell", family: "boss", state: "tell", shows: "The wind-up before each attack, with its telegraph.", fx: [], standIn: "frame" },
  { id: "boss.dead", family: "boss", state: "dead", shows: "A large burst, a shake and the body fading out.", fx: [], standIn: "frame" },
  /** A boss with more than one phase. */
  { id: "boss.phase", family: "boss", state: "phase", shows: "A white flash and a shake as the next phase begins.", fx: [], standIn: "procedural" },
  /** The `enrage` pattern. */
  { id: "boss.enraged", family: "boss", state: "enraged", shows: "A pulsing red tint while enraged.", fx: [], standIn: "tint" },
  { id: "boss.burning", family: "boss", state: "burning", shows: "Orange tint and small flames while fire burns it.", fx: ["fire"], standIn: "tint" },
  { id: "boss.chilled", family: "boss", state: "chilled", shows: "Pale blue tint while ice slows it.", fx: [], standIn: "tint" },
  { id: "boss.poisoned", family: "boss", state: "poisoned", shows: "Green tint and rising drops while poison hurts it.", fx: [], standIn: "tint" },
  { id: "player.hurt", family: "player", state: "hurt", shows: "A red screen flash, sparks, a shake and a flicker while invulnerable.", fx: [], standIn: "frame" },
  { id: "player.dead", family: "player", state: "dead", shows: "The hero fades out; a ring shows where they come back.", fx: [], standIn: "frame" },
  { id: "player.burning", family: "player", state: "burning", shows: "Orange tint and small flames while fire burns the hero.", fx: ["fire"], standIn: "tint" },
  { id: "player.chilled", family: "player", state: "chilled", shows: "Pale blue tint while ice slows the hero.", fx: [], standIn: "tint" },
  { id: "player.poisoned", family: "player", state: "poisoned", shows: "Green tint and rising drops while poison hurts the hero.", fx: [], standIn: "tint" },
  { id: "player.shocked", family: "player", state: "shocked", shows: "The hero is stunned for a moment after an electric hit.", fx: [], standIn: "frame" },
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
