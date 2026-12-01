/**
 * Procedural canvas textures: seamless surfaces for terrain without a library
 * texture, particle and light sprites, and backdrop silhouettes. Everything is
 * seeded so a game always looks the same.
 */
import { hashStr, rng } from "./hash";
import { css, darken, lighten, mix } from "./color";
import type { Surface } from "./biomes";

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** Draw with wrap-around so the texture tiles seamlessly. */
function wrap(size: number, x: number, y: number, r: number, fn: (x: number, y: number) => void): void {
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const px = x + dx * size, py = y + dy * size;
      if (px + r < 0 || py + r < 0 || px - r > size || py - r > size) continue;
      fn(px, py);
    }
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

/** Seamless painted surface. `size` is the canvas size in pixels. */
export function surfaceCanvas(style: Surface, base: number, seed: string, size = 256): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const r = rng(hashStr(seed + style));
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, size, size);
  // Large soft tonal variation first, so nothing reads as a flat fill.
  for (let i = 0; i < 22; i++) {
    const x = r() * size, y = r() * size, rad = size * (0.1 + r() * 0.2);
    const tone = r() < 0.5 ? darken(base, 0.08 + r() * 0.1) : lighten(base, 0.05 + r() * 0.08);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = css(tone);
    wrap(size, x, y, rad, (px, py) => blob(ctx, px, py, rad, rad * (0.6 + r() * 0.4), r() * 3));
  }
  ctx.globalAlpha = 1;
  const S = size / 256;
  switch (style) {
    case "brick":
    case "tiles": {
      const rows = style === "brick" ? 8 : 4, cols = style === "brick" ? 4 : 4;
      const bh = size / rows, bw = size / cols;
      for (let row = 0; row < rows; row++) {
        const off = style === "brick" && row % 2 ? bw / 2 : 0;
        for (let col = -1; col < cols; col++) {
          const x = col * bw + off, y = row * bh;
          const tone = mix(base, r() < 0.5 ? 0x000000 : 0xffffff, r() * 0.12);
          ctx.fillStyle = css(tone);
          const g = 3 * S;
          roundRect(ctx, x + g, y + g, bw - g * 2, bh - g * 2, 4 * S);
          ctx.fill();
          ctx.fillStyle = css(lighten(tone, 0.12), 0.6);
          ctx.fillRect(x + g * 1.5, y + g * 1.2, bw - g * 3, 2 * S);
          ctx.fillStyle = css(darken(tone, 0.25), 0.5);
          ctx.fillRect(x + g * 1.5, y + bh - g * 2.2, bw - g * 3, 2 * S);
          if (r() < 0.25) crack(ctx, r, x + bw * 0.3, y + bh * 0.4, bw * 0.4, darken(tone, 0.4), S);
        }
      }
      break;
    }
    case "wood": {
      const planks = 4, ph = size / planks;
      for (let i = 0; i < planks; i++) {
        const tone = mix(base, r() < 0.5 ? 0x000000 : 0xffffff, r() * 0.12);
        ctx.fillStyle = css(tone);
        ctx.fillRect(0, i * ph + 1.5 * S, size, ph - 3 * S);
        ctx.strokeStyle = css(darken(tone, 0.2), 0.5);
        ctx.lineWidth = 1.5 * S;
        for (let k = 0; k < 5; k++) {
          const y = i * ph + (0.2 + r() * 0.6) * ph;
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (let x = 0; x <= size; x += 16 * S) ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 2 * 2 + k) * 2 * S);
          ctx.stroke();
        }
        ctx.fillStyle = css(darken(tone, 0.45));
        ctx.fillRect(0, i * ph, size, 1.5 * S);
      }
      break;
    }
    case "metal": {
      const n = 2, pw = size / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const tone = mix(base, r() < 0.5 ? 0x000000 : 0xffffff, r() * 0.08);
          const x = i * pw, y = j * pw;
          ctx.fillStyle = css(tone);
          ctx.fillRect(x + 2 * S, y + 2 * S, pw - 4 * S, pw - 4 * S);
          ctx.strokeStyle = css(lighten(tone, 0.2), 0.7);
          ctx.lineWidth = 2 * S;
          ctx.strokeRect(x + 4 * S, y + 4 * S, pw - 8 * S, pw - 8 * S);
          ctx.fillStyle = css(darken(tone, 0.35));
          for (const [ax, ay] of [[10, 10], [pw - 10, 10], [10, pw - 10], [pw - 10, pw - 10]] as const) {
            ctx.beginPath();
            ctx.arc(x + ax * (ax > 20 ? 1 : S), y + ay * (ay > 20 ? 1 : S), 3 * S, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      break;
    }
    case "rock":
    case "basalt":
    case "crystal": {
      for (let i = 0; i < 26; i++) {
        const x = r() * size, y = r() * size, rad = (10 + r() * 22) * S;
        const tone = mix(base, r() < 0.5 ? 0x000000 : 0xffffff, 0.06 + r() * 0.12);
        wrap(size, x, y, rad, (px, py) => {
          ctx.fillStyle = css(tone);
          facet(ctx, r, px, py, rad);
          ctx.fillStyle = css(lighten(tone, 0.18), 0.6);
          blob(ctx, px - rad * 0.25, py - rad * 0.3, rad * 0.45, rad * 0.25, -0.4);
        });
      }
      if (style === "crystal") {
        for (let i = 0; i < 6; i++) {
          const x = r() * size, y = r() * size;
          ctx.fillStyle = css(lighten(mix(base, 0xb07aff, 0.5), 0.3), 0.5);
          wrap(size, x, y, 16 * S, (px, py) => facet(ctx, r, px, py, 8 * S));
        }
      }
      for (let i = 0; i < 5; i++) crack(ctx, r, r() * size, r() * size, (30 + r() * 40) * S, darken(base, 0.45), S);
      break;
    }
    case "sand":
    case "snow": {
      ctx.strokeStyle = css(style === "sand" ? darken(base, 0.12) : mix(base, 0x7a9ad8, 0.25), 0.45);
      ctx.lineWidth = 2 * S;
      for (let i = 0; i < 14; i++) {
        const y = r() * size, x = r() * size, len = (40 + r() * 60) * S;
        wrap(size, x, y, len, (px, py) => {
          ctx.beginPath();
          ctx.moveTo(px - len / 2, py);
          ctx.quadraticCurveTo(px, py - 6 * S, px + len / 2, py);
          ctx.stroke();
        });
      }
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = css(r() < 0.5 ? darken(base, 0.18) : lighten(base, 0.25), 0.6);
        ctx.fillRect(r() * size, r() * size, 1.6 * S, 1.6 * S);
      }
      break;
    }
    case "candy": {
      for (let i = 0; i < 40; i++) {
        const x = r() * size, y = r() * size;
        const col = [0xff6fae, 0x7ae0ff, 0xfff07a, 0x9aff9a, 0xffffff][Math.floor(r() * 5)]!;
        ctx.fillStyle = css(col);
        wrap(size, x, y, 8, (px, py) => {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(r() * 3);
          roundRect(ctx, -6 * S, -2 * S, 12 * S, 4 * S, 2 * S);
          ctx.fill();
          ctx.restore();
        });
      }
      break;
    }
    case "grass": {
      for (let i = 0; i < 260; i++) {
        const x = r() * size, y = r() * size, len = (5 + r() * 9) * S;
        const tone = r() < 0.5 ? darken(base, 0.2 + r() * 0.15) : lighten(base, 0.12 + r() * 0.15);
        ctx.strokeStyle = css(tone, 0.8);
        ctx.lineWidth = 1.6 * S;
        wrap(size, x, y, len, (px, py) => {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px + 2 * S, py - len * 0.6, px + (r() - 0.5) * 6 * S, py - len);
          ctx.stroke();
        });
      }
      for (let i = 0; i < 10; i++) {
        const x = r() * size, y = r() * size;
        ctx.fillStyle = css(mix(base, 0x8a8a80, 0.6));
        wrap(size, x, y, 6, (px, py) => blob(ctx, px, py, (3 + r() * 3) * S, (2 + r() * 2) * S, 0));
      }
      break;
    }
    case "soil":
    default: {
      ctx.strokeStyle = css(darken(base, 0.22), 0.35);
      ctx.lineWidth = 3 * S;
      for (let i = 0; i < 6; i++) {
        const y = r() * size;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= size; x += 32 * S) ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 2 + i) * 6 * S);
        ctx.stroke();
      }
      for (let i = 0; i < 34; i++) {
        const x = r() * size, y = r() * size, rad = (2.5 + r() * 6) * S;
        const tone = mix(base, r() < 0.6 ? 0x9a9488 : 0x2a1e14, 0.4 + r() * 0.3);
        wrap(size, x, y, rad, (px, py) => {
          ctx.fillStyle = css(tone);
          blob(ctx, px, py, rad, rad * 0.75, r());
          ctx.fillStyle = css(lighten(tone, 0.3), 0.6);
          blob(ctx, px - rad * 0.3, py - rad * 0.3, rad * 0.35, rad * 0.25, 0);
        });
      }
      break;
    }
  }
  // Fine grain so close-ups never look flat.
  for (let i = 0; i < 900 * S * S; i++) {
    ctx.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.05)";
    ctx.fillRect(r() * size, r() * size, 1.5 * S, 1.5 * S);
  }
  return c;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number): void {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function facet(ctx: CanvasRenderingContext2D, r: () => number, x: number, y: number, rad: number): void {
  const n = 5 + Math.floor(r() * 3);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.4;
    const rr = rad * (0.7 + r() * 0.3);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function crack(ctx: CanvasRenderingContext2D, r: () => number, x: number, y: number, len: number, col: number, S: number): void {
  ctx.strokeStyle = css(col, 0.55);
  ctx.lineWidth = 1.5 * S;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let cx = x, cy = y;
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    cx += len / steps;
    cy += (r() - 0.5) * len * 0.35;
    ctx.lineTo(cx, cy);
  }
  ctx.stroke();
}

/* --------------------------------------------------------------- sprites */

/** White radial falloff, used for lights, glows and soft particles. */
export function glowCanvas(size = 128, hardness = 0): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // Quadratic-ish falloff reads as a real light rather than a disc.
  const stops = hardness > 0
    ? [[0, 1], [hardness, 1], [Math.min(1, hardness + 0.25), 0.4], [1, 0]]
    : [[0, 1], [0.25, 0.72], [0.5, 0.33], [0.75, 0.1], [1, 0]];
  for (const [o, a] of stops) g.addColorStop(o!, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function shadowCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(128, 64);
  const g = ctx.createRadialGradient(64, 32, 0, 64, 32, 64);
  g.addColorStop(0, "rgba(0,0,0,0.55)");
  g.addColorStop(0.5, "rgba(0,0,0,0.35)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.setTransform(1, 0, 0, 0.5, 0, 16);
  ctx.fillStyle = g;
  ctx.fillRect(0, -32, 128, 128);
  return c;
}

export type ParticleShape = "dot" | "spark" | "ring" | "smoke" | "leaf" | "petal" | "flake" | "streak" | "star" | "slash" | "square" | "bubble" | "shard";

export function particleCanvas(shape: ParticleShape): HTMLCanvasElement {
  const s = 64;
  const [c, ctx] = makeCanvas(s, s);
  ctx.translate(s / 2, s / 2);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  switch (shape) {
    case "dot": {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.4, "rgba(255,255,255,0.8)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-32, -32, 64, 64);
      break;
    }
    case "smoke": {
      const r = rng(9);
      for (let i = 0; i < 7; i++) {
        const x = (r() - 0.5) * 24, y = (r() - 0.5) * 24, rad = 10 + r() * 10;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, "rgba(255,255,255,0.5)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(-32, -32, 64, 64);
      }
      break;
    }
    case "spark": {
      const g = ctx.createLinearGradient(-30, 0, 30, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.7, "rgba(255,255,255,1)");
      g.addColorStop(1, "rgba(255,255,255,0.9)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "streak": {
      const g = ctx.createLinearGradient(0, -30, 0, 30);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(255,255,255,0.9)");
      ctx.fillStyle = g;
      ctx.fillRect(-1.5, -30, 3, 60);
      break;
    }
    case "ring": {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 10;
      ctx.stroke();
      break;
    }
    case "bubble": {
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(-9, -10, 6, 4, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "leaf": {
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.quadraticCurveTo(0, -18, 26, 0);
      ctx.quadraticCurveTo(0, 18, -26, 0);
      ctx.fill();
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
      break;
    }
    case "petal": {
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "flake": {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.6, "rgba(255,255,255,0.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "star": {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i % 2 ? 6 : 30;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "slash": {
      // Crescent: bright leading edge fading toward the inside.
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 31);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.75, "rgba(255,255,255,0.55)");
      g.addColorStop(1, "rgba(255,255,255,1)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 31, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.arc(6, 0, 23, Math.PI * 0.5, -Math.PI * 0.5, true);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "shard": {
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(0, -10);
      ctx.lineTo(24, 0);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "square":
    default:
      ctx.fillRect(-20, -20, 40, 40);
  }
  return c;
}

/**
 * Backdrop silhouette layer, drawn light so a multiply tint by the palette
 * colour lands close to that colour. Tiles horizontally.
 */
export function backdropCanvas(depth: "far" | "mid" | "near", indoor: boolean, seed: string, w = 1024, h = 512): HTMLCanvasElement {
  const c = backdropInner(depth, indoor, seed, w, h);
  // Transparent edge rows: a tiling sprite wraps vertically too, and an opaque
  // bottom row would bleed into the top edge as a thin line.
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, w, 3);
  ctx.clearRect(0, h - 3, w, 3);
  return c;
}

function backdropInner(depth: "far" | "mid" | "near", indoor: boolean, seed: string, w: number, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  const r = rng(hashStr(seed + depth));
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  const ridge = (x: number, base: number, amp: number, freqs: number[]) =>
    base + freqs.reduce((s, f, i) => s + Math.sin((x / w) * Math.PI * 2 * f + ph[i % 4]!) * amp / (i + 1), 0);
  const fillGrad = (top: number) => {
    const g = ctx.createLinearGradient(0, top, 0, h);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#cfcfcf");
    ctx.fillStyle = g;
  };
  if (indoor) {
    // Arches and pillars: architecture rather than landscape.
    const n = depth === "far" ? 4 : depth === "mid" ? 3 : 5;
    fillGrad(h * 0.1);
    ctx.fillRect(0, depth === "near" ? h * 0.82 : h * 0.6, w, h);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (w / n), pw = depth === "near" ? 50 : 70, top = depth === "far" ? h * 0.15 : h * 0.05;
      if (depth === "near") {
        const rh = 30 + r() * 60;
        ctx.beginPath();
        ctx.ellipse(x, h * 0.84, 60 + r() * 50, rh, 0, Math.PI, 0);
        ctx.fill();
        continue;
      }
      ctx.fillRect(x - pw / 2, top, pw, h);
      ctx.fillRect(x - pw / 2 - 10, top, pw + 20, 18);
      if (depth === "far") {
        ctx.beginPath();
        ctx.moveTo(x + pw / 2, top + 40);
        ctx.arc(x + w / n / 2, top + 40 + w / n / 2 - pw / 2, w / n / 2 - pw / 2, Math.PI, 0);
        ctx.lineTo(x + w / n - pw / 2, top + 40);
        ctx.lineTo(x + w / n - pw / 2, top);
        ctx.lineTo(x + pw / 2, top);
        ctx.fill();
      }
    }
    return c;
  }
  fillGrad(h * 0.2);
  ctx.beginPath();
  ctx.moveTo(0, h);
  const step = 4;
  for (let x = 0; x <= w; x += step) {
    let y: number;
    if (depth === "far") {
      // Mountain ridge: sharp-ish peaks from absolute sines.
      y = ridge(x, h * 0.42, h * 0.16, [2, 5, 11]) - Math.abs(Math.sin((x / w) * Math.PI * 6 + ph[0]!)) * h * 0.14;
    } else if (depth === "mid") {
      y = ridge(x, h * 0.55, h * 0.1, [3, 7, 13]);
    } else {
      y = ridge(x, h * 0.66, h * 0.06, [4, 9, 17]);
    }
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  if (depth !== "far") {
    // Tree crowns on the ridge line: periodic positions so the layer tiles.
    const count = depth === "mid" ? 26 : 18;
    for (let i = 0; i < count; i++) {
      const x = (i / count) * w + r() * (w / count) * 0.6;
      const baseY = depth === "mid" ? ridge(x, h * 0.55, h * 0.1, [3, 7, 13]) : ridge(x, h * 0.66, h * 0.06, [4, 9, 17]);
      const th = (depth === "mid" ? 50 : 90) * (0.7 + r() * 0.6);
      const pine = r() < 0.5;
      for (const ox of [0, -w, w]) {
        const px = x + ox;
        if (px < -100 || px > w + 100) continue;
        if (pine) {
          ctx.beginPath();
          ctx.moveTo(px, baseY - th * 1.4);
          ctx.lineTo(px + th * 0.35, baseY + 4);
          ctx.lineTo(px - th * 0.35, baseY + 4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(px, baseY - th * 0.55, th * 0.42, 0, Math.PI * 2);
          ctx.arc(px - th * 0.3, baseY - th * 0.3, th * 0.3, 0, Math.PI * 2);
          ctx.arc(px + th * 0.3, baseY - th * 0.3, th * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(px - 3, baseY - th * 0.3, 6, th * 0.4);
        }
      }
    }
  }
  // Soft highlight along the top edge, like light catching the ridge.
  ctx.globalCompositeOperation = "source-atop";
  const hg = ctx.createLinearGradient(0, 0, 0, h);
  hg.addColorStop(0, "rgba(255,255,255,0)");
  hg.addColorStop(0.75, "rgba(0,0,0,0)");
  hg.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, w, h);
  return c;
}

/** A painted cumulus: overlapping puffs lit from above, white, tinted at runtime. */
export function cloudCanvas(seed: number): HTMLCanvasElement {
  const W = 320, H = 140;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(seed * 101 + 7);
  const puffs: [number, number, number][] = [];
  const n = 6 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const rad = 26 + Math.sin(t * Math.PI) * 30 + r() * 12;
    puffs.push([40 + t * (W - 80) + (r() - 0.5) * 20, H - 34 - Math.sin(t * Math.PI) * 30 - r() * 12, rad]);
  }
  // Shadowed underside first, then lit tops, so the cloud has volume.
  for (const [x, y, rad] of puffs) {
    const g = ctx.createRadialGradient(x, y + rad * 0.2, rad * 0.2, x, y, rad);
    g.addColorStop(0, "rgba(214,220,236,1)");
    g.addColorStop(0.85, "rgba(200,208,228,0.95)");
    g.addColorStop(1, "rgba(200,208,228,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y, rad] of puffs) {
    const g = ctx.createRadialGradient(x - rad * 0.25, y - rad * 0.35, 0, x, y - rad * 0.1, rad * 0.85);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.7, "rgba(255,255,255,0.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - rad * 0.1, rad * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  // Flat soft base.
  ctx.globalCompositeOperation = "destination-out";
  const fade = ctx.createLinearGradient(0, H - 26, 0, H);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, H - 26, W, 26);
  return c;
}

/** Thin paper grain used by the painted treatment. Tiles. */
export function grainCanvas(size = 256): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const r = rng(77);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (r() - 0.5) * 60;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Soft irregular puddle, white, for tinted hazard pools. */
export function poolCanvas(): HTMLCanvasElement {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(31);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, d = i === 0 ? 0 : 22 + r() * 10;
    const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, rad = i === 0 ? 46 : 22 + r() * 10;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.7, "rgba(255,255,255,0.85)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(20 + r() * 88, 20 + r() * 88, 5 + r() * 9, 3 + r() * 6, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}
