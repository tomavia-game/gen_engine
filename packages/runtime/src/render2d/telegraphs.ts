/**
 * Telegraph drawing. Every attack warning is drawn in the palette accent with
 * a dark under-stroke so it reads on any ground, and fills as `t` approaches
 * 1. The last fifth flashes so the moment of impact is unmistakable.
 */
import { Graphics } from "pixi.js";
import type { Telegraph } from "@gen/spec";
import { darken, lighten } from "../assets/color";
import { T } from "./context";

export class TelegraphLayer {
  readonly g = new Graphics();
  private time = 0;

  constructor(private accent: number) {}

  setAccent(c: number): void {
    this.accent = c;
  }

  begin(dt: number): void {
    this.time += dt;
    this.g.clear();
  }

  draw(tg: Telegraph): void {
    const g = this.g;
    const t = Math.max(0, Math.min(1, tg.t));
    const late = t > 0.8;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * (late ? 40 : 14));
    const col = late && pulse > 0.5 ? lighten(this.accent, 0.6) : this.accent;
    const dark = darken(this.accent, 0.75);
    // A dark base under the accent keeps warnings readable on pale ground as well as dark.
    const fillA = 0.18 + t * 0.12;
    const edge = (w: number) => ({ width: w * T, color: col, alpha: 0.95, join: "round" as const });
    const under = (w: number) => ({ width: w * T, color: dark, alpha: 0.7, join: "round" as const });
    const x = tg.x * T, y = tg.y * T;
    switch (tg.shape) {
      case "circle": {
        const r = tg.r * T;
        g.circle(x, y, r).fill({ color: dark, alpha: fillA });
        g.circle(x, y, Math.max(1, r * t)).fill({ color: col, alpha: 0.28 + t * 0.2 });
        g.circle(x, y, r).stroke(under(0.16)).circle(x, y, r).stroke(edge(0.08));
        // Crosshair ticks.
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78).lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95).stroke(edge(0.05));
        }
        break;
      }
      case "ring": {
        const r = tg.r * T, w = Math.max(0.15, tg.w) * T;
        const ri = Math.max(1, r - w / 2), ro = r + w / 2;
        g.circle(x, y, ro).fill({ color: col, alpha: 0.14 + t * 0.32 }).circle(x, y, ri).cut();
        g.circle(x, y, ro).stroke(under(0.16)).circle(x, y, ro).stroke(edge(0.08));
        g.circle(x, y, ri).stroke(under(0.16)).circle(x, y, ri).stroke(edge(0.08));
        break;
      }
      case "line":
      case "rect": {
        const len = tg.r * T, w = Math.max(0.2, tg.w) * T;
        const c = Math.cos(tg.dir), s = Math.sin(tg.dir);
        const nx = -s * (w / 2), ny = c * (w / 2);
        const quad = (l0: number, l1: number, k = 1) => [
          x + c * l0 + nx * k, y + s * l0 + ny * k,
          x + c * l1 + nx * k, y + s * l1 + ny * k,
          x + c * l1 - nx * k, y + s * l1 - ny * k,
          x + c * l0 - nx * k, y + s * l0 - ny * k,
        ];
        g.poly(quad(0, len)).fill({ color: dark, alpha: fillA });
        if (tg.shape === "line") g.poly(quad(0, len * t)).fill({ color: col, alpha: 0.3 + t * 0.2 });
        else g.poly(quad(0, len, t)).fill({ color: col, alpha: 0.3 + t * 0.2 });
        g.poly(quad(0, len)).stroke(under(0.16)).poly(quad(0, len)).stroke(edge(0.08));
        // Chevrons show direction.
        const step = Math.max(0.9 * T, w);
        for (let l = step * 0.8; l < len - step * 0.3; l += step) {
          const k = 0.32 * Math.min(w, 1.2 * T);
          const px = x + c * l, py = y + s * l;
          g.moveTo(px - c * k + nx * 0.5, py - s * k + ny * 0.5).lineTo(px, py).lineTo(px - c * k - nx * 0.5, py - s * k - ny * 0.5).stroke(edge(0.05));
        }
        break;
      }
      case "cone": {
        const r = tg.r * T, a0 = tg.dir - tg.w, a1 = tg.dir + tg.w;
        const wedge = (rr: number) => {
          g.moveTo(x, y);
          g.arc(x, y, rr, a0, a1);
          g.closePath();
        };
        wedge(r);
        g.fill({ color: dark, alpha: fillA });
        wedge(Math.max(1, r * t));
        g.fill({ color: col, alpha: 0.22 + t * 0.18 });
        wedge(r);
        g.stroke(under(0.16));
        wedge(r);
        g.stroke(edge(0.08));
        break;
      }
    }
  }
}
