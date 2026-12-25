import { Matrix, Texture, type Graphics } from "pixi.js";
import { artFamilyOf, type Block, type Building } from "@gen/spec";
import { atLuma, blend, lift, seeded, sink, type Tones } from "@gen/design";
import type { BiomeLook } from "../assets/biomes";
import { hex } from "../assets/color";
import { hashStr } from "../assets/hash";
import { makeCanvas } from "../assets/procedural";
import { T, type SceneCtx } from "../render2d/context";
import type { SurfaceColors } from "../render2d/open/looks";
import type { SurfaceFill } from "../render2d/terrain/surfaces";
import { facadeStyles } from "../render3d/open/fallbackArt";
import { drawnWorld, type DrawnWorld } from "./facade";
import { css } from "./look";

export interface Streets {
  look(biome: string): BiomeLook;
  surfaces(biome: string): SurfaceColors;
  fill(part: string, biome: string): SurfaceFill;
  water(biome: string): Texture;
  line: { white: number; yellow: number };
  block(def: Block): Texture;
  cars: { tones: Tones; paint(color: number): number };
  building(shadow: Graphics, body: Graphics, b: Building, biome: string, poi: { kind: string; door?: { x: number; y: number } } | null): void;
}

export function drawnStreets(ctx: SceneCtx): Streets | null {
  const world = drawnWorld(ctx.spec, ctx.area);
  if (!world) return null;
  const family = artFamilyOf(ctx.spec), n = ctx.quality === "low" ? 128 : 256;
  const tex = (key: string, make: () => HTMLCanvasElement): Texture => {
    const t = ctx.lib.canvasTexture(`street:${key}`, make);
    t.source.style.addressMode = "repeat";
    return t;
  };
  const home = world.tones(ctx.area.biome);
  return {
    look: world.look,
    surfaces: (biome) => surfaces(world, biome),
    fill(part, biome) {
      const texture = tex(`${part}:${biome}`, () => world.ground(part, biome, n));
      const k = ((part === "sidewalk" || part === "plaza" ? 2.6 : 4) * T) / n;
      return { texture, matrix: new Matrix().scale(k, k), real: true };
    },
    water: (biome) => tex(`water:${biome}`, () => ripples(world.tones(biome), css(world.look(biome).water), n)),
    line: { white: hex(blend(home.light, home.ground, family === "grit" ? 0.35 : 0.12)), yellow: hex(blend(home.accent, "#d8b23c", 0.5)) },
    cars: { tones: home, paint: world.paint },
    block: (def) => tex(`block:${def.id}`, () => world.block(def, 128)),
    building: (shadow, body, b, biome, poi) => building(world, tex, n, shadow, body, b, biome, poi),
  };
}

function surfaces(world: DrawnWorld, biome: string): SurfaceColors {
  const l = world.look(biome), t = world.tones(biome);
  return { road: l.path, sidewalk: l.path, kerb: hex(blend(atLuma(t.ground, 0.6), t.light, 0.3)), path: l.path, paving: l.path };
}

function ripples(t: Tones, col: string, n: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(n, n), r = seeded("ripples");
  g.fillStyle = col;
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < (t.family === "minimal" ? 7 : 22); i++) {
    const x = r() * n, y = r() * n, w = n * r.between(0.06, 0.2), h = n * (t.family === "ink" ? 0.012 : 0.007);
    g.fillStyle = i % 3 ? sink(col, 0.28) : lift(col, 0.24);
    for (const ox of [-n, 0]) for (const oy of [-n, 0]) {
      g.beginPath();
      g.ellipse(x + ox + n / 2, y + oy + n / 2, w, h, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}

const POI_TINT: Record<string, "accent" | "second" | "light"> = { shop: "accent", armory: "accent", garage: "accent", job: "accent", race_start: "light", clinic: "light", safehouse: "second", home: "second", station: "second", dock: "second" };

function building(world: DrawnWorld, tex: (key: string, make: () => HTMLCanvasElement) => Texture, n: number, shadow: Graphics, body: Graphics, b: Building, biome: string, poi: { kind: string; door?: { x: number; y: number } } | null): void {
  const { x, y, w, h } = b.rect, t = world.tones(biome), f = t.family;
  const seed = hashStr(`${x}:${y}`), r = seeded(`roofkit:${x}:${y}`);
  const fh = Math.min(h * 0.46, 0.55 + 0.16 * b.floors), reach = Math.min(3, 0.45 + 0.24 * b.floors) * (f === "minimal" ? 1.25 : 1), sag = reach * 0.45;
  const dark = hex(t.dark), X = x * T, Y = y * T, W = w * T, F = (y + h - fh) * T, FH = fh * T, R = (h - fh) * T;
  shadow.poly([x, y, x - reach, y + sag, x - reach, y + h + sag, x + w - reach, y + h + sag, x + w, y + h, x, y + h].map((v) => v * T)).fill({ color: dark, alpha: f === "ink" ? 0.62 : f === "grit" ? 0.46 : 0.22 });
  const variant = seed % facadeStyles(biome).length, rows = Math.max(1, Math.round(fh / 0.62)), k = FH / rows / n;
  body.rect(X, F, W, FH).fill({ texture: tex(`facade:${biome}:${variant}:${seed % 3}`, () => world.facade(biome, variant, `${b.facade}:${seed % 3}`, n)), matrix: new Matrix().scale(k * 1.15, k).translate(X, F), textureSpace: "global" });
  const roofK = (3 * T) / n;
  body.rect(X, Y, W, R).fill({ texture: tex(`roof:${biome}:${seed % 4}`, () => world.roof(`${biome}:${seed % 4}`, biome, n)), matrix: new Matrix().scale(roofK, roofK).translate(X, Y), textureSpace: "global" });
  const base = hex(blend(atLuma(t.ground, f === "minimal" ? 0.56 : 0.42), t.light, 0.16)), lit = hex(blend(t.key, t.ground, f === "ink" ? 0.1 : 0.3)), p = 0.15 * T;
  body.rect(X, Y, W, p).rect(X, Y, p, R).rect(X, Y + R - p, W, p).fill(base);
  body.rect(X + W - p, Y, p, R).fill(lit);
  body.rect(X, Y, W, p * 0.34).fill({ color: lit, alpha: 0.7 });
  const lee = Math.min(0.5, 0.2 + h * 0.02) * T;
  body.rect(X + W - p - lee, Y + p, lee, R - 2 * p).fill({ color: dark, alpha: f === "minimal" ? 0.12 : 0.34 });
  body.rect(X + p, Y + p, W - 2 * p, lee * 0.6).fill({ color: dark, alpha: f === "minimal" ? 0.1 : 0.26 });
  const count = Math.min(f === "minimal" ? 2 : 6, Math.floor((w * h) / 9));
  for (let i = 0; i < count; i++) {
    const kw = r.between(0.5, 1.15), kh = r.between(0.4, 0.8), kx = x + 0.4 + r() * Math.max(0, w - kw - 0.8), ky = y + 0.4 + r() * Math.max(0, h - fh - kh - 0.8);
    if (ky + kh > y + h - fh - 0.2) continue;
    unit(body, t, kx, ky, kw, kh, r.chance(0.35));
  }
  body.rect(X, F, W, 0.05 * T).fill({ color: dark, alpha: f === "minimal" ? 0.3 : 0.7 });
  body.rect(X, F + FH - 0.06 * T, W, 0.06 * T).fill({ color: dark, alpha: f === "minimal" ? 0.2 : 0.8 });
  if (f !== "minimal") body.rect(X, Y, W, h * T).stroke({ width: (f === "ink" ? 0.09 : 0.045) * T, color: dark, alignment: 0.5 });
  if (poi) sign(body, t, x, y, w, h, fh, poi);
}

function unit(body: Graphics, t: Tones, x: number, y: number, w: number, h: number, round: boolean): void {
  const f = t.family, dark = hex(t.dark), top = hex(blend(atLuma(t.ground, f === "ink" ? 0.5 : 0.4), t.light, 0.1)), side = hex(sink(blend(atLuma(t.ground, 0.3), t.dark, 0.2), 0.2)), s = 0.26;
  body.poly([x, y + 0.1, x - s, y + 0.1 + s * 0.5, x - s, y + h + s * 0.7, x + w - s, y + h + s * 0.7, x + w, y + h].map((v) => v * T)).fill({ color: dark, alpha: f === "minimal" ? 0.18 : 0.5 });
  if (round) {
    const rad = Math.min(w, h) * 0.5;
    body.circle((x + rad) * T, (y + rad + 0.08) * T, rad * T).fill(side).circle((x + rad) * T, (y + rad) * T, rad * T).fill(top);
    if (f !== "minimal") body.circle((x + rad) * T, (y + rad) * T, rad * T).stroke({ width: f === "ink" ? 4 : 2, color: dark }).circle((x + rad) * T, (y + rad) * T, rad * 0.62 * T).stroke({ width: 2, color: dark, alpha: 0.7 });
    return;
  }
  body.rect(x * T, (y + h - 0.14) * T, w * T, 0.14 * T).fill(side).rect(x * T, y * T, w * T, (h - 0.14) * T).fill(top);
  if (f === "minimal") return;
  body.rect(x * T, y * T, w * T, h * T).stroke({ width: f === "ink" ? 4 : 2, color: dark });
  for (let i = 1; i < 4; i++) body.rect((x + (w * i) / 4) * T, (y + 0.07) * T, 2, (h - 0.28) * T).fill({ color: dark, alpha: 0.6 });
}

function sign(body: Graphics, t: Tones, x: number, y: number, w: number, h: number, fh: number, poi: { kind: string; door?: { x: number; y: number } }): void {
  const col = hex(t[POI_TINT[poi.kind] ?? "accent"]), dark = hex(t.dark), dx = poi.door ? poi.door.x + 0.5 : x + w / 2, base = (y + h) * T, d = fh * T;
  body.rect((dx - 0.36) * T, base - d * 0.72, 0.72 * T, d * 0.72).fill(dark).rect((dx - 0.28) * T, base - d * 0.62, 0.56 * T, d * 0.62).fill(hex(blend(t.dark, t.key, 0.5)));
  body.poly([(dx - 0.95) * T, base - d * 0.62, (dx - 0.75) * T, base - d * 0.98, (dx + 0.75) * T, base - d * 0.98, (dx + 0.95) * T, base - d * 0.62]).fill(col);
  for (let i = 0; i < 3; i++) body.poly([dx - 0.68 + i * 0.52, base / T - (d / T) * 0.62, dx - 0.6 + i * 0.44, base / T - (d / T) * 0.98, dx - 0.42 + i * 0.44, base / T - (d / T) * 0.98, dx - 0.42 + i * 0.52, base / T - (d / T) * 0.62].map((v) => v * T)).fill({ color: hex(t.light), alpha: 0.85 });
  const cx = x + w / 2, cy = y + (h - fh) / 2;
  body.rect((cx - 0.62) * T, (cy - 0.42) * T, 1.24 * T, 0.84 * T).fill(dark).rect((cx - 0.54) * T, (cy - 0.34) * T, 1.08 * T, 0.68 * T).fill(col);
  body.rect((cx - 0.34) * T, (cy - 0.05) * T, 0.68 * T, 0.1 * T).fill(hex(t.light));
}

export function streetVehicle(kind: string, paint: string, t: Tones, siren: boolean, len: number, wid: number, rider: boolean, px: number): HTMLCanvasElement {
  const c = document.createElement("canvas"), W = (c.width = Math.round(len * px)), H = (c.height = Math.round(wid * px)), g = c.getContext("2d")!;
  const f = t.family, plain = f === "minimal", out = plain ? null : t.dark, line = f === "ink" ? 4.5 : 2.4;
  const deep = sink(paint, 0.38), pale = lift(paint, f === "ink" ? 0.4 : 0.22), glass = blend(t.dark, t.second, plain ? 0.35 : 0.16);
  const shape = (pts: number[], fill: string, edge: string | null = out, lw = line) => {
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i]! * W, pts[i + 1]! * H);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = lw;
      g.lineJoin = "round";
      g.stroke();
    }
  };
  const box = (x: number, y: number, w: number, h: number, fill: string, edge: string | null = null, lw = 2) => shape([x, y, x + w, y, x + w, y + h, x, y + h], fill, edge, lw);
  const seat = (x: number) => {
    if (!rider) return;
    g.fillStyle = blend("#2f3238", t.ground, 0.15);
    g.beginPath();
    g.ellipse(x * W, H / 2, W * 0.13, H * 0.36, 0, 0, Math.PI * 2);
    g.fill();
    if (out) g.stroke();
    g.fillStyle = kind === "mount" ? "#4a3626" : sink(paint, 0.1);
    g.beginPath();
    g.arc((x + 0.05) * W, H / 2, Math.min(W * 0.1, H * 0.2), 0, Math.PI * 2);
    g.fill();
    if (out) g.stroke();
  };
  g.strokeStyle = t.dark;
  g.lineWidth = line;
  if (kind === "boat") {
    shape([0.02, 0.14, 0.62, 0.05, 0.98, 0.5, 0.62, 0.95, 0.02, 0.86], paint);
    shape([0.02, 0.86, 0.62, 0.95, 0.98, 0.5, 0.9, 0.5, 0.6, 0.82, 0.05, 0.74], deep, null);
    shape([0.08, 0.24, 0.6, 0.19, 0.82, 0.5, 0.6, 0.81, 0.08, 0.76], blend("#7a5f42", t.ground, 0.4), out, line * 0.6);
    box(0.34, 0.26, 0.2, 0.48, pale, out, line * 0.7);
    box(0.5, 0.28, 0.07, 0.44, glass);
    return c;
  }
  if (kind === "mount") {
    shape([0.1, 0.42, 0.0, 0.5, 0.1, 0.58], deep, null);
    shape([0.1, 0.3, 0.3, 0.12, 0.52, 0.2, 0.66, 0.34, 0.8, 0.38, 0.97, 0.42, 1, 0.5, 0.97, 0.58, 0.8, 0.62, 0.66, 0.66, 0.52, 0.8, 0.3, 0.88, 0.1, 0.7], paint);
    shape([0.12, 0.66, 0.3, 0.84, 0.52, 0.77, 0.66, 0.63, 0.5, 0.62, 0.3, 0.68], deep, null);
    shape([0.56, 0.46, 0.84, 0.47, 0.84, 0.53, 0.56, 0.54], sink(paint, 0.6), null);
    shape([0.28, 0.2, 0.44, 0.22, 0.44, 0.78, 0.28, 0.8], blend("#5a3522", t.accent, 0.2), out, line * 0.6);
    seat(0.36);
    return c;
  }
  if (kind === "bike") {
    box(0.0, 0.41, 0.3, 0.18, "#121214", out);
    box(0.7, 0.41, 0.3, 0.18, "#121214", out);
    shape([0.18, 0.36, 0.42, 0.3, 0.68, 0.36, 0.78, 0.46, 0.78, 0.54, 0.68, 0.64, 0.42, 0.7, 0.18, 0.64], paint);
    box(0.2, 0.4, 0.26, 0.2, "#1b1b1e");
    box(0.7, 0.06, 0.035, 0.88, blend("#5c5f65", t.ground, 0.2), out, line * 0.5);
    box(0.79, 0.42, 0.05, 0.16, t.light);
    seat(0.42);
    return c;
  }
  const heavy = kind === "heavy", cart = kind === "cart", hover = kind === "hover";
  if (!hover) for (const wx of heavy ? [0.1, 0.24, 0.8] : [0.13, 0.72]) for (const wy of [0, 0.87]) box(wx, wy, heavy ? 0.12 : 0.15, 0.13, "#101012");
  if (cart) {
    box(0.03, 0.12, 0.72, 0.76, blend("#6d4d31", t.ground, 0.25), out, line);
    for (let i = 1; i < 5; i++) box(0.03, 0.12 + i * 0.152, 0.72, 0.012, t.dark);
    box(0.75, 0.47, 0.25, 0.06, blend("#4e3722", t.ground, 0.2), out, line * 0.6);
    return c;
  }
  if (heavy) {
    box(0.02, 0.05, 0.68, 0.9, pale, out, line);
    box(0.02, 0.78, 0.68, 0.17, deep);
    if (!plain) for (let i = 1; i < 6; i++) box(0.02 + i * 0.113, 0.07, 0.006, 0.86, sink(pale, 0.4));
    shape([0.73, 0.09, 0.95, 0.11, 0.99, 0.2, 0.99, 0.8, 0.95, 0.89, 0.73, 0.91], paint);
    shape([0.87, 0.16, 0.93, 0.2, 0.93, 0.8, 0.87, 0.84], glass, null);
    shape([0.73, 0.74, 0.86, 0.74, 0.86, 0.9, 0.73, 0.91], deep, null);
  } else {
    const sport = kind === "fast_car";
    shape(sport ? [0.02, 0.18, 0.1, 0.07, 0.62, 0.07, 0.92, 0.14, 0.99, 0.32, 0.99, 0.68, 0.92, 0.86, 0.62, 0.93, 0.1, 0.93, 0.02, 0.82] : [0.01, 0.16, 0.05, 0.07, 0.9, 0.08, 0.98, 0.2, 0.98, 0.8, 0.9, 0.92, 0.05, 0.93, 0.01, 0.84], paint);
    shape([0.05, 0.93, 0.9, 0.92, 0.97, 0.8, 0.9, 0.76, 0.05, 0.78], deep, null);
    const a = sport ? 0.24 : 0.2, b = sport ? 0.6 : 0.68;
    shape([a, 0.17, b, 0.15, b + 0.1, 0.24, b + 0.1, 0.76, b, 0.85, a, 0.83, a - 0.05, 0.74, a - 0.05, 0.26], glass, out, line * 0.7);
    shape([a + 0.06, 0.22, b - 0.04, 0.21, b - 0.04, 0.79, a + 0.06, 0.78], lift(paint, f === "ink" ? 0.16 : 0.1), null);
    shape([a + 0.06, 0.22, b - 0.04, 0.21, b - 0.04, 0.3, a + 0.06, 0.31], pale, null);
    if (!plain) {
      box(b + 0.14, 0.24, 0.13, 0.014, deep);
      box(b + 0.14, 0.746, 0.13, 0.014, deep);
    }
    if (sport) for (const y of [0.42, 0.53]) box(0.03, y, 0.94, 0.05, blend(t.light, paint, 0.2));
  }
  if (siren) {
    const x = heavy ? 0.78 : 0.4;
    box(x, 0.24, 0.06, 0.25, "#d3242c", out, 2);
    box(x, 0.51, 0.06, 0.25, "#2f5ee0", out, 2);
  }
  for (const y of [0.15, 0.73]) {
    box(0.95, y, 0.035, 0.12, "#fff1c4");
    box(heavy ? 0.02 : 0.012, y, 0.025, 0.12, "#b3202a");
  }
  if (hover) {
    g.strokeStyle = t.second;
    g.lineWidth = 4;
    g.strokeRect(3, 3, W - 6, H - 6);
  }
  return c;
}
