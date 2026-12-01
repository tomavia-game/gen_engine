/**
 * Placeholder art for slots with no asset or images that failed to load.
 *
 * The goal is "intentional, just simpler": soft shaded shapes with outlines,
 * coloured from a hash of the ref and nudged toward the region palette, in the
 * same chunky storybook spirit as the library. Each placeholder is returned as
 * a canvas plus frames in the manifest's `Frame` format, so the renderer treats
 * it exactly like a library asset.
 */
import type { AnimName, Frame } from "@gen/spec";
import { hashStr, rng } from "./hash";
import { css, darken, fromHsl, lighten, mix, toHsl } from "./color";
import { makeCanvas } from "./procedural";
import type { BiomeLook } from "./biomes";

export interface PlaceholderArt {
  canvas: HTMLCanvasElement;
  frames: Partial<Record<AnimName, Frame[]>>;
  /** Drawn height in tiles at scale 1. */
  tiles: number;
  facing: "right" | "front" | "none";
  light?: { r: number; color: string };
}

type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;

function shadedEllipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, col: number, outline: number, lw = 5): void {
  const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.1);
  g.addColorStop(0, css(lighten(col, 0.35)));
  g.addColorStop(0.55, css(col));
  g.addColorStop(1, css(darken(col, 0.35)));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  if (lw > 0) {
    ctx.strokeStyle = css(outline);
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function poly(ctx: Ctx, pts: number[], fill: string, stroke?: string, lw = 4): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i]!, pts[i + 1]!);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const single = (w: number, h: number, px = w / 2, py = h): Partial<Record<AnimName, Frame[]>> => ({
  idle: [{ x: 0, y: 0, w, h, px, py }],
});

/** A hue from the ref's hash, pulled part way toward a palette colour so placeholders sit in the scene. */
export function placeholderColor(ref: string, paletteTint: number, sat = 0.55, light = 0.55): number {
  const h = hashStr(ref);
  const hue = (h % 360);
  const [ph] = toHsl(paletteTint);
  const blended = hue + ((((ph - hue) % 360) + 540) % 360 - 180) * 0.25;
  return fromHsl(blended, sat, light);
}

/* -------------------------------------------------------------- creatures */

export type CreatureKind = "player" | "enemy" | "boss" | "npc";

export function creatureArt(kind: CreatureKind, ref: string, opts: { accent: number; tint: number; flying?: boolean }): PlaceholderArt {
  const W = 192, H = 224;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(hashStr(kind + ref));
  const body = kind === "player" ? mix(placeholderColor(ref, opts.tint, 0.5, 0.58), opts.accent, 0.15) : placeholderColor(ref, opts.tint, kind === "npc" ? 0.38 : 0.6, kind === "boss" ? 0.45 : 0.55);
  const outline = darken(mix(body, 0x1a1030, 0.4), 0.55);
  const cx = W / 2;
  const footY = H - 8;
  const bh = kind === "boss" ? 170 : 128, bw = kind === "boss" ? 150 : 112;
  const cy = footY - bh / 2 - 10;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (opts.flying) {
    // Wings behind the body.
    const wc = lighten(body, 0.25);
    for (const s of [-1, 1]) {
      poly(ctx, [cx + s * 20, cy - 10, cx + s * 92, cy - 50, cx + s * 80, cy + 4, cx + s * 94, cy + 18, cx + s * 30, cy + 20], css(wc), css(outline), 5);
    }
  }
  // Feet.
  if (!opts.flying) {
    for (const s of [-1, 1]) shadedEllipse(ctx, cx + s * bw * 0.22, footY - 10, 18, 11, darken(body, 0.45), outline, 4);
  }
  if (kind === "npc") {
    // Robe flares toward the ground.
    poly(ctx, [cx - bw * 0.42, cy, cx + bw * 0.42, cy, cx + bw * 0.55, footY - 6, cx - bw * 0.55, footY - 6], css(darken(body, 0.1)), css(outline), 5);
  }
  shadedEllipse(ctx, cx, cy, bw / 2, bh / 2, body, outline, 6);
  // Belly patch.
  ctx.fillStyle = css(lighten(body, 0.35), 0.55);
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + bh * 0.18, bw * 0.26, bh * 0.22, 0, 0, TAU);
  ctx.fill();
  // Eyes look right (the facing the renderer flips).
  const eyeY = cy - bh * 0.12;
  const er = kind === "boss" ? 15 : 13;
  const angry = kind === "enemy" || kind === "boss";
  for (const ex of [cx + bw * 0.06, cx + bw * 0.3]) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, er * 0.8, er, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = css(outline);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = angry ? "#2a0a10" : "#1a1428";
    ctx.beginPath();
    ctx.ellipse(ex + 4, eyeY + 2, er * 0.45, er * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(ex + 1, eyeY - 3, 3, 0, TAU);
    ctx.fill();
    if (angry) {
      ctx.strokeStyle = css(outline);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ex - 11, eyeY - er - 4);
      ctx.lineTo(ex + 10, eyeY - er + 4);
      ctx.stroke();
    }
  }
  // Cheek blush or mouth.
  if (!angry) {
    ctx.fillStyle = css(mix(body, 0xff6a6a, 0.5), 0.6);
    ctx.beginPath();
    ctx.ellipse(cx + bw * 0.38, eyeY + 18, 8, 5, 0, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = "#fff";
    poly(ctx, [cx + bw * 0.08, eyeY + 22, cx + bw * 0.14, eyeY + 32, cx + bw * 0.2, eyeY + 22], "#fff", css(outline), 2);
  }
  // Kind accessories.
  if (kind === "player") {
    // Scarf in the accent colour, the brightest thing on the sprite.
    ctx.fillStyle = css(opts.accent);
    ctx.strokeStyle = css(outline);
    ctx.lineWidth = 5;
    rrect(ctx, cx - bw * 0.45, cy + bh * 0.02, bw * 0.9, 18, 9);
    ctx.fill();
    ctx.stroke();
    poly(ctx, [cx - bw * 0.3, cy + bh * 0.08, cx - bw * 0.62, cy + bh * 0.3, cx - bw * 0.36, cy + bh * 0.26], css(opts.accent), css(outline), 4);
    // Plume.
    poly(ctx, [cx - 4, cy - bh * 0.45, cx - 26, cy - bh * 0.72, cx + 8, cy - bh * 0.62, cx + 14, cy - bh * 0.44], css(lighten(opts.accent, 0.1)), css(outline), 4);
  } else if (kind === "enemy") {
    const horn = lighten(mix(body, 0xfff4d0, 0.6), 0.1);
    for (const s of [-1, 1]) poly(ctx, [cx + s * bw * 0.18, cy - bh * 0.4, cx + s * bw * 0.36, cy - bh * 0.66, cx + s * bw * 0.34, cy - bh * 0.32], css(horn), css(outline), 4);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = css(darken(body, 0.25), 0.7);
      ctx.beginPath();
      ctx.arc(cx - bw * 0.25 + r() * 10, cy + bh * (0.05 + i * 0.12), 4 + r() * 3, 0, TAU);
      ctx.fill();
    }
  } else if (kind === "boss") {
    const gold = 0xffc94a;
    poly(ctx, [cx - 46, cy - bh * 0.4, cx - 52, cy - bh * 0.66, cx - 24, cy - bh * 0.5, cx, cy - bh * 0.74, cx + 24, cy - bh * 0.5, cx + 52, cy - bh * 0.66, cx + 46, cy - bh * 0.4], css(gold), css(outline), 5);
    ctx.fillStyle = css(opts.accent);
    ctx.beginPath();
    ctx.arc(cx, cy - bh * 0.5, 7, 0, TAU);
    ctx.fill();
  } else if (kind === "npc") {
    const hat = darken(mix(body, 0x6a4a8a, 0.5), 0.2);
    poly(ctx, [cx - bw * 0.55, cy - bh * 0.3, cx + bw * 0.55, cy - bh * 0.3, cx + 10, cy - bh * 0.95, cx - 4, cy - bh * 0.9], css(hat), css(outline), 5);
    ctx.fillStyle = css(lighten(hat, 0.35));
    ctx.fillRect(cx - bw * 0.42, cy - bh * 0.36, bw * 0.84, 7);
  }
  const frame: Frame = { x: 0, y: 0, w: W, h: H, px: W / 2, py: H - 2 };
  const tiles = kind === "boss" ? 3.2 : kind === "player" ? 1.75 : 1.6;
  return { canvas: c, frames: { idle: [frame] }, tiles, facing: "right" };
}

/* ------------------------------------------------------------------ items */

export function itemArt(ref: string, accent: number): PlaceholderArt {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const k = ref.toLowerCase();
  const out = "#2a1c22";
  ctx.lineJoin = "round";
  const x = S / 2, y = S / 2;
  if (/key/.test(k)) {
    shadedEllipse(ctx, x - 22, y, 22, 22, 0xe8b84a, 0x5a3a14, 6);
    ctx.fillStyle = "#5a3a14";
    ctx.beginPath();
    ctx.arc(x - 22, y, 8, 0, TAU);
    ctx.fill();
    poly(ctx, [x - 2, y - 7, x + 46, y - 7, x + 46, y + 7, x - 2, y + 7], css(0xe8b84a), "#5a3a14", 5);
    poly(ctx, [x + 26, y + 5, x + 26, y + 22, x + 36, y + 22, x + 36, y + 5], css(0xe8b84a), "#5a3a14", 4);
  } else if (/heart|health|heal|tea|potion|elixir|apple|food|bread|herb/.test(k)) {
    const col = /tea|potion|elixir/.test(k) ? 0xe2483a : 0xf0505a;
    if (/heart/.test(k)) {
      ctx.beginPath();
      ctx.moveTo(x, y + 36);
      ctx.bezierCurveTo(x - 60, y - 6, x - 30, y - 50, x, y - 18);
      ctx.bezierCurveTo(x + 30, y - 50, x + 60, y - 6, x, y + 36);
      const g = ctx.createRadialGradient(x - 16, y - 20, 4, x, y, 50);
      g.addColorStop(0, css(lighten(col, 0.5)));
      g.addColorStop(1, css(darken(col, 0.2)));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = out;
      ctx.lineWidth = 6;
      ctx.stroke();
    } else {
      shadedEllipse(ctx, x, y + 12, 34, 32, col, 0x2a1c22, 6);
      ctx.fillStyle = "#c9a37a";
      ctx.strokeStyle = out;
      ctx.lineWidth = 5;
      rrect(ctx, x - 12, y - 40, 24, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath();
      ctx.ellipse(x - 14, y, 7, 12, -0.4, 0, TAU);
      ctx.fill();
    }
  } else if (/coin|gold|money|currency|gem|shard|crystal|ember|star|orb/.test(k)) {
    const isCoin = /coin|gold|money|currency/.test(k);
    const col = isCoin ? 0xf4c23a : /ember/.test(k) ? 0xff8a3a : placeholderColor(ref, accent, 0.75, 0.6);
    if (isCoin) {
      shadedEllipse(ctx, x, y, 38, 38, col, 0x6a4410, 6);
      ctx.strokeStyle = css(darken(col, 0.3));
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, TAU);
      ctx.stroke();
    } else {
      poly(ctx, [x, y - 44, x + 30, y - 10, x + 18, y + 40, x - 18, y + 40, x - 30, y - 10], css(col), css(darken(col, 0.6)), 6);
      poly(ctx, [x, y - 44, x + 8, y - 10, x, y + 40, x - 18, y - 10], css(lighten(col, 0.45)));
    }
  } else {
    const col = placeholderColor(ref, accent, 0.65, 0.58);
    shadedEllipse(ctx, x, y, 34, 34, col, darken(col, 0.6), 6);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.ellipse(x - 12, y - 14, 9, 6, -0.6, 0, TAU);
    ctx.fill();
  }
  return { canvas: c, frames: single(S, S, S / 2, S / 2 + 44), tiles: 0.8, facing: "none" };
}

/* ---------------------------------------------------------------- weapons */

export function weaponArt(ref: string, accent: number): PlaceholderArt {
  const W = 192, H = 48;
  const [c, ctx] = makeCanvas(W, H);
  const k = ref.toLowerCase();
  const y = H / 2;
  ctx.lineJoin = "round";
  if (/staff|wand|rod/.test(k)) {
    poly(ctx, [10, y - 5, 160, y - 5, 160, y + 5, 10, y + 5], "#8a5a32", "#2a1a10", 4);
    shadedEllipse(ctx, 168, y, 16, 16, accent, 0x2a1a10, 4);
  } else if (/axe|hammer|mace/.test(k)) {
    poly(ctx, [10, y - 5, 150, y - 5, 150, y + 5, 10, y + 5], "#8a5a32", "#2a1a10", 4);
    poly(ctx, [130, y - 22, 172, y - 18, 176, y + 18, 130, y + 22], "#c8ccd4", "#2a2a34", 4);
  } else {
    // Sword: handle at the left (pivot), blade to the right.
    poly(ctx, [6, y - 5, 40, y - 5, 40, y + 5, 6, y + 5], "#6a3a22", "#2a1a10", 4);
    poly(ctx, [40, y - 16, 50, y - 16, 50, y + 16, 40, y + 16], "#e0b040", "#3a2a10", 4);
    poly(ctx, [50, y - 9, 168, y - 7, 186, y, 168, y + 7, 50, y + 9], "#e8edf4", "#2a2a3a", 4);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillRect(56, y - 4, 108, 3);
  }
  return { canvas: c, frames: single(W, H, 18, H / 2), tiles: 0.45, facing: "right" };
}

/* ---------------------------------------------------------------- props */

export type PropCategory = "tall" | "bush" | "rock" | "small" | "structure" | "light" | "container" | "hanging" | "wall" | "furniture" | "water" | "sign";

export function propArt(category: string, look: BiomeLook, seed: string): PlaceholderArt {
  const r = rng(hashStr(seed + category));
  const out = css(darken(mix(look.rock, 0x1a1428, 0.5), 0.6));
  const leaf = look.foliage, wood = look.wood, rock = look.rock;
  switch (category) {
    case "tall": {
      const W = 256, H = 384;
      const [c, ctx] = makeCanvas(W, H);
      if (look.indoor) {
        // Pillar.
        const col = rock;
        ctx.fillStyle = css(col);
        ctx.strokeStyle = out;
        ctx.lineWidth = 6;
        rrect(ctx, W / 2 - 40, 40, 80, H - 50, 6);
        ctx.fill();
        ctx.stroke();
        const g = ctx.createLinearGradient(W / 2 - 40, 0, W / 2 + 40, 0);
        g.addColorStop(0, "rgba(255,255,255,0.25)");
        g.addColorStop(0.4, "rgba(255,255,255,0)");
        g.addColorStop(1, "rgba(0,0,0,0.3)");
        ctx.fillStyle = g;
        ctx.fillRect(W / 2 - 40, 40, 80, H - 50);
        ctx.fillStyle = css(lighten(col, 0.1));
        rrect(ctx, W / 2 - 58, 20, 116, 28, 6);
        ctx.fill();
        ctx.stroke();
        rrect(ctx, W / 2 - 58, H - 34, 116, 30, 6);
        ctx.fill();
        ctx.stroke();
        return { canvas: c, frames: single(W, H, W / 2, H - 4), tiles: 4, facing: "none" };
      }
      // Tree: trunk plus clustered crowns, lit from the upper left.
      const pine = r() < 0.45;
      ctx.lineJoin = "round";
      poly(ctx, [W / 2 - 22, H - 6, W / 2 - 12, H * 0.5, W / 2 + 12, H * 0.5, W / 2 + 24, H - 6], css(wood), out, 6);
      if (pine) {
        for (let i = 0; i < 4; i++) {
          const y0 = 40 + i * 62, w = 70 + i * 26;
          poly(ctx, [W / 2, y0 - 30, W / 2 + w, y0 + 70, W / 2 - w, y0 + 70], css(mix(darken(leaf, 0.15), 0x1a3a2a, 0.2 + i * 0.04)), out, 6);
          poly(ctx, [W / 2, y0 - 26, W / 2 - w * 0.75, y0 + 64, W / 2 - w * 0.2, y0 + 58], css(lighten(leaf, 0.12), 0.8));
        }
      } else {
        // Branches into the crown, then overlapping leaf clusters lit from the upper left.
        poly(ctx, [W / 2 - 6, H * 0.55, W / 2 - 50, H * 0.4, W / 2 - 42, H * 0.37, W / 2, H * 0.5], css(wood), out, 5);
        poly(ctx, [W / 2 + 4, H * 0.52, W / 2 + 54, H * 0.36, W / 2 + 46, H * 0.33, W / 2 - 2, H * 0.47], css(wood), out, 5);
        const blobs: [number, number, number][] = [[-0.3, 0.14, 0.36], [0.3, 0.12, 0.38], [0, 0.04, 0.48], [-0.16, -0.14, 0.38], [0.18, -0.12, 0.36], [0, -0.24, 0.32]];
        for (const [bx, by, br] of blobs) shadedEllipse(ctx, W / 2 + bx * W * 0.75, H * 0.36 + by * H * 0.5, br * W * 0.55, br * W * 0.5, leaf, darken(leaf, 0.6), 6);
        for (let i = 0; i < 14; i++) {
          ctx.fillStyle = css(lighten(leaf, 0.25), 0.55);
          ctx.beginPath();
          ctx.arc(W / 2 - 60 + r() * 90, 50 + r() * 110, 6 + r() * 8, 0, TAU);
          ctx.fill();
        }
      }
      return { canvas: c, frames: single(W, H, W / 2, H - 4), tiles: 4.5, facing: "none" };
    }
    case "bush":
    case "water": {
      const W = 192, H = 128;
      const [c, ctx] = makeCanvas(W, H);
      if (category === "water") {
        for (let i = 0; i < 9; i++) {
          const x = 40 + r() * 112, h = 60 + r() * 60;
          ctx.strokeStyle = css(mix(leaf, 0x8a9a4a, 0.4));
          ctx.lineWidth = 6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, H - 4);
          ctx.quadraticCurveTo(x + 8, H - h * 0.5, x + (r() - 0.5) * 30, H - h);
          ctx.stroke();
        }
        return { canvas: c, frames: single(W, H, W / 2, H - 4), tiles: 1.2, facing: "none" };
      }
      const blobs = 5;
      for (let i = 0; i < blobs; i++) {
        const x = W / 2 + (i - (blobs - 1) / 2) * 30 + (r() - 0.5) * 10;
        const y = H - 40 - Math.sin((i / (blobs - 1)) * Math.PI) * 26;
        shadedEllipse(ctx, x, y, 38, 34, leaf, darken(leaf, 0.6), 5);
      }
      if (r() < 0.6) {
        const berry = [0xe2484a, 0xffd24a, 0xb06aff][Math.floor(r() * 3)]!;
        for (let i = 0; i < 6; i++) shadedEllipse(ctx, 40 + r() * 112, 30 + r() * 60, 6, 6, berry, darken(berry, 0.5), 2);
      }
      return { canvas: c, frames: single(W, H, W / 2, H - 6), tiles: 1.3, facing: "none" };
    }
    case "rock": {
      const W = 192, H = 144;
      const [c, ctx] = makeCanvas(W, H);
      const pts: number[] = [];
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (i / (n - 1)) * Math.PI;
        const rr = 0.8 + r() * 0.2;
        pts.push(W / 2 + Math.cos(a) * 80 * rr, H - 10 + Math.sin(a) * 110 * rr);
      }
      const g = ctx.createLinearGradient(0, 20, W, H);
      g.addColorStop(0, css(lighten(rock, 0.3)));
      g.addColorStop(1, css(darken(rock, 0.3)));
      poly(ctx, pts, "", out, 6);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.stroke();
      if (!look.indoor) {
        ctx.fillStyle = css(mix(leaf, 0x9ac04a, 0.3), 0.85);
        ctx.beginPath();
        ctx.ellipse(W / 2 - 10, 46, 46, 16, -0.1, 0, TAU);
        ctx.fill();
      }
      return { canvas: c, frames: single(W, H, W / 2, H - 8), tiles: 1.3, facing: "none" };
    }
    case "small": {
      const W = 128, H = 96;
      const [c, ctx] = makeCanvas(W, H);
      ctx.lineCap = "round";
      for (let i = 0; i < 9; i++) {
        const x = 30 + r() * 68, h = 30 + r() * 40;
        ctx.strokeStyle = css(i % 2 ? leaf : lighten(leaf, 0.15));
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, H - 4);
        ctx.quadraticCurveTo(x, H - h * 0.6, x + (r() - 0.5) * 24, H - h);
        ctx.stroke();
      }
      const fc = [0xffffff, 0xffd84a, 0xff7aa8, 0x8ab4ff][Math.floor(r() * 4)]!;
      for (let i = 0; i < 3; i++) shadedEllipse(ctx, 34 + r() * 60, H - 40 - r() * 26, 8, 8, fc, darken(fc, 0.6), 3);
      return { canvas: c, frames: single(W, H, W / 2, H - 4), tiles: 0.7, facing: "none" };
    }
    case "structure": {
      const W = 320, H = 320;
      const [c, ctx] = makeCanvas(W, H);
      if (look.indoor) {
        ctx.fillStyle = css(rock);
        ctx.strokeStyle = out;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(40, H - 6);
        ctx.lineTo(40, 120);
        ctx.arc(W / 2, 120, W / 2 - 40, Math.PI, 0);
        ctx.lineTo(W - 40, H - 6);
        ctx.lineTo(W - 90, H - 6);
        ctx.lineTo(W - 90, 130);
        ctx.arc(W / 2, 130, W / 2 - 90, 0, Math.PI, true);
        ctx.lineTo(90, H - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        return { canvas: c, frames: single(W, H, W / 2, H - 6), tiles: 4.5, facing: "none" };
      }
      ctx.lineJoin = "round";
      poly(ctx, [50, H - 6, 50, 150, W - 50, 150, W - 50, H - 6], css(lighten(wood, 0.25)), out, 7);
      poly(ctx, [24, 160, W / 2, 40, W - 24, 160], css(mix(0xb0503a, look.rock, 0.3)), out, 7);
      ctx.fillStyle = css(darken(wood, 0.3));
      rrect(ctx, W / 2 - 30, H - 110, 60, 104, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd98a";
      rrect(ctx, 76, 186, 44, 40, 6);
      ctx.fill();
      ctx.stroke();
      rrect(ctx, W - 120, 186, 44, 40, 6);
      ctx.fill();
      ctx.stroke();
      return { canvas: c, frames: single(W, H, W / 2, H - 6), tiles: 4.2, facing: "none" };
    }
    case "light": {
      const W = 96, H = 256;
      const [c, ctx] = makeCanvas(W, H);
      poly(ctx, [W / 2 - 6, H - 4, W / 2 - 6, 70, W / 2 + 6, 70, W / 2 + 6, H - 4], css(darken(wood, 0.2)), out, 5);
      const glow = ctx.createRadialGradient(W / 2, 56, 2, W / 2, 56, 44);
      glow.addColorStop(0, "rgba(255,230,150,0.9)");
      glow.addColorStop(1, "rgba(255,180,80,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, 120);
      ctx.fillStyle = "#ffe08a";
      ctx.strokeStyle = out;
      ctx.lineWidth = 5;
      rrect(ctx, W / 2 - 18, 34, 36, 44, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = css(darken(wood, 0.4));
      ctx.fillRect(W / 2 - 22, 28, 44, 8);
      return { canvas: c, frames: single(W, H, W / 2, H - 4), tiles: 2.4, facing: "none", light: { r: 4, color: "#ffc66b" } };
    }
    case "hanging": {
      const W = 64, H = 256;
      const [c, ctx] = makeCanvas(W, H);
      ctx.strokeStyle = css(darken(leaf, 0.15));
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(W / 2, 0);
      for (let y = 0; y < H - 20; y += 20) ctx.quadraticCurveTo(W / 2 + (y % 40 ? 10 : -10), y + 10, W / 2, y + 20);
      ctx.stroke();
      for (let y = 20; y < H - 20; y += 26) shadedEllipse(ctx, W / 2 + (r() < 0.5 ? -10 : 10), y, 11, 7, leaf, darken(leaf, 0.5), 3);
      return { canvas: c, frames: single(W, H, W / 2, 0), tiles: 3, facing: "none" };
    }
    case "container":
    case "furniture":
    case "wall":
    case "sign":
    default: {
      const W = 128, H = 128;
      const [c, ctx] = makeCanvas(W, H);
      ctx.lineJoin = "round";
      if (category === "sign") {
        poly(ctx, [W / 2 - 6, H - 4, W / 2 - 6, 40, W / 2 + 6, 40, W / 2 + 6, H - 4], css(darken(wood, 0.2)), out, 5);
        poly(ctx, [16, 24, W - 24, 24, W - 8, 46, W - 24, 68, 16, 68], css(lighten(wood, 0.2)), out, 6);
      } else if (category === "wall") {
        poly(ctx, [30, 6, W - 30, 6, W - 30, H - 20, W / 2, H - 40, 30, H - 20], css(mix(0x9a2a3a, wood, 0.2)), out, 6);
        ctx.fillStyle = "#ffd24a";
        ctx.beginPath();
        ctx.arc(W / 2, 46, 12, 0, TAU);
        ctx.fill();
        return { canvas: c, frames: single(W, H, W / 2, 0), tiles: 1.6, facing: "none" };
      } else if (category === "furniture") {
        poly(ctx, [12, 50, W - 12, 50, W - 12, 64, 12, 64], css(lighten(wood, 0.15)), out, 5);
        poly(ctx, [22, 64, 32, 64, 32, H - 4, 22, H - 4], css(wood), out, 4);
        poly(ctx, [W - 32, 64, W - 22, 64, W - 22, H - 4, W - 32, H - 4], css(wood), out, 4);
      } else {
        // Crate.
        const col = lighten(wood, 0.1);
        ctx.fillStyle = css(col);
        ctx.strokeStyle = out;
        ctx.lineWidth = 6;
        rrect(ctx, 14, 26, W - 28, H - 30, 6);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = css(darken(col, 0.35));
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(22, 34);
        ctx.lineTo(W - 22, H - 12);
        ctx.moveTo(W - 22, 34);
        ctx.lineTo(22, H - 12);
        ctx.stroke();
        ctx.strokeStyle = out;
        ctx.lineWidth = 6;
        rrect(ctx, 14, 26, W - 28, H - 30, 6);
        ctx.stroke();
      }
      return { canvas: c, frames: single(W, H, W / 2, H - 4), tiles: 1, facing: "none" };
    }
  }
}

/* ---------------------------------------------------------------- objects */

/**
 * World objects (chests, doors, switches...). Stateful types get frames for
 * their states side by side in one canvas.
 */
export function objectArt(type: string, look: BiomeLook, accent: number): PlaceholderArt {
  const S = 128;
  const out = css(darken(mix(look.rock, 0x1a1428, 0.5), 0.6));
  const wood = look.wood, rock = look.rock;
  const states = (names: AnimName[], draw: (ctx: Ctx, name: AnimName) => void, tiles = 1, py = S - 4): PlaceholderArt => {
    const [c, ctx] = makeCanvas(S * names.length, S);
    const frames: Partial<Record<AnimName, Frame[]>> = {};
    names.forEach((n, i) => {
      ctx.save();
      ctx.translate(i * S, 0);
      ctx.lineJoin = "round";
      draw(ctx, n);
      ctx.restore();
      frames[n] = [{ x: i * S, y: 0, w: S, h: S, px: S / 2, py }];
    });
    frames.idle = frames[names[0]!];
    return { canvas: c, frames, tiles, facing: "none" };
  };
  switch (type) {
    case "chest":
      return states(["closed", "open"], (ctx, n) => {
        const gold = 0xe8b84a;
        poly(ctx, [16, 60, 112, 60, 112, 120, 16, 120], css(wood), out, 6);
        ctx.fillStyle = css(gold);
        ctx.fillRect(16, 84, 96, 8);
        if (n === "open") {
          poly(ctx, [16, 60, 112, 60, 104, 20, 24, 20], css(darken(wood, 0.25)), out, 6);
          const g = ctx.createRadialGradient(64, 60, 2, 64, 60, 46);
          g.addColorStop(0, "rgba(255,240,170,0.95)");
          g.addColorStop(1, "rgba(255,200,80,0)");
          ctx.fillStyle = g;
          ctx.fillRect(10, 10, 108, 60);
        } else {
          ctx.beginPath();
          ctx.moveTo(16, 62);
          ctx.quadraticCurveTo(64, 20, 112, 62);
          ctx.closePath();
          ctx.fillStyle = css(lighten(wood, 0.12));
          ctx.fill();
          ctx.strokeStyle = out;
          ctx.lineWidth = 6;
          ctx.stroke();
          shadedEllipse(ctx, 64, 74, 10, 12, gold, 0x5a3a10, 4);
        }
      }, 1);
    case "door":
    case "laser_gate":
      return states(["closed", "open"], (ctx, n) => {
        if (type === "laser_gate") {
          for (const x of [16, 104]) poly(ctx, [x, 8, x + 10, 8, x + 10, 124, x, 124], css(0x5a5a6a), out, 4);
          if (n === "closed") {
            const g = ctx.createLinearGradient(0, 0, 0, 128);
            g.addColorStop(0, "rgba(255,80,120,0.9)");
            g.addColorStop(1, "rgba(255,80,120,0.9)");
            ctx.fillStyle = g;
            for (let y = 20; y < 124; y += 22) ctx.fillRect(26, y, 78, 5);
          }
          return;
        }
        poly(ctx, [10, 124, 10, 30, 64, 4, 118, 30, 118, 124], css(rock), out, 6);
        if (n === "closed") {
          poly(ctx, [24, 124, 24, 38, 64, 18, 104, 38, 104, 124], css(darken(wood, 0.1)), out, 5);
          ctx.strokeStyle = css(darken(wood, 0.4));
          ctx.lineWidth = 4;
          for (const x of [50, 78]) {
            ctx.beginPath();
            ctx.moveTo(x, 30);
            ctx.lineTo(x, 122);
            ctx.stroke();
          }
          shadedEllipse(ctx, 64, 80, 9, 11, 0xe8b84a, 0x4a3010, 3);
        } else {
          poly(ctx, [24, 124, 24, 38, 64, 18, 104, 38, 104, 124], "#120c14");
        }
      }, 2.2);
    case "switch":
      return states(["off", "on"], (ctx, n) => {
        poly(ctx, [30, 100, 98, 100, 98, 124, 30, 124], css(rock), out, 5);
        const a = n === "on" ? 0.5 : -0.5;
        ctx.save();
        ctx.translate(64, 104);
        ctx.rotate(a);
        poly(ctx, [-5, 0, 5, 0, 5, -60, -5, -60], css(darken(wood, 0.1)), out, 4);
        shadedEllipse(ctx, 0, -64, 12, 12, n === "on" ? accent : 0xc84a4a, 0x2a1a1a, 4);
        ctx.restore();
      }, 1);
    case "pressure_plate":
      return states(["off", "on"], (ctx, n) => {
        const y = n === "on" ? 112 : 104;
        poly(ctx, [14, 124, 114, 124, 114, 116, 14, 116], css(darken(rock, 0.3)), out, 4);
        poly(ctx, [22, 116, 106, 116, 100, y, 28, y], css(n === "on" ? accent : rock), out, 4);
      }, 0.6, 124);
    case "torch":
    case "checkpoint":
    case "campfire":
    case "altar":
      return states(["off", "on"], (ctx, n) => {
        if (type === "campfire") {
          for (const a of [-0.5, 0.5, 0]) {
            ctx.save();
            ctx.translate(64, 116);
            ctx.rotate(a);
            poly(ctx, [-40, -6, 40, -6, 40, 6, -40, 6], css(wood), out, 4);
            ctx.restore();
          }
        } else if (type === "altar") {
          poly(ctx, [24, 124, 30, 70, 98, 70, 104, 124], css(rock), out, 6);
          poly(ctx, [16, 70, 112, 70, 112, 58, 16, 58], css(lighten(rock, 0.15)), out, 6);
        } else {
          poly(ctx, [56, 124, 58, 52, 70, 52, 72, 124], css(type === "checkpoint" ? rock : darken(wood, 0.1)), out, 5);
          poly(ctx, [40, 52, 88, 52, 80, 34, 48, 34], css(darken(rock, 0.1)), out, 5);
        }
        if (n === "on") {
          const fy = type === "campfire" ? 98 : type === "altar" ? 42 : 24;
          const g = ctx.createRadialGradient(64, fy, 2, 64, fy, 40);
          g.addColorStop(0, "rgba(255,250,200,1)");
          g.addColorStop(0.35, "rgba(255,170,60,0.9)");
          g.addColorStop(1, "rgba(255,90,30,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(64, fy - 36);
          ctx.quadraticCurveTo(92, fy, 64, fy + 14);
          ctx.quadraticCurveTo(36, fy, 64, fy - 36);
          ctx.fill();
        }
      }, type === "checkpoint" ? 1.6 : 1.2);
    case "portal":
      return states(["on"], (ctx) => {
        for (let i = 5; i > 0; i--) {
          ctx.fillStyle = css(mix(accent, 0x6a3aff, i / 5), 0.25 + (5 - i) * 0.12);
          ctx.beginPath();
          ctx.ellipse(64, 68, 12 + i * 9, 18 + i * 10, 0, 0, TAU);
          ctx.fill();
        }
      }, 2, 124);
    case "spikes":
      return states(["idle"], (ctx) => {
        for (let i = 0; i < 4; i++) poly(ctx, [10 + i * 27, 124, 23 + i * 27, 70, 36 + i * 27, 124], css(lighten(rock, 0.3)), out, 4);
      }, 1);
    case "saw":
      return states(["idle"], (ctx) => {
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU, rr = i % 2 ? 46 : 58;
          ctx.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fillStyle = "#c8ccd4";
        ctx.fill();
        ctx.strokeStyle = "#2a2a34";
        ctx.lineWidth = 4;
        ctx.stroke();
        shadedEllipse(ctx, 64, 64, 14, 14, 0x6a6a74, 0x2a2a34, 4);
      }, 1.4, 64);
    case "bounce_pad":
      return states(["idle"], (ctx) => {
        poly(ctx, [14, 124, 114, 124, 104, 100, 24, 100], css(darken(rock, 0.2)), out, 5);
        shadedEllipse(ctx, 64, 98, 44, 12, accent, darken(accent, 0.6), 5);
      }, 0.7);
    case "pylon":
      return states(["on", "off"], (ctx, n) => {
        poly(ctx, [40, 124, 88, 124, 80, 104, 48, 104], css(rock), out, 5);
        poly(ctx, [64, 10, 86, 60, 64, 104, 42, 60], css(n === "on" ? accent : darken(accent, 0.6)), out, 5);
      }, 1.6);
    case "push_block":
    case "breakable":
    case "crusher":
    case "moving_platform":
    case "falling_platform":
    case "flame_jet":
    case "sign":
    case "pickup":
    case "ladder":
    default: {
      if (type === "breakable" || type === "push_block") return propArt("container", look, type);
      if (type === "sign") return propArt("sign", look, type);
      return states(["idle"], (ctx) => {
        const col = type === "crusher" ? darken(rock, 0.1) : type === "flame_jet" ? darken(rock, 0.2) : lighten(wood, 0.1);
        ctx.fillStyle = css(col);
        ctx.strokeStyle = out;
        ctx.lineWidth = 6;
        rrect(ctx, 6, type === "flame_jet" ? 84 : 6, 116, type === "flame_jet" ? 40 : 116, 10);
        ctx.fill();
        ctx.stroke();
        if (type === "crusher") {
          for (let i = 0; i < 5; i++) poly(ctx, [10 + i * 22, 118, 21 + i * 22, 126, 32 + i * 22, 118], css(lighten(rock, 0.3)), out, 3);
        }
      }, 1);
    }
  }
}
