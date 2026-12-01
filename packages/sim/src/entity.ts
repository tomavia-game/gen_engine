/**
 * Entities are plain objects that structurally satisfy EntityView, so the
 * live `state.entities` array is exactly what renderers read. Every field is
 * plain data (numbers, strings, arrays, nested plain records): `save()` is a
 * JSON dump and nothing holds object references to other entities, only ids.
 *
 * All entities are created by `makeEntity` with every field initialised, so V8
 * sees one hidden class for the hot loops.
 */
import type { Anim, EntityKind, EntityView, Telegraph } from "@gen/spec";

export const Team = { Player: 0, Hostile: 1, Neutral: 2 } as const;

/** A telegraph plus its own clock. Renderers read the Telegraph fields only. */
export interface Tell extends Telegraph {
  dur: number;
  el: number;
}

/** Loose plain-data bag for archetype, pattern and object state. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Bag = Record<string, any>;

export interface ProjData {
  owner: number;
  team: number;
  /** "bullet" | "bomb" | "boomerang" | "orbit" | "lob" */
  kind: string;
  dmg: number;
  element: string;
  kb: number;
  pierce: number;
  bounce: number;
  homing: number;
  /** Side: gravity acceleration (tiles/s^2); 0 for straight shots. */
  grav: number;
  life: number;
  /** Radius in tiles used for hits. */
  r: number;
  hits: number[];
  fuse: number;
  /** Explosion radius for bombs. */
  blast: number;
  /** Top-view lob: start, target and flight time. */
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  ft: number;
  ftT: number;
  /** Boomerang: seconds out before returning; orbit: angle. */
  phase: number;
  /** Leaves a lingering zone of this variant on explode ("" for none). */
  linger: string;
  crit: boolean;
  /** Reflected by a perfect block. */
  reflected: boolean;
  /** Weapon id or enemy id for the "shoot" variant. */
  src: string;
}

export interface ZoneData {
  team: number;
  dmg: number;
  element: string;
  r: number;
  life: number;
  period: number;
  tickT: number;
  /** Follows this entity id (aura). */
  follow: number;
  /** Damages only on the first tick (explosions). */
  once: boolean;
  done: boolean;
}

export interface Entity extends EntityView {
  uid: string;
  room: string;
  team: number;
  alive: boolean;
  active: boolean;
  /** Removed from the list at the end of the tick. */
  gone: boolean;
  /** Affected by gravity in side view. */
  gravity: boolean;
  collide: boolean;
  /** Collision mask (see world/grid.ts). */
  mask: number;
  grounded: boolean;
  /** -1 / 1 when touching a wall on that side. */
  wall: number;
  /** HIT_* bits from the last physics move. */
  hits: number;
  /** Platform entity id stood on. */
  groundRef: number;
  dropT: number;
  /** Contact damage to the other team, 0 for none. */
  dmg: number;
  element: string;
  kb: number;
  invulnT: number;
  stunT: number;
  staggerT: number;
  spawnT: number;
  /** 0..1 fraction of knockback ignored. */
  kbResist: number;
  /** 0..1 fraction of damage ignored (non-arcane). */
  armor: number;
  burnT: number;
  burnDmg: number;
  burnTick: number;
  chillT: number;
  poisonT: number;
  poisonDmg: number;
  poisonTick: number;
  speedMul: number;
  /** Seconds alive. */
  t: number;
  /** Archetype, pattern set or object type id. */
  arch: string;
  heavy: boolean;
  /** Aggression-derived tell time for enemies. */
  tellTime: number;
  /** Seconds during which this entity may deliver an attack (set when a tell completes). */
  armedT: number;
  /** Element of this entity's attacks. */
  atkElement: string;
  /** Projectile speed for this entity's shots. */
  shotSpeed: number;
  ai: Bag;
  proj: ProjData | null;
  zone: ZoneData | null;
  obj: Bag | null;
  boss: Bag | null;
  /** Custom behaviour runtime state; null when none or disabled. */
  beh: Bag | null;
  telegraphs: Tell[];
}

export function makeEntity(id: number, kind: EntityKind, ref: string, x: number, y: number, w: number, h: number): Entity {
  return {
    id, kind, ref, x, y, z: 0, vx: 0, vy: 0, w, h,
    facing: 1, dir: 0, anim: "idle" as Anim, animT: 0, hp: 1, maxHp: 1, flags: 0, hurtT: 999, scale: 1,
    telegraphs: [], variant: "", light: 0,
    uid: "", room: "", team: 2, alive: true, active: true, gone: false,
    gravity: false, collide: true, mask: 0, grounded: false, wall: 0, hits: 0, groundRef: 0, dropT: 0,
    dmg: 0, element: "none", kb: 0, invulnT: 0, stunT: 0, staggerT: 0, spawnT: 0, kbResist: 0, armor: 0,
    burnT: 0, burnDmg: 0, burnTick: 0, chillT: 0, poisonT: 0, poisonDmg: 0, poisonTick: 0,
    speedMul: 1, t: 0, arch: "", heavy: false, tellTime: 0.6, armedT: 0, atkElement: "none", shotSpeed: 8,
    ai: {}, proj: null, zone: null, obj: null, boss: null, beh: null,
  };
}

export function setAnim(e: Entity, a: Anim): void {
  if (e.anim !== a) {
    e.anim = a;
    e.animT = 0;
  }
}

export const hasFlag = (e: EntityView, f: number) => (e.flags & f) !== 0;
export const setFlag = (e: EntityView, f: number, on: boolean) => {
  e.flags = on ? e.flags | f : e.flags & ~f;
};
