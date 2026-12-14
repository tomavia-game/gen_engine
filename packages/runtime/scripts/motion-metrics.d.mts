// Types for motion-metrics.mjs (the motion check's numbers), for its test.
export interface MotionFrame {
  f: number;
  phase?: string;
  ms: number;
  steps?: number;
  sd?: number;
  dx?: number;
  dy?: number;
  dd?: number;
  app?: number | null;
  cx?: number;
  cy?: number;
  cyaw?: number;
  [k: string]: unknown;
}
export interface MotionStep {
  f: number;
  mx: number;
  my: number;
  b: number;
}
export function wrap(a: number): number;
export function headingJumps(frames: MotionFrame[], limit?: number, skip?: Set<number>): { perSec: number | null; maxDeg: number; count: number };
export function jitter(frames: MotionFrame[], kx: string, ky: string): { rms: number | null; travel: number | null; rel: number | null };
export function judder(frames: MotionFrame[]): { dup: number; skip: number; frames: number; steps: Record<string, number> };
export function cameraFollow(turn: MotionFrame[], settle: MotionFrame[], moving: MotionFrame[]): { lagMeanDeg: number; lagMaxDeg: number; overshootDeg: number; yawD2RmsDeg: number } | null;
export function inputDelay(frames: MotionFrame[], steps: MotionStep[], k: number, what: "move" | "turn"): { sim: number | null; drawn: number | null; camera: number | null };
export function summarise(run: unknown): Record<string, unknown>;
export function table(report: unknown): string;
