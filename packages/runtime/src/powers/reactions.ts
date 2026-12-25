import type { SimEvent } from "@gen/spec";
import { hex } from "../assets/color";
import { POWER_HUE, STUFF_HUE } from "./tone";

export interface Strokes {
  sparks(x: number, y: number, color: number, n: number, speed: number): void;
  ring(x: number, y: number, color: number, r0: number, r1: number, life: number): void;
  glow(x: number, y: number, color: number, r: number, life: number, alpha: number): void;
  stars(x: number, y: number, color: number, n: number, spread: number): void;
  debris(x: number, y: number, color: number, n: number): void;
  droplets(x: number, y: number, color: number, n: number): void;
  puff(x: number, y: number, color: number, size: number, life: number, alpha: number, rise: number): void;
  light(x: number, y: number, r: number, color: number, life: number): void;
  shake(n: number): void;
}

const STEAM = 0xd9dde0, SOOT = 0x4b4644, STONE = 0x8a8078;
const tone = Object.fromEntries(Object.entries(STUFF_HUE).map(([k, v]) => [k, hex(v)])) as Record<keyof typeof STUFF_HUE, number>;

export function stuffReaction(ev: Extract<SimEvent, { t: "stuff" }>, s: Strokes): void {
  const { x, y, n } = ev;
  const cloud = (c: number, k: number, size: number, rise: number) => {
    for (let i = 0; i < k; i++) s.puff(x + ((i * 0.37) % 1) - 0.5, y - (i % 3) * 0.15, c, size, 0.9 + (i % 3) * 0.2, 0.6, rise);
  };
  switch (ev.what) {
    case "ignite":
      s.sparks(x, y, tone.fire, 7, 4);
      s.glow(x, y, tone.fire, 1, 0.35, 0.6);
      return s.light(x, y, 4, tone.fire, 0.4);
    case "douse":
      s.droplets(x, y, tone.water, 6);
      return cloud(STEAM, 5, 0.6, 1.8);
    case "freeze":
      s.ring(x, y, tone.cold, 0.2, 0.9, 0.3);
      return s.stars(x, y, tone.cold, 5, 0.9);
    case "melt":
      s.droplets(x, y, tone.water, 7);
      return s.ring(x, y, tone.water, 0.15, 0.7, 0.3);
    case "charge":
      s.sparks(x, y, tone.charge, 12, 8);
      s.ring(x, y, tone.charge, 0.2, Math.min(4, 1.2 + n * 0.08), 0.45);
      return s.light(x, y, 5, tone.charge, 0.3);
    case "socket":
      s.sparks(x, y, tone.charge, 16, 7);
      s.ring(x, y, tone.charge, 0.3, 2.2, 0.5);
      s.glow(x, y, tone.charge, 1.6, 0.5, 0.7);
      return s.shake(0.12);
    case "collapse":
      if (n === 0) return cloud(STONE, 2, 0.35, -0.6);
      s.debris(x, y, STONE, Math.min(20, 8 + n * 2));
      cloud(STONE, Math.min(8, 3 + n), 0.9, 0.6);
      return s.shake(Math.min(0.42, 0.16 + n * 0.04));
    default:
      cloud(SOOT, Math.min(5, 2 + n), 1, 0.9);
  }
}

export function powerReaction(ev: Extract<SimEvent, { t: "power" }>, s: Strokes): void {
  const c = hex(POWER_HUE[ev.power as keyof typeof POWER_HUE] ?? "#dfe6ee"), { x, y } = ev;
  switch (ev.state) {
    case "on":
    case "use":
      if (ev.power === "pour") return s.glow(x, y, c, 0.7, 0.18, 0.5);
      s.ring(x, y, c, 0.3, 3.4, 0.45);
      s.sparks(x, y, c, 14, 7);
      s.light(x, y, 7, c, 0.45);
      return s.shake(0.16);
    case "off":
      return s.ring(x, y, c, 2.2, 0.3, 0.32);
    case "empty":
      s.puff(x, y, SOOT, 0.4, 0.45, 0.6, 0.8);
      return s.shake(0.07);
    case "ready":
      return s.stars(x, y, c, 6, 0.8);
    default:
      return s.glow(x, y, c, 0.9, 0.2, 0.45);
  }
}
