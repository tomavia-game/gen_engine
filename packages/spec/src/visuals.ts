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
import { damageStage, type DamageStage } from "./destruction";
import type { EntityView } from "./sim";
import { VEHICLE } from "./tuning";

/**
 * @deprecated Use `damageStage` (destruction.ts). Kept because it was exported for an hour on
 * 2026-12-14 and the contract is additive. It IS `damageStage`: one derivation of a vehicle's
 * damage, stream C's, with the thresholds in `VEHICLE.stage` and the wreck read from `Flag.Wrecked`.
 */
export const vehicleVisualState = (e: Pick<EntityView, "hp" | "maxHp" | "flags">): DamageStage => damageStage(e);
/** @deprecated The same value as `DamageStage`. */
export type VehicleVisualState = DamageStage;
/**
 * @deprecated Read `VEHICLE.stage`. These are that table's numbers under the old names (smoke began
 * at what is now `dented`, flames at what is now `smoking`); nothing in the engine reads them.
 */
export const VEHICLE_VISUAL = {
  get smokeAt(): number { return VEHICLE.stage.dented; },
  get fireAt(): number { return VEHICLE.stage.smoking; },
} as const;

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

/**
 * District styles whose roads carry lane paint and zebra crossings: the modern, engineered ones.
 * A village's dirt road, an old town's lane, a park path and every wild style are bare
 * (a medieval village drawn with white lane dashes was a study finding).
 */
export const PAINTED_ROAD_STYLES: ReadonlySet<string> = new Set(["downtown", "residential", "industrial", "harbor"]);

/** Game-wide effects a bundle may carry art for (`slot.fx`). Every one has a procedural stand-in in each renderer. */
export const FX_NAMES = ["explosion", "fire", "smoke", "debris_metal", "debris_wood", "debris_stone", "scorch", "water_blast"] as const;
export type FxName = (typeof FX_NAMES)[number];

/**
 * The effects whose painted art a renderer really draws, by kind of game. This is the one list:
 * the open-world renderers preload exactly these slots, and the pipeline resolves and counts as
 * "matched" only these. Every other effect is drawn by its procedural stand-in whatever the
 * library holds, and the visual plan reports it as that (code review 5, f2). Add a name here in
 * the same change that makes a renderer draw its art.
 */
export const DRAWN_FX: { readonly open: readonly FxName[]; readonly regional: readonly FxName[] } = {
  open: ["explosion", "fire", "smoke", "debris_metal", "scorch"],
  regional: [],
};
/** The painted effects the renderers of this kind of game draw. */
export const drawnFx = (open: boolean): readonly FxName[] => (open ? DRAWN_FX.open : DRAWN_FX.regional);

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

/**
 * How the creator's page names a state in plain words (apps/web/lib/notes.ts): `plain` when the record carries no
 * name for the thing, `named` with `{name}` replaced by the game's own name for it ("Blotter when hit"). One entry
 * per `VISUAL_STATES` row (the spec test holds them in step). Additive data; nothing in the engine reads it.
 */
export const VISUAL_STATE_WORDS: Readonly<Record<string, { plain: string; named: string }>> = {
  "vehicle.dented": { plain: "a dented vehicle", named: "a dented {name}" },
  "vehicle.smoking": { plain: "a smoking vehicle", named: "a smoking {name}" },
  "vehicle.burning": { plain: "a burning vehicle", named: "a burning {name}" },
  "vehicle.explode": { plain: "a vehicle blowing up", named: "a {name} blowing up" },
  "vehicle.wreck": { plain: "a burnt-out wreck", named: "the wreck of a {name}" },
  "world.explosion": { plain: "an explosion", named: "an explosion" },
  "object.broken": { plain: "something smashed to pieces", named: "{name} smashed to pieces" },
  "object.open": { plain: "a chest or door opened", named: "{name} standing open" },
  "object.closed": { plain: "a chest or door shut", named: "{name} shut" },
  "object.on": { plain: "a switch or torch turned on", named: "{name} switched on" },
  "object.off": { plain: "a switch or torch turned off", named: "{name} switched off" },
  "block.cracked": { plain: "a block cracking as you dig", named: "{name} cracking as you dig" },
  "block.mined": { plain: "a block breaking apart", named: "{name} breaking apart" },
  "enemy.hurt": { plain: "a hurt enemy", named: "{name} when hit" },
  "enemy.tell": { plain: "an enemy winding up an attack", named: "{name} winding up an attack" },
  "enemy.dead": { plain: "a defeated enemy", named: "{name} defeated" },
  "enemy.burning": { plain: "an enemy on fire", named: "{name} on fire" },
  "enemy.chilled": { plain: "an enemy slowed by ice", named: "{name} slowed by ice" },
  "enemy.poisoned": { plain: "a poisoned enemy", named: "{name} poisoned" },
  "enemy.shocked": { plain: "a stunned enemy", named: "{name} stunned" },
  "boss.hurt": { plain: "a hurt boss", named: "{name} when hit" },
  "boss.tell": { plain: "a boss winding up an attack", named: "{name} winding up an attack" },
  "boss.dead": { plain: "a defeated boss", named: "{name} defeated" },
  "boss.phase": { plain: "a boss starting its next phase", named: "{name} starting its next phase" },
  "boss.enraged": { plain: "an enraged boss", named: "{name} enraged" },
  "boss.burning": { plain: "a boss on fire", named: "{name} on fire" },
  "boss.chilled": { plain: "a boss slowed by ice", named: "{name} slowed by ice" },
  "boss.poisoned": { plain: "a poisoned boss", named: "{name} poisoned" },
  "player.hurt": { plain: "the hero when hit", named: "{name} when hit" },
  "player.dead": { plain: "the hero defeated", named: "{name} defeated" },
  "player.burning": { plain: "the hero on fire", named: "{name} on fire" },
  "player.chilled": { plain: "the hero slowed by ice", named: "{name} slowed by ice" },
  "player.poisoned": { plain: "the hero poisoned", named: "{name} poisoned" },
  "player.shocked": { plain: "the hero stunned", named: "{name} stunned" },
};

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
  items: { state: string; subject: string; how: "matched" | "derived" | "generated" | "missing"; slot?: string; /** The subject's name in the game, when it has one. Absent in reports made before it. */ name?: string }[];
  /** Milliseconds the plan took. */
  ms?: number;
  /**
   * The base art of every entity slot the asset stage resolved, as it really ended up (docs/PIPELINE.md,
   * "The visual plan"). Absent in reports made before it.
   */
  base?: VisualBaseCoverage;
  /** State images (PIPELINE_STATE_IMAGES): the states that earned an image made for this game, and what became of each. */
  stateImages?: VisualStateImage[];
  /**
   * The owner's question, answered: slots and states that need art made for this game and did not get it
   * (base slots `poor`, `wrong_kind` or `none`, plus states that earned an image but did not get one).
   */
  needsNewArt?: number;
  /** Images made for this game that the bundle uses: generated base sprites and state images. */
  madeNewArt?: number;
}

/** How one entity slot's base art is covered. */
export type VisualBaseHow =
  /** A library asset that fits. */
  | "matched"
  /** A library asset that fits badly (weak text match or missing role), kept because no image was made. */
  | "poor"
  /** A library asset of another kind of thing than the spec says (a police officer drawn as a kobold, a hover-bike as a car, a goat as a horse). Worse than poor. */
  | "wrong_kind"
  /** A sprite made for this game (`gen:` id). */
  | "generated"
  /** A sprite made for a similar game and reused (`ref:` id). */
  | "reused"
  /** Unresolved: the runtime draws a placeholder shape. */
  | "none";

export interface VisualBaseItem {
  slot: string;
  how: VisualBaseHow;
  /** The look text the slot was searched with. */
  look: string;
  /** The asset the bundle uses, when any. */
  asset?: string;
  /** Why it is poor, wrong or unresolved, and why no image replaced it ("image cap reached", "never generated for this kind"). */
  why?: string;
  /** What became of the image the slot wanted: one outcome per `poor`, `wrong_kind` or `none` row. Absent in reports made before it. */
  outcome?: VisualBaseOutcome;
  /** The thing's name in the game (an enemy's, an item's, a character's), for the creator's page. Absent in reports made before it. */
  name?: string;  /**
   * On a `made` row: false when the judge of kind could not run on the picture (it is used on the measured checks
   * alone), true when it judged it. Absent in reports made before it and on other rows.
   */
  checked?: boolean;
}

/**
 * Why a slot that needs art made for this game has none (stream B): one value per `poor`, `wrong_kind` or `none` row.
 *   not_eligible  one image cannot stand for it (a vehicle, a projectile, a world piece), or it is seen too little
 *   allowance     the game's image count went to slots ranked above it
 *   dollar_cap    the spend cap left no room for its image
 *   deadline      the job was behind schedule when its turn came
 *   failed        its image call failed or was refused (never asked again)
 *   rejected      its image came back and failed the checks or the judge of kind: the pick stays (`why` says which)
 *   images_off    images are switched off for the job
 *   not_asked     no pass of the job reached it (a stored bundle, or a slot no queue saw)
 */
export type VisualBaseOutcome = "not_eligible" | "allowance" | "dollar_cap" | "deadline" | "failed" | "rejected" | "images_off" | "not_asked";

export interface VisualBaseCoverage {
  matched: number;
  poor: number;
  wrong_kind?: number;
  generated: number;
  reused: number;
  none: number;
  /** The slots that are not `matched`, `generated` or `reused`, most prominent first (at most 40). */
  items: VisualBaseItem[];
  /**
   * Images made for base slots and the judge of kind: `passed` were judged the kind the slot asks for, `notJudged`
   * are used on the mechanical checks alone (the judge could not run), `rejected` were dropped. Absent in reports made before it.
   */
  judged?: { passed: number; notJudged: number; rejected: number };
  /** The slots that hold a sprite made for this game (`generated`), most prominent first (at most 10). Absent in reports made before it. */
  made?: VisualBaseItem[];
}

export interface VisualStateImage {
  /** `VisualStateDef.id`. */
  state: string;
  subject: string;
  /** The base slot the image belongs to. */
  slot: string;
  /** made: in the bundle; budget: the image cap or the spend cap was reached; deadline: behind schedule; failed: the image call failed or was refused; rejected: an image came back but failed the checks before use (see `rejected`), so the stand-in stays; off: PIPELINE_STATE_IMAGES is not set. */
  how: "made" | "budget" | "deadline" | "failed" | "rejected" | "off";
  /** Where it was written (`<asset id>` frame name), when made. */
  frame?: string;
  /** With how "rejected": which check the image failed (empty, background not transparent, another shape or body). */
  rejected?: string;
}
