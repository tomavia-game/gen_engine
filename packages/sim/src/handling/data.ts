import type { FeelFx, FeelStance } from "@gen/spec";
import type { Game } from "../game";

export interface Mantle {
  t: number;
  dur: number;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
}

export interface FeelData {
  stance: FeelStance;
  sprintT: number;
  sprintOut: number;
  slideT: number;
  slideCd: number;
  air: number;
  airT: number;
  airH: number;
  landT: number;
  landMax: number;
  mantle: Mantle | null;
  pushT: number;
  tapT: number;
  aim: number;
  aiming: boolean;
  bloom: number;
  bloomT: number;
  kick: number;
  rise: number;
  shots: number;
  shotT: number;
  holster: number;
  draw: number;
  drawMax: number;
  swap: number;
  last: string;
}

const fresh = (): FeelData => ({
  stance: "stand", sprintT: 0, sprintOut: 0, slideT: 0, slideCd: 0, air: 0, airT: 0, airH: 0, landT: 0, landMax: 0, mantle: null, pushT: 0, tapT: 0,
  aim: 0, aiming: false, bloom: 0, bloomT: 0, kick: 0, rise: 0, shots: 0, shotT: 0, holster: 0, draw: 0, drawMax: 0, swap: 0, last: "",
});

export function fl(g: Game): FeelData {
  return (g.d.fl ??= fresh());
}

export function emitFeel(g: Game, fx: FeelFx, n?: number): void {
  const p = g.player;
  const r = (v: number) => Math.round(v * 100) / 100;
  g.emit(n === undefined ? { t: "feel", fx, id: p.id, x: r(p.x), y: r(p.y) } : { t: "feel", fx, id: p.id, x: r(p.x), y: r(p.y), n: r(n) });
}
