import { blend, lift, lumaOf, mute, seeded, sink, type Rand, type Tones } from "@gen/design";
import type { Surface } from "../assets/biomes";
import { makeCanvas } from "../assets/procedural";
import { fade, grainTile } from "./paint";

export type Matter = Surface | "asphalt" | "cobble" | "slab" | "plaza" | "roof" | "plate";

type G = CanvasRenderingContext2D;

interface Brush {
  g: G;
  S: number;
  r: Rand;
  t: Tones;
  c: string;
  dark: string;
  pale: string;
}

const wrapAt = (S: number, x: number, y: number, r: number, f: (x: number, y: number) => void): void => {
  for (const ox of [-S, 0, S])
    for (const oy of [-S, 0, S]) {
      const px = x + ox, py = y + oy;
      if (px + r > 0 && py + r > 0 && px - r < S && py - r < S) f(px, py);
    }
};

function chunk(b: Brush, x: number, y: number, rad: number, color: string, a: number, n = 7, flat = 0.75): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const an = (i / n) * Math.PI * 2 + b.r() * 0.5, k = rad * (0.7 + b.r() * 0.45);
    pts.push([Math.cos(an) * k, Math.sin(an) * k * flat]);
  }
  b.g.globalAlpha = a;
  b.g.fillStyle = color;
  wrapAt(b.S, x, y, rad * 1.3, (px, py) => {
    b.g.beginPath();
    pts.forEach(([dx, dy], i) => (i ? b.g.lineTo : b.g.moveTo).call(b.g, px + dx, py + dy));
    b.g.closePath();
    b.g.fill();
  });
  b.g.globalAlpha = 1;
}

function crack(b: Brush, x: number, y: number, len: number, w: number, color: string, a: number, dir = b.r() * 6.28): void {
  const pts: [number, number][] = [[0, 0]];
  let px = 0, py = 0, an = dir;
  for (let l = 0; l < len; ) {
    const s = len * (0.1 + b.r() * 0.16);
    an += (b.r() - 0.5) * 1.5;
    px += Math.cos(an) * s;
    py += Math.sin(an) * s;
    pts.push([px, py]);
    l += s;
  }
  b.g.globalAlpha = a;
  b.g.strokeStyle = color;
  b.g.lineWidth = w;
  b.g.lineCap = "round";
  b.g.lineJoin = "round";
  wrapAt(b.S, x, y, len, (ox, oy) => {
    b.g.beginPath();
    pts.forEach(([dx, dy], i) => (i ? b.g.lineTo : b.g.moveTo).call(b.g, ox + dx, oy + dy));
    b.g.stroke();
  });
  b.g.globalAlpha = 1;
}

function mottle(b: Brush, n: number, a: number): void {
  for (let i = 0; i < n; i++) {
    const x = b.r() * b.S, y = b.r() * b.S, rad = b.S * (0.1 + b.r() * 0.2), up = b.r() < 0.45;
    const col = up ? b.pale : b.dark;
    wrapAt(b.S, x, y, rad, (px, py) => {
      const gr = b.g.createRadialGradient(px, py, 0, px, py, rad);
      gr.addColorStop(0, fade(col, a * (up ? 0.6 : 1)));
      gr.addColorStop(1, fade(col, 0));
      b.g.fillStyle = gr;
      b.g.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }
}

function grit(b: Brush, k = 1): void {
  const { g, S, t } = b;
  if (t.family !== "grit") return;
  g.globalAlpha = (0.16 + t.grain * 0.4) * k;
  g.fillStyle = g.createPattern(grainTile("speck"), "repeat")!;
  g.fillRect(0, 0, S, S);
  g.globalAlpha = (0.14 + t.grain * 0.4) * k;
  g.drawImage(grainTile("scuff"), 0, 0, S, S);
  g.globalAlpha = 1;
}

function blocks(b: Brush, rows: number, cols: number, o: { gap: number; vary: number; off?: number; chip?: number; bevel?: number }): void {
  const { g, S, r, t, c } = b;
  const bh = S / rows, bw = S / cols;
  g.fillStyle = b.dark;
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? bw * (o.off ?? 0.5) : 0;
    for (let x = 0; x < cols; x++) {
      const v = (r() - 0.5) * o.vary;
      const col = v > 0 ? blend(c, b.pale, v) : blend(c, b.dark, -v);
      for (const ox of [0, -S]) {
        const px = x * bw + off + ox + o.gap / 2, py = y * bh + o.gap / 2, w = bw - o.gap, h = bh - o.gap;
        if (px > S || px + w < 0) continue;
        g.fillStyle = col;
        g.fillRect(px, py, w, h);
        if (t.family === "grit" && o.bevel) {
          g.fillStyle = fade(b.pale, 0.28);
          g.fillRect(px, py, w, Math.max(1, h * 0.09));
          g.fillRect(px + w - Math.max(1, w * 0.03), py, Math.max(1, w * 0.03), h);
          g.fillStyle = fade(b.dark, 0.35);
          g.fillRect(px, py + h - Math.max(1, h * 0.13), w, Math.max(1, h * 0.13));
        }
        if (o.chip && r() < o.chip) {
          g.fillStyle = b.dark;
          const cx = px + (r() < 0.5 ? 0 : w), cy = py + (r() < 0.5 ? 0 : h), s = Math.min(w, h) * (0.12 + r() * 0.22);
          g.beginPath();
          g.moveTo(cx - s, cy);
          g.lineTo(cx, cy - s);
          g.lineTo(cx + s, cy);
          g.lineTo(cx, cy + s);
          g.fill();
        }
      }
    }
  }
}

function strokesAt(b: Brush, n: number, len: number, w: number, color: string, a: number, ang: number, spread = 0.3): void {
  b.g.strokeStyle = color;
  b.g.lineWidth = w;
  b.g.lineCap = "round";
  b.g.globalAlpha = a;
  for (let i = 0; i < n; i++) {
    const x = b.r() * b.S, y = b.r() * b.S, l = len * (0.5 + b.r()), an = ang + (b.r() - 0.5) * spread;
    wrapAt(b.S, x, y, l, (px, py) => {
      b.g.beginPath();
      b.g.moveTo(px, py);
      b.g.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l);
      b.g.stroke();
    });
  }
  b.g.globalAlpha = 1;
}

function flat(b: Brush, m: Matter): void {
  const { g, S, c } = b;
  g.fillStyle = c;
  g.fillRect(0, 0, S, S);
  const deep = blend(c, b.dark, 0.13), high = blend(c, b.pale, 0.12);
  if (m === "brick" || m === "tiles" || m === "slab" || m === "plaza") {
    const n = m === "brick" ? 4 : 2;
    g.fillStyle = m === "brick" ? deep : high;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (m === "brick" ? b.r() < 0.35 : (x + y) % 2) g.fillRect((x * S) / n, (y * S) / n, S / n, S / n);
      }
  } else if (m === "metal" || m === "plate" || m === "wood") {
    g.fillStyle = deep;
    const n = m === "wood" ? 4 : 2;
    for (let i = 0; i < n; i++) g.fillRect(0, ((i + 1) * S) / n - S * 0.012, S, S * 0.012);
  } else if (m === "roof") {
    g.fillStyle = deep;
    for (let i = 0; i < 4; i++) g.fillRect(0, (i * S) / 4, S, S / 8);
  } else if (m !== "asphalt") {
    if (m === "crystal") for (let i = 0; i < 4; i++) chunk(b, b.r() * S, b.r() * S, S * (0.08 + b.r() * 0.12), i % 2 ? deep : high, 0.7, 4, 0.8);
  }
}

function inked(b: Brush, m: Matter): void {
  const { g, S, c, r, t } = b;
  g.fillStyle = c;
  g.fillRect(0, 0, S, S);
  const k = S / 256, ink = t.dark, w = (1.6 + t.line * 2.4) * k;
  const deep = blend(c, ink, 0.45);
  switch (m) {
    case "brick":
    case "plate":
    case "metal": {
      const rows = m === "brick" ? 8 : 2, cols = m === "brick" ? 4 : 2;
      b.dark = ink;
      const bh = S / rows, bw = S / cols;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const q = r();
          if (q < 0.42) {
            g.fillStyle = q < 0.14 ? ink : deep;
            const px = x * bw + (y % 2 && m === "brick" ? bw / 2 : 0);
            g.fillRect(px, y * bh, bw, bh);
            g.fillRect(px - S, y * bh, bw, bh);
          }
        }
      g.fillStyle = ink;
      for (let y = 0; y < rows; y++) {
        g.fillRect(0, y * bh - w / 2, S, w);
        for (let x = 0; x < cols; x++) if (r() < 0.8) g.fillRect((x * bw + (y % 2 && m === "brick" ? bw / 2 : 0)) % S, y * bh, w, bh);
      }
      if (m !== "brick") for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) for (const [ox, oy] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]] as const) {
        g.beginPath();
        g.arc((x + ox) * bw, (y + oy) * bh, w * 0.9, 0, 6.3);
        g.fill();
      }
      break;
    }
    case "cobble":
      cobble(b, 10, S * 0.0045, 0.36, blend(c, ink, 0.78));
      break;
    case "tiles":
    case "slab":
    case "plaza": {
      const n = m === "plaza" ? 3 : 6;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          if (r() < 0.2) {
            g.fillStyle = blend(c, ink, 0.12 + r() * 0.16);
            g.fillRect((x * S) / n, (y * S) / n, S / n, S / n);
          }
      g.fillStyle = ink;
      for (let i = 0; i < n; i++) {
        g.fillRect((i * S) / n - w / 2, 0, w, S);
        g.fillRect(0, (i * S) / n - w / 2, S, w);
      }
      for (let i = 0; i < 3; i++) crack(b, r() * S, r() * S, S * 0.2, w * 0.7, ink, 1);
      break;
    }
    case "wood":
    case "roof": {
      const n = m === "wood" ? 4 : 8;
      for (let i = 0; i < n; i++) {
        if (r() < 0.4) {
          g.fillStyle = deep;
          g.fillRect(0, (i * S) / n, S, S / n);
        }
        g.fillStyle = ink;
        g.fillRect(0, (i * S) / n - w / 2, S, w);
        g.fillRect(((i * 0.37 + 0.2) % 1) * S, (i * S) / n, w, S / n);
      }
      strokesAt(b, 14, S * 0.18, w * 0.55, ink, 0.9, 0, 0.04);
      break;
    }
    case "asphalt":
      strokesAt(b, 10, S * 0.09, w * 0.7, ink, 0.8, 0.8, 0.1);
      for (let i = 0; i < 3; i++) crack(b, r() * S, r() * S, S * 0.4, w * 0.8, ink, 1);
      break;
    case "grass":
      for (let i = 0; i < 7; i++) chunk(b, r() * S, r() * S, S * (0.03 + r() * 0.05), blend(c, deep, 0.45), 1, 11, 0.5);
      for (let i = 0; i < 16; i++) {
        const x = r() * S, y = r() * S;
        for (let n = 0; n < 4; n++) wrapAt(S, x + n * w * 2.4, y + (n % 2) * w, S * 0.05, (px, py) => {
          g.strokeStyle = n === 3 ? blend(c, t.light, 0.35) : blend(c, ink, 0.75);
          g.lineWidth = w * 0.6;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + (n - 1.5) * S * 0.006, py - S * (0.014 + (n % 3) * 0.006));
          g.stroke();
        });
      }
      break;
    case "sand":
    case "snow":
      for (let i = 0; i < 9; i++) crack(b, r() * S, r() * S, S * 0.28, w * 0.7, i % 3 ? deep : ink, 1, 0.1);
      break;
    default:
      for (let i = 0; i < 7; i++) chunk(b, r() * S, r() * S, S * (0.04 + r() * 0.09), blend(c, ink, 0.12 + r() * 0.16), 1, m === "crystal" ? 4 : 7, 0.7);
      for (let i = 0; i < 6; i++) crack(b, r() * S, r() * S, S * (0.08 + r() * 0.2), w * 0.55, blend(c, ink, 0.8), 1);
      for (let i = 0; i < 9; i++) {
        const x = r() * S, y = r() * S, n = 2 + r.int(1, 3);
        for (let q = 0; q < n; q++) wrapAt(S, x + q * w * 2.2, y + q * w * 0.4, S * 0.04, (px, py) => {
          g.strokeStyle = blend(c, ink, 0.7);
          g.lineWidth = w * 0.5;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px - S * 0.012, py + S * 0.02);
          g.stroke();
        });
      }
  }
}

function cobble(b: Brush, n: number, gap: number, vary: number, deep: string): void {
  const { g, S, c, r } = b, q = S / n;
  const jx: number[] = [], jy: number[] = [];
  for (let i = 0; i < n * n; i++) {
    jx.push((r() - 0.5) * q * 0.62);
    jy.push((r() - 0.5) * q * 0.62);
  }
  const at = (x: number, y: number): [number, number] => {
    const i = ((y + n) % n) * n + ((x + n) % n);
    return [x * q + (y % 2 ? q * 0.5 : 0) + jx[i]!, y * q + jy[i]!];
  };
  g.fillStyle = deep;
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const shift = y % 2 ? 1 : 0;
    const pts = [at(x, y), at(x + 1, y), at(x + (shift ? 1 : 0), y + 1), at(x - (shift ? 0 : 1), y + 1)];
    const mx = pts.reduce((a, p) => a + p[0], 0) / 4, my = pts.reduce((a, p) => a + p[1], 0) / 4;
    const v = (r() - 0.5) * vary, col = v > 0 ? blend(c, b.pale, v) : blend(c, b.dark, -v);
    for (const [k, dy, paint] of [[1, 0, col], [0.8, -0.05 * q, blend(col, b.pale, b.t.family === "grit" ? 0.14 : 0)]] as const) wrapAt(S, mx, my, q * 1.4, (px, py) => {
      g.fillStyle = paint;
      g.beginPath();
      const inset = pts.map(([ax, ay]): [number, number] => {
        const dx = ax - mx, dyy = ay - my, L = Math.hypot(dx, dyy) || 1;
        return [px + dx * k * (1 - gap / L), py + dyy * k * (1 - gap / L) + dy];
      });
      for (let i = 0; i < 4; i++) {
        const a = inset[i]!, z = inset[(i + 1) % 4]!;
        const m0: [number, number] = [a[0] * 0.78 + z[0] * 0.22, a[1] * 0.78 + z[1] * 0.22], m1: [number, number] = [a[0] * 0.22 + z[0] * 0.78, a[1] * 0.22 + z[1] * 0.78];
        if (i) g.lineTo(...m0);
        else g.moveTo(...m0);
        g.lineTo(...m1);
        g.quadraticCurveTo(z[0], z[1], z[0] * 0.78 + inset[(i + 2) % 4]![0] * 0.22, z[1] * 0.78 + inset[(i + 2) % 4]![1] * 0.22);
      }
      g.closePath();
      g.fill();
    });
  }
}

function worn(b: Brush, m: Matter): void {
  const { g, S, c, r } = b;
  const k = S / 256;
  g.fillStyle = c;
  g.fillRect(0, 0, S, S);
  switch (m) {
    case "brick":
      blocks(b, 12, 5, { gap: 3 * k, vary: 0.5, chip: 0.1, bevel: 1 });
      break;
    case "tiles":
      blocks(b, 5, 5, { gap: 2.4 * k, vary: 0.3, off: 0, chip: 0.14, bevel: 1 });
      break;
    case "slab":
      blocks(b, 4, 4, { gap: 2.6 * k, vary: 0.2, off: 0, chip: 0.1, bevel: 1 });
      break;
    case "cobble":
      cobble(b, 12, 3.4 * k, 0.5, blend(c, b.dark, 0.7));
      break;
    case "plaza":
      blocks(b, 6, 3, { gap: 2.2 * k, vary: 0.24, chip: 0.08, bevel: 1 });
      break;
    case "roof":
      blocks(b, 10, 7, { gap: 2 * k, vary: 0.34, bevel: 1 });
      break;
    case "metal":
    case "plate": {
      blocks(b, 2, 2, { gap: 3 * k, vary: 0.16, off: 0, bevel: 0.4 });
      g.fillStyle = b.dark;
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) for (let i = 0; i < 5; i++) for (const oy of [0.06, 0.94]) {
        g.fillStyle = b.dark;
        g.beginPath();
        g.arc((x + 0.1 + i * 0.2) * (S / 2), (y + oy) * (S / 2), 2.4 * k, 0, 6.3);
        g.fill();
        g.fillStyle = fade(b.pale, 0.6);
        g.fillRect((x + 0.1 + i * 0.2) * (S / 2), (y + oy) * (S / 2) - 2 * k, 1.4 * k, 1.4 * k);
      }
      const rust = blend(mute(blend("#7a4325", c, 0.35), 0.8), b.dark, 0.12);
      for (let i = 0; i < 9; i++) {
        const x = r() * S, y = r() * S, w = (4 + r() * 22) * k, h = (20 + r() * 60) * k;
        wrapAt(S, x, y, h, (px, py) => {
          const gr = g.createLinearGradient(0, py, 0, py + h);
          gr.addColorStop(0, fade(rust, 0.5));
          gr.addColorStop(1, fade(rust, 0));
          g.fillStyle = gr;
          g.fillRect(px, py, w, h);
        });
      }
      break;
    }
    case "wood": {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const v = (r() - 0.5) * 0.4;
        g.fillStyle = v > 0 ? blend(c, b.pale, v) : blend(c, b.dark, -v);
        g.fillRect(0, (i * S) / n, S, S / n);
        g.fillStyle = b.dark;
        g.fillRect(0, (i * S) / n, S, 3 * k);
        g.fillRect(((i * 0.41 + 0.15) % 1) * S, (i * S) / n, 2.5 * k, S / n);
        g.fillStyle = fade(b.pale, 0.2);
        g.fillRect(0, (i * S) / n + 3 * k, S, 2 * k);
      }
      strokesAt(b, 60, S * 0.2, 1.1 * k, b.dark, 0.35, 0, 0.03);
      break;
    }
    case "asphalt":
      mottle(b, 10, 0.3);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = fade(r() < 0.5 ? b.pale : b.dark, 0.3);
        g.fillRect(r() * S, r() * S, 1.6 * k, 1.6 * k);
      }
      for (let i = 0; i < 4; i++) crack(b, r() * S, r() * S, S * 0.4, 1.5 * k, b.dark, 0.7);
      break;
    case "grass":
      mottle(b, 12, 0.4);
      strokesAt(b, 260, S * 0.045, 1.5 * k, b.dark, 0.5, -1.4, 0.9);
      strokesAt(b, 200, S * 0.04, 1.3 * k, b.pale, 0.38, -1.3, 0.9);
      for (let i = 0; i < 5; i++) chunk(b, r() * S, r() * S, S * 0.05, blend(c, "#5b4a38", 0.6), 0.5, 8);
      break;
    case "sand":
    case "snow":
      mottle(b, 14, 0.24);
      for (let i = 0; i < 12; i++) crack(b, r() * S, r() * S, S * 0.3, 1.8 * k, i % 2 ? b.dark : b.pale, 0.32, 0.12);
      for (let i = 0; i < 8; i++) chunk(b, r() * S, r() * S, S * (0.008 + r() * 0.014), b.dark, 0.5);
      break;
    default: {
      mottle(b, 10, 0.4);
      const big = m === "soil" ? 9 : 16;
      for (let i = 0; i < big; i++) {
        const x = r() * S, y = r() * S, rad = S * (m === "soil" ? 0.02 + r() * 0.035 : 0.05 + r() * 0.08);
        chunk(b, x - 2 * k, y + 3 * k, rad, b.dark, 0.6);
        chunk(b, x, y, rad, blend(c, b.pale, 0.1 + r() * 0.16), 0.9);
        chunk(b, x + rad * 0.2, y - rad * 0.25, rad * 0.5, b.pale, 0.18);
      }
      if (m === "soil") strokesAt(b, 70, S * 0.03, 1.6 * k, b.dark, 0.45, 0.2, 2);
      for (let i = 0; i < 7; i++) crack(b, r() * S, r() * S, S * 0.26, 1.7 * k, b.dark, 0.65);
      if (m === "basalt") for (let i = 0; i < 3; i++) crack(b, r() * S, r() * S, S * 0.3, 2 * k, b.t.accent, 0.5);
      if (m === "crystal") for (let i = 0; i < 7; i++) chunk(b, r() * S, r() * S, S * 0.07, lift(c, 0.35), 0.4, 4, 1.2);
    }
  }
  grit(b);
}

const cache = new Map<string, HTMLCanvasElement>();

export function materialCanvas(t: Tones, m: Matter, color: string, size: number, seed: string): HTMLCanvasElement {
  const key = [t.family, t.dark, t.light, t.accent, t.grain, t.line, m, color, size, seed].join("|");
  const have = cache.get(key);
  if (have) return have;
  const [c, g] = makeCanvas(size, size);
  const l = lumaOf(color);
  const b: Brush = { g, S: size, r: seeded(`${m}:${seed}`), t, c: color, dark: blend(sink(color, 0.55), t.dark, 0.45), pale: blend(color, t.light, l > 0.7 ? 0.5 : 0.42) };
  if (t.family === "minimal") flat(b, m);
  else if (t.family === "ink") inked(b, m);
  else worn(b, m);
  if (cache.size > 160) cache.clear();
  cache.set(key, c);
  return c;
}

export { blocks as layBlocks, crack as layCrack, type Brush };
