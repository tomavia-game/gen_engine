import type { InputFrame } from "@gen/spec";

export interface Point {
  x: number;
  y: number;
}

export type Task =
  | { kind: "go"; area: string; x: number; y: number; r: number; why: string; exit?: boolean }
  | { kind: "talk"; area: string; npc: string; x: number; y: number; why: string }
  | { kind: "use"; area: string; ref: string; x: number; y: number; why: string }
  | { kind: "boss"; area: string; ref: string; x: number; y: number; why: string }
  | { kind: "hunt"; area: string; refs: string[]; x: number; y: number; why: string }
  | { kind: "buy"; area: string; npc: string; item: string; x: number; y: number; why: string }
  | { kind: "push"; area: string; plate: Point; block: Point; why: string }
  | { kind: "hold"; area: string; x: number; y: number; why: string }
  | { kind: "stuck"; why: string; note: string };

export type Drive =
  | { kind: "move"; input: InputFrame }
  | { kind: "arrived" }
  | { kind: "unreachable"; note: string }
  | { kind: "acted" };

export interface RegionStats {
  seconds: number;
  damage: number;
  deaths: number;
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
