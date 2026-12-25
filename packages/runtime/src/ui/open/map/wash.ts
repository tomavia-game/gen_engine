import type { MapInk } from "./inks";

export function washGround(ctx: CanvasRenderingContext2D, ink: MapInk, accent: string, w: number, h: number): void {
  for (const wash of ink.wash ?? []) {
    ctx.save();
    ctx.globalCompositeOperation = wash.mode;
    ctx.globalAlpha = wash.alpha ?? 1;
    ctx.fillStyle = wash.color === "accent" ? accent : wash.color;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
