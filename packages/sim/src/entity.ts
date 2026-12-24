import type { Anim, EntityKind, EntityView, Telegraph } from "@gen/spec";

export const Team = { Player: 0, Hostile: 1, Neutral: 2 } as const;

export interface Tell extends Telegraph {
  dur: number;
  el: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Bag = Record<string, any>;

export interface ProjData {
  owner: number;
  team: number;
  kind: string;
  dmg: number;
  element: string;
  kb: number;
  pierce: number;
  bounce: number;
  homing: number;
  grav: number;
  life: number;
  r: number;
  hits: number[];
  fuse: number;
  blast: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  ft: number;
  ftT: number;
  phase: number;
  linger: string;
  crit: boolean;
  reflected: boolean;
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
  follow: number;
  once: boolean;
  done: boolean;
}

export interface Entity extends EntityView {
  uid: string;
  room: string;
  team: number;
  alive: boolean;
  active: boolean;
  gone: boolean;
  gravity: boolean;
  collide: boolean;
  mask: number;
  grounded: boolean;
  wall: number;
  hits: number;
  groundRef: number;
  dropT: number;
  dmg: number;
  element: string;
  kb: number;
  invulnT: number;
  stunT: number;
  staggerT: number;
  spawnT: number;
  kbResist: number;
  armor: number;
  burnT: number;
  burnDmg: number;
  burnTick: number;
  chillT: number;
  poisonT: number;
  poisonDmg: number;
  poisonTick: number;
  speedMul: number;
  t: number;
  arch: string;
  heavy: boolean;
  tellTime: number;
  armedT: number;
  atkElement: string;
  shotSpeed: number;
  ai: Bag;
  proj: ProjData | null;
  zone: ZoneData | null;
  obj: Bag | null;
  boss: Bag | null;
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
