import type { ArtFamily } from "@gen/spec";
import { seeded } from "@gen/design";
import { makeCanvas, type ParticleShape } from "../assets/procedural";

const S = 64, TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

const disc = (g: G, x: number, y: number, r: number): void => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};

const poly = (g: G, pts: readonly (readonly [number, number])[]): void => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};

const crescent = (g: G, out: number, inner: number, shift: number): void => {
  g.beginPath();
  g.arc(0, 0, out, -Math.PI / 2, Math.PI / 2);
  g.arc(shift, 0, inner, Math.PI / 2, -Math.PI / 2, true);
  g.closePath();
  g.fill();
};

function wear(g: G, seed: string, share: number): void {
  const r = seeded(seed);
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 90 * share; i++) {
    g.globalAlpha = r.between(0.3, 0.9);
    disc(g, r.between(-32, 32), r.between(-32, 32), r.between(0.6, 2));
  }
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
}

export function drawnMote(shape: ParticleShape, family: ArtFamily): HTMLCanvasElement | null {
  const [c, g] = makeCanvas(S, S), r = seeded(`${family}:${shape}`);
  g.translate(S / 2, S / 2);
  g.fillStyle = g.strokeStyle = "#fff";
  const flat = family === "minimal", ink = family === "ink";
  switch (shape) {
    case "dot":
      if (family === "grit") return null;
      disc(g, 0, 0, 17);
      return c;
    case "smoke": {
      const n = flat ? 1 : 6;
      if (flat) disc(g, 0, 0, 25);
      else {
        g.globalAlpha = ink ? 1 : 0.62;
        for (let i = 0; i < n; i++) disc(g, Math.cos((i / n) * TAU) * 12, Math.sin((i / n) * TAU) * 9, r.between(9, 15));
        disc(g, 0, 0, 14);
        g.globalAlpha = 1;
        if (ink) {
          g.globalCompositeOperation = "destination-out";
          for (let i = 0; i < 3; i++) {
            g.lineWidth = 2;
            g.beginPath();
            g.arc(r.between(-8, 8), r.between(-6, 8), r.between(6, 10), 0.3, 2.2);
            g.stroke();
          }
        } else wear(g, "smoke", 1.2);
      }
      return c;
    }
    case "ring":
      g.lineWidth = flat ? 3 : ink ? 7 : 5;
      if (ink) for (const [a, b, w] of [[0.1, 2.4, 7], [2.6, 4.1, 4], [4.3, 6.1, 6]] as const) {
        g.lineWidth = w;
        g.beginPath();
        g.arc(0, 0, 27, a, b);
        g.stroke();
      }
      else {
        g.beginPath();
        g.arc(0, 0, 28, 0, TAU);
        g.stroke();
        if (!flat) wear(g, "ring", 1);
      }
      return c;
    case "star":
      if (flat) poly(g, [[0, -15], [15, 0], [0, 15], [-15, 0]]);
      else poly(g, Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * TAU + 0.2, k = i % 2 ? 7 : r.between(20, 31);
        return [Math.cos(a) * k, Math.sin(a) * k] as const;
      }));
      return c;
    case "slash":
      crescent(g, 31, flat ? 27 : 24, flat ? 3 : 8);
      if (family === "grit") wear(g, "slash", 0.7);
      return c;
    case "spark":
      poly(g, flat ? [[-28, -2.5], [28, -2.5], [28, 2.5], [-28, 2.5]] : [[-30, 0], [0, -4.5], [30, 0], [0, 4.5]]);
      return c;
    case "flake":
      if (flat) disc(g, 0, 0, 15);
      else poly(g, Array.from({ length: 7 }, (_, i) => [Math.cos((i / 7) * TAU) * r.between(12, 19), Math.sin((i / 7) * TAU) * r.between(12, 19)] as const));
      return c;
    case "shard":
      poly(g, [[-20, 4], [-6, -13], [22, -3], [6, 12]]);
      return c;
    default:
      return null;
  }
}
