import { AlphaFilter, Container, Matrix, Sprite, type Texture } from "pixi.js";
import type { Tones } from "@gen/design";
import { hex } from "../assets/color";

const LEAN = { x: 0.72, y: -0.34 } as const;
const DEPTH: Record<string, number> = { grit: 0.46, ink: 0.62, minimal: 0.2 };
const m = new Matrix();

export class CastLayer {
  readonly root = new Container();
  readonly still = new Container();
  readonly moving = new Container();
  private readonly tint: number;

  constructor(t: Tones, indoor: boolean) {
    this.tint = hex(t.dark);
    this.root.addChild(this.still, this.moving);
    this.root.filters = [new AlphaFilter({ alpha: (DEPTH[t.family] ?? 0.4) * (indoor ? 0.7 : 1) })];
  }

  sprite(): Sprite {
    const s = new Sprite();
    s.tint = this.tint;
    this.moving.addChild(s);
    return s;
  }

  lay(s: Sprite, tex: Texture, ax: number, ay: number, x: number, y: number, sx: number, sy: number): void {
    s.texture = tex;
    s.anchor.set(ax, ay);
    m.set(sx, 0, LEAN.x * sy, LEAN.y * sy, x, y);
    s.setFromMatrix(m);
  }

  of(from: Sprite): void {
    const s = new Sprite();
    s.tint = this.tint;
    this.lay(s, from.texture, from.anchor.x, from.anchor.y, from.x, from.y, from.scale.x, from.scale.y);
    this.still.addChild(s);
  }

  view(x0: number, y0: number, x1: number, y1: number): void {
    for (const s of this.still.children) if (s instanceof Sprite) s.visible = s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1;
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}

export const castReach = (h: number): { x: number; y: number } => ({ x: -LEAN.x * h, y: -LEAN.y * h });
