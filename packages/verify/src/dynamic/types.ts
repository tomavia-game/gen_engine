/** Shared shapes of the dynamic verification layer. */
import type { InputFrame } from "@gen/spec";

export interface Point {
  x: number;
  y: number;
}

/** What the brain wants done next. Positions are in the target area's tiles. */
export type Task =
  /** `exit`: the point is inside an exit of the area and the bot should walk through it (a guide follower uses this). */
  | { kind: "go"; area: string; x: number; y: number; r: number; why: string; exit?: boolean }
  | { kind: "talk"; area: string; npc: string; x: number; y: number; why: string }
  | { kind: "use"; area: string; ref: string; x: number; y: number; why: string }
  | { kind: "boss"; area: string; ref: string; x: number; y: number; why: string }
  | { kind: "hunt"; area: string; refs: string[]; x: number; y: number; why: string }
  | { kind: "buy"; area: string; npc: string; item: string; x: number; y: number; why: string }
  | { kind: "push"; area: string; plate: Point; block: Point; why: string }
  | { kind: "hold"; area: string; x: number; y: number; why: string }
  | { kind: "stuck"; why: string; note: string };

/** Navigation verdict for one tick. */
export type Drive =
  | { kind: "move"; input: InputFrame }
  | { kind: "arrived" }
  | { kind: "unreachable"; note: string }
  /** The navigator advanced the simulation itself (a tested jump); decide again. */
  | { kind: "acted" };

export interface RegionStats {
  seconds: number;
  damage: number;
  deaths: number;
  /** Player max health when the region was last entered (to turn damage into a share). */
  maxHp: number;
  entered: number;
  hurt?: import("./hurt").RegionHurt;
}

export interface TracePoint {
  t: number;
  area: string;
  x: number;
  y: number;
  hp: number;
  task: string;
}
