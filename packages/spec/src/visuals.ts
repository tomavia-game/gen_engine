import { damageStage, type DamageStage } from "./destruction";
import type { EntityView } from "./sim";
import { VEHICLE } from "./tuning";

export const vehicleVisualState = (e: Pick<EntityView, "hp" | "maxHp" | "flags">): DamageStage => damageStage(e);
export type VehicleVisualState = DamageStage;
export const VEHICLE_VISUAL = {
  get smokeAt(): number { return VEHICLE.stage.dented; },
  get fireAt(): number { return VEHICLE.stage.smoking; },
} as const;

export type WreckClass = "car" | "heavy" | "bike" | "boat" | "cart" | "hover";
export const WRECK_CLASSES: readonly WreckClass[] = ["car", "heavy", "bike", "boat", "cart", "hover"];
export const WRECK_CLASS_OF: Record<string, { cls: WreckClass; legacy: "car" | "heavy" | "bike" } | undefined> = {
  car: { cls: "car", legacy: "car" },
  fast_car: { cls: "car", legacy: "car" },
  heavy: { cls: "heavy", legacy: "heavy" },
  bike: { cls: "bike", legacy: "bike" },
  boat: { cls: "boat", legacy: "heavy" },
  cart: { cls: "cart", legacy: "heavy" },
  hover: { cls: "hover", legacy: "car" },
};

export const PAINTED_ROAD_STYLES: ReadonlySet<string> = new Set(["downtown", "residential", "industrial", "harbor"]);

export const FX_NAMES = ["explosion", "fire", "smoke", "debris_metal", "debris_wood", "debris_stone", "scorch", "water_blast"] as const;
export type FxName = (typeof FX_NAMES)[number];

export const DRAWN_FX: { readonly open: readonly FxName[]; readonly regional: readonly FxName[] } = {
  open: ["explosion", "fire", "smoke", "debris_metal", "scorch"],
  regional: [],
};
export const drawnFx = (open: boolean): readonly FxName[] => (open ? DRAWN_FX.open : DRAWN_FX.regional);

export type StandIn =
  | "char"
  | "tint"
  | "procedural"
  | "frame";

export interface VisualStateDef {
  id: string;
  family: "vehicle" | "object" | "block" | "enemy" | "boss" | "player" | "ped" | "creature" | "pickup" | "world";
  state: string;
  shows: string;
  fx: readonly FxName[];
  standIn: StandIn;
}

export const VISUAL_STATES: readonly VisualStateDef[] = [
  { id: "vehicle.dented", family: "vehicle", state: "dented", shows: "Light grey smoke from the engine end.", fx: ["smoke"], standIn: "procedural" },
  { id: "vehicle.smoking", family: "vehicle", state: "smoking", shows: "Dark smoke, sparks and at most a small flicker of flame.", fx: ["smoke"], standIn: "procedural" },
  { id: "vehicle.burning", family: "vehicle", state: "burning", shows: "The body chars in place, large flames, a smoke column.", fx: ["fire", "smoke"], standIn: "char" },
  { id: "vehicle.explode", family: "vehicle", state: "explode", shows: "Flash, fireball, shock ring, debris, rising smoke, shake.", fx: ["explosion", "debris_metal", "smoke"], standIn: "procedural" },
  { id: "vehicle.wreck", family: "vehicle", state: "wreck", shows: "A burnt, crumpled hulk in the vehicle's heading on a scorch mark.", fx: ["scorch", "smoke"], standIn: "char" },
  { id: "world.explosion", family: "world", state: "explosion", shows: "Flash, fireball, shock ring and smoke where the blast lands.", fx: ["explosion", "smoke"], standIn: "procedural" },
  { id: "object.broken", family: "object", state: "broken", shows: "The object bursts into debris and dust and is gone.", fx: ["debris_wood"], standIn: "procedural" },
  { id: "object.open", family: "object", state: "open", shows: "A chest or door stands open.", fx: [], standIn: "frame" },
  { id: "object.closed", family: "object", state: "closed", shows: "A chest or door stands shut.", fx: [], standIn: "frame" },
  { id: "object.on", family: "object", state: "on", shows: "A switch, plate, torch, beam or jet is on (lit, pressed, firing).", fx: [], standIn: "frame" },
  { id: "object.off", family: "object", state: "off", shows: "A switch, plate, torch, beam or jet is off.", fx: [], standIn: "frame" },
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
  { id: "boss.phase", family: "boss", state: "phase", shows: "A white flash and a shake as the next phase begins.", fx: [], standIn: "procedural" },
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

export interface VisualCoverage {
  reachable: number;
  matched: number;
  derived: number;
  generated: number;
  missing: number;
  items: { state: string; subject: string; how: "matched" | "derived" | "generated" | "missing"; slot?: string; name?: string }[];
  ms?: number;
  base?: VisualBaseCoverage;
  stateImages?: VisualStateImage[];
  needsNewArt?: number;
  madeNewArt?: number;
}

export type VisualBaseHow =
  | "matched"
  | "poor"
  | "wrong_kind"
  | "generated"
  | "reused"
  | "none";

export interface VisualBaseItem {
  slot: string;
  how: VisualBaseHow;
  look: string;
  asset?: string;
  why?: string;
  outcome?: VisualBaseOutcome;
  name?: string;
  checked?: boolean;
}

export type VisualBaseOutcome = "not_eligible" | "allowance" | "dollar_cap" | "deadline" | "failed" | "rejected" | "images_off" | "not_asked";

export interface VisualBaseCoverage {
  matched: number;
  poor: number;
  wrong_kind?: number;
  generated: number;
  reused: number;
  none: number;
  items: VisualBaseItem[];
  judged?: { passed: number; notJudged: number; rejected: number };
  made?: VisualBaseItem[];
}

export interface VisualStateImage {
  state: string;
  subject: string;
  slot: string;
  how: "made" | "budget" | "deadline" | "failed" | "rejected" | "off";
  frame?: string;
  rejected?: string;
}
