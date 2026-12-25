import { Container, Graphics, Matrix, Sprite, Texture, TilingSprite } from "pixi.js";
import { Tile, type Area } from "@gen/spec";
import { atLuma, blend, lift, lumaOf, seeded, sink, type Tones } from "@gen/design";
import { hex } from "../assets/color";
import { propArt } from "../assets/placeholders";
import { makeCanvas } from "../assets/procedural";
import { T, tileAt, type SceneCtx } from "../render2d/context";
import { spriteBox, stripCover, type CoverItem } from "../render2d/cover";
import { flat, roundLoop, toShapes, traceLoops, type Pt } from "../render2d/terrain/contours";
import type { TerrainLight } from "../render2d/terrain/side";
import { LOW_H, WALL_H, usesNaturalWalls, type TopTerrainBuild } from "../render2d/terrain/top";
import { naturalWallMask } from "../render2d/terrain/walls";
import { CellAtlas } from "./atlas";
import { E, N, NE, NW, PAD, PHASE, R, S, SE, SW, W, isHard } from "./cells";
import { areaTones, css } from "./look";
import { materialCanvas, type Matter } from "./material";
import { fade } from "./paint";
import { CastLayer, castReach } from "./shadow";
import type { CellField, CellStyle } from "./side";

const K = T / R;
const SPAN = 6;

export interface DrawnTop extends TopTerrainBuild {
  field: CellField;
  casts: CastLayer;
}

const isWall = (v: number) => v === Tile.Solid || v === Tile.Breakable;

const jitter = (x: number, y: number, k: number): number => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

function edge(loop: Pt[], round: number, rough: number): Pt[] {
  const soft = roundLoop(loop, round, 4);
  if (rough <= 0) return soft;
  const out: Pt[] = [];
  soft.forEach((a, i) => {
    const b = soft[(i + 1) % soft.length]!, L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(L / 0.3));
    for (let k = 0; k < n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n, y = a.y + ((b.y - a.y) * k) / n;
      out.push({ x: x + jitter(x, y, 1) * rough, y: y + jitter(x, y, 2) * rough });
    }
  });
  return out;
}

export function buildDrawnTop(ctx: SceneCtx): DrawnTop {
  const { area, look } = ctx;
  const t = areaTones(ctx.spec, area), f = t.family;
  const ground = new Container(), veil = new Container();
  const sorted: Container[] = [], lights: TerrainLight[] = [], animated: ((time: number) => void)[] = [], own: Texture[] = [];
  const at = (x: number, y: number) => tileAt(area, x, y);
  const natural = usesNaturalWalls(ctx);
  const casts = new CastLayer(t, look.indoor);

  const fill = (matter: Matter, color: string, seed: string, span = SPAN) => {
    const tex = Texture.from(materialCanvas(t, matter, color, 1024, seed), true);
    tex.source.style.addressMode = "repeat";
    tex.source.autoGenerateMipmaps = true;
    own.push(tex);
    return { texture: tex, matrix: new Matrix().scale((span * T) / 1024, (span * T) / 1024), textureSpace: "global" as const };
  };
  const matterOf = (key: string | undefined): [Matter, string] => {
    const part = key?.split(":")[2] ?? "floor";
    if (part === "path") return [!look.indoor && look.pathStyle === "tiles" ? "cobble" : look.pathStyle, css(look.path)];
    if (part === "plaza") return ["plaza", css(look.path)];
    if (part === "sidewalk") return ["slab", css(look.path)];
    if (part === "road") return ["asphalt", sink(css(look.path), 0.5)];
    if (part === "ground" && !look.indoor) return [look.groundStyle, css(look.floor)];
    return [look.floorStyle, css(look.floor)];
  };

  const counts = new Map<number, number>();
  if (area.floor) for (const v of area.floor) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  const baseMat = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const [baseStyle, floorCol] = matterOf(area.materials[baseMat]?.key);
  const floorG = new Graphics();
  floorG.rect(-3 * T, -3 * T, (area.w + 6) * T, (area.h + 6) * T).fill(fill(baseStyle, floorCol, `${area.biome}:floor`, look.indoor ? 5 : SPAN));
  ground.addChild(floorG);
  if (f !== "minimal") ground.addChild(mottle(area, t, own));

  for (const [m, n] of counts) {
    if (m === baseMat || n < 1) continue;
    const [style, col] = matterOf(area.materials[m]?.key);
    const hard = isHard(style as never) || style === "plaza" || style === "slab" || style === "asphalt";
    const pf = fill(style, col, `${area.biome}:${m}`);
    const g = new Graphics();
    const round = f === "minimal" ? 0.5 : hard ? 0.1 : 0.45, rough = f === "minimal" || hard ? 0 : f === "ink" ? 0.09 : 0.13;
    for (const s of toShapes(traceLoops(area.w, area.h, (x, y) => area.floor![y * area.w + x] === m))) {
      const outer = flat(edge(s.outer, round, rough), T);
      if (f === "grit") g.poly(outer).stroke({ width: 0.42 * T, color: blend(floorCol, col, 0.4), alpha: 0.4, alignment: 0, join: "round" });
      g.poly(outer).fill(pf);
      if (s.holes.length) {
        for (const h of s.holes) g.poly(flat(edge(h, round, rough), T));
        g.cut();
      }
      for (const loop of [s.outer, ...s.holes]) {
        const pts = flat(edge(loop, round, rough), T), inner = loop === s.outer ? 1 : 0;
        if (f === "grit") g.poly(pts).stroke({ width: 0.2 * T, color: hex(t.dark), alpha: 0.24, alignment: inner, join: "round" });
        else if (f === "ink") g.poly(pts).stroke({ width: 0.07 * T, color: hex(t.dark), alpha: 0.9, alignment: 0.5, join: "round" });
      }
    }
    ground.addChild(g);
  }

  const taken = new Uint8Array(area.w * area.h);
  for (const d of area.decor) for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = Math.floor(d.x) + dx, y = Math.floor(d.y) + dy;
    if (x >= 0 && y >= 0 && x < area.w && y < area.h) taken[y * area.w + x] = 1;
  }
  if (!look.indoor) ground.addChild(scatter(ctx, t, own, floorCol, baseMat, taken));

  const pitG = new Graphics();
  const pitEdge = f === "minimal" ? 0 : 0.07;
  for (const s of toShapes(traceLoops(area.w, area.h, (x, y) => at(x, y) === Tile.Pit))) {
    const outer = flat(edge(s.outer, 0.24, pitEdge), T);
    pitG.poly(outer).fill(f === "minimal" ? blend(sink(floorCol, 0.6), t.dark, 0.5) : t.dark);
    if (s.holes.length) {
      for (const h of s.holes) pitG.poly(flat(edge(h, 0.24, pitEdge), T));
      pitG.cut();
    }
    const lip = edge(s.outer, 0.24, pitEdge);
    for (let i = 0; i < lip.length; i++) {
      const a = lip[i]!, b = lip[(i + 1) % lip.length]!;
      if (b.x - a.x <= 0.01) continue;
      const deep = 0.55;
      pitG.poly([a.x * T, a.y * T, b.x * T, b.y * T, b.x * T, (b.y + deep) * T, a.x * T, (a.y + deep) * T]).fill(sink(floorCol, f === "ink" ? 0.62 : 0.45));
      if (f !== "minimal") pitG.poly([a.x * T, (a.y + deep * 0.5) * T, b.x * T, (b.y + deep * 0.5) * T, b.x * T, (b.y + deep) * T, a.x * T, (a.y + deep) * T]).fill({ color: t.dark, alpha: 0.5 });
    }
    pitG.poly(outer).stroke({ width: f === "ink" ? 5 : 3, color: f === "ink" ? t.dark : lift(floorCol, 0.25), alpha: f === "minimal" ? 0.4 : 0.8, alignment: 0, join: "round" });
  }
  ground.addChild(pitG);

  const hot = look.hazard === "lava" || look.hazard === "acid";
  const liquids: [number, string, boolean][] = [[Tile.Water, css(look.water), false]];
  if (hot) liquids.push([Tile.Hazard, look.hazard === "lava" ? blend("#e8641f", t.accent, 0.4) : blend("#8fbf3a", t.second, 0.15), true]);
  for (const [tile, col, glow] of liquids) for (const s of toShapes(traceLoops(area.w, area.h, (x, y) => at(x, y) === tile))) {
    ground.addChild(water(area, s.outer, s.holes, col, glow, t, floorCol, own, animated));
    if (glow) {
      const xs = s.outer.map((p) => p.x), ys = s.outer.map((p) => p.y);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 3) for (let y = Math.min(...ys); y < Math.max(...ys); y += 3) if (at(x, y) === tile) lights.push({ x: x + 1.5, y: y + 1.5, r: 3, color: hex(col) });
    }
  }

  const mask = natural ? naturalWallMask(area) : null;
  const plain = (x: number, y: number) => isWall(at(x, y)) && !(mask && x >= 0 && y >= 0 && x < area.w && y < area.h && (mask.mass[y * area.w + x] || mask.footprint[y * area.w + x]));
  casts.still.addChild(sweep(area, t, (x, y) => (plain(x, y) ? WALL_H : at(x, y) === Tile.Low ? LOW_H : mask?.mass[y * area.w + x] ? 0.7 : 0)));

  const planted: Sprite[] = [];
  if (mask) ground.addChild(thicket(ctx, t, mask, fill, planted, sorted, casts));
  const field = new TopField(ctx, t, sorted, veil, (x, y) => !!mask && !!(mask.mass[y * area.w + x] || mask.footprint[y * area.w + x]), hot);
  ground.addChild(casts.root, veil);

  const cover: CoverItem[] = planted.map((s) => ({ sprite: s, box: spriteBox(s, T), base: s.alpha }));
  return {
    ground, sorted, lights, cover, field, casts,
    wallCover: (b) => stripCover(b, area.w, area.h, (x, y) => field.height(x, y)),
    update(time, v) {
      for (const a of animated) a(time);
      const x0 = (v.x0 - 4) * T, x1 = (v.x1 + 5) * T, y0 = (v.y0 - 2) * T, y1 = (v.y1 + 6) * T;
      for (const s of planted) s.visible = s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1;
      casts.view(x0, y0 - 2 * T, x1 + 2 * T, y1);
      field.view(v.y0 - 2, v.y1 + 2);
    },
    breakAt(wx, wy) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = Math.floor(wx) + dx, y = Math.floor(wy) + dy;
        if (at(x, y) === Tile.Breakable) field.setCell(x, y, { tile: Tile.Empty });
      }
    },
    destroy() {
      field.destroy();
      ground.destroy({ children: true });
      for (const s of sorted) if (!s.destroyed) s.destroy({ children: true });
      for (const x of own) x.destroy(true);
    },
  };
}

function mottle(area: Area, t: Tones, own: Texture[]): Sprite {
  const Q = 2, w = area.w * Q, h = area.h * Q;
  const [c, g] = makeCanvas(w, h);
  const im = g.createImageData(w, h);
  const dark = hex(t.dark), pale = hex(t.key);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / Q, v = y / Q;
    const n = Math.sin(u * 0.41 + v * 0.23) * Math.sin(v * 0.37 - u * 0.19 + 1.7) + Math.sin(u * 0.13 + v * 0.17 + 4) * 0.7 + jitter(x, y, 3) * 0.12;
    const i = (y * w + x) * 4, col = n > 0 ? pale : dark;
    im.data[i] = (col >> 16) & 255;
    im.data[i + 1] = (col >> 8) & 255;
    im.data[i + 2] = col & 255;
    im.data[i + 3] = Math.min(1, Math.abs(n)) * (n > 0 ? 0.13 : t.family === "ink" ? 0.3 : 0.26) * 255;
  }
  g.putImageData(im, 0, 0);
  const tex = Texture.from(c, true);
  own.push(tex);
  const s = new Sprite(tex);
  s.width = area.w * T;
  s.height = area.h * T;
  return s;
}

const DECALS = ["tuft", "tuft", "stones", "tuft", "leaf", "crack"] as const;

function decal(kind: (typeof DECALS)[number], n: number, t: Tones, floor: string, leafy: boolean): HTMLCanvasElement {
  const [c, g] = makeCanvas(96, 64);
  const r = seeded(`decal:${kind}:${n}`), ink = t.family === "ink";
  const dark = ink ? t.dark : blend(sink(floor, 0.5), t.dark, 0.4), pale = blend(floor, t.light, ink ? 0.6 : 0.35);
  g.lineCap = "round";
  if (kind === "tuft" && leafy) for (let i = 0; i < 13; i++) {
    const x = 26 + r() * 44, h = 12 + r() * 20, q = (x - 48) * 0.35 + (r() - 0.5) * 8;
    g.fillStyle = i % 3 ? blend(dark, floor, ink ? 0 : 0.35) : pale;
    g.beginPath();
    g.moveTo(x - 1.8, 56);
    g.quadraticCurveTo(x, 56 - h * 0.6, x + q, 56 - h);
    g.quadraticCurveTo(x + 2, 56 - h * 0.5, x + 1.8, 56);
    g.fill();
  } else if (kind === "crack") {
    g.strokeStyle = fade(dark, ink ? 1 : 0.55);
    g.lineWidth = ink ? 2.4 : 1.6;
    g.beginPath();
    g.moveTo(8, 34 + r() * 14);
    for (let x = 20; x < 92; x += 12) g.lineTo(x, 34 + r() * 18);
    g.stroke();
  } else for (let i = 0; i < (kind === "leaf" ? 5 : 6); i++) {
    const x = 16 + r() * 64, y = 26 + r() * 28, q = kind === "leaf" ? 3 : 3 + r() * 6;
    for (const [dx, dy, col] of [[-1.6, 2, dark], [0, 0, blend(floor, t.light, 0.1 + r() * 0.25)]] as const) {
      g.fillStyle = col;
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 6.28 + i;
        g.lineTo(x + dx + Math.cos(a) * q * 1.3, y + dy + Math.sin(a) * q * 0.8);
      }
      g.fill();
    }
  }
  return c;
}

function scatter(ctx: SceneCtx, t: Tones, own: Texture[], floor: string, baseMat: number, taken: Uint8Array): Container {
  const { area, look } = ctx, out = new Container();
  const leafy = look.floorStyle === "grass" || look.capKind === "grass" || look.capKind === "moss" || look.capKind === "leaves";
  const art = DECALS.flatMap((k) => [0, 1].map((n) => {
    const tex = Texture.from(decal(k === "tuft" && !leafy ? "stones" : k, n, t, floor, leafy), true);
    own.push(tex);
    return tex;
  }));
  const r = seeded(`scatter:${area.id}`), odds = t.family === "minimal" ? 0.018 : ctx.quality === "low" ? 0.06 : 0.13;
  for (let y = 0; y < area.h; y++) for (let x = 0; x < area.w; x++) {
    const q = r(), k = r(), j = r();
    if (q > odds || taken[y * area.w + x] || tileAt(area, x, y) !== Tile.Empty) continue;
    if (area.floor && area.floor[y * area.w + x] && area.floor[y * area.w + x] !== baseMat) continue;
    const s = new Sprite(art[Math.floor(k * art.length)]!);
    s.anchor.set(0.5, 0.8);
    const z = 0.5 + j * 0.3;
    s.scale.set(j > 0.5 ? z : -z, z);
    s.position.set((x + 0.2 + k * 0.6) * T, (y + 0.4 + j * 0.5) * T);
    out.addChild(s);
  }
  return out;
}

function water(area: Area, outer: Pt[], holes: Pt[][], col: string, glow: boolean, t: Tones, floor: string, own: Texture[], animated: ((time: number) => void)[]): Container {
  const c = new Container(), f = t.family;
  const rough = f === "minimal" ? 0 : 0.1;
  const xs = outer.map((p) => p.x), ys = outer.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const [cv, g] = makeCanvas(512, 512);
  g.fillStyle = col;
  g.fillRect(0, 0, 512, 512);
  const r = seeded(`water:${glow}`);
  g.lineCap = "round";
  const bright = glow ? lift(col, 0.55) : blend(col, f === "ink" ? t.light : t.key, f === "minimal" ? 0.3 : 0.55);
  for (let i = 0; i < (f === "minimal" ? 5 : 16); i++) {
    const x = r() * 512, y = r() * 512, L = 30 + r() * 90;
    g.strokeStyle = fade(i % 3 ? bright : blend(col, t.dark, 0.5), f === "minimal" ? 0.5 : 0.5);
    g.lineWidth = f === "ink" ? 5 : f === "minimal" ? 6 : 2 + r() * 2;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      if (f === "minimal") g.lineTo(x + ox + L, y + oy);
      else g.bezierCurveTo(x + ox + L * 0.3, y + oy - 9, x + ox + L * 0.6, y + oy + 9, x + ox + L, y + oy);
      g.stroke();
    }
  }
  const tex = Texture.from(cv, true);
  tex.source.style.addressMode = "repeat";
  own.push(tex);
  const ts = new TilingSprite({ texture: tex, width: (x1 - x0) * T, height: (y1 - y0) * T });
  ts.position.set(x0 * T, y0 * T);
  ts.tileScale.set((5 * T) / 512);
  const m = new Graphics();
  m.poly(flat(edge(outer, 0.42, rough), T)).fill(0xffffff);
  if (holes.length) {
    for (const h of holes) m.poly(flat(edge(h, 0.42, rough), T));
    m.cut();
  }
  ts.mask = m;
  c.addChild(ts, m);
  const ph = x0 * 0.37 + y0 * 0.21;
  animated.push((time) => ts.tilePosition.set(time * (f === "minimal" ? 3 : 7) + ph, Math.sin(time * 0.5 + ph) * 5));
  const shore = new Graphics();
  for (const loop of [outer, ...holes]) {
    const pts = flat(edge(loop, 0.42, rough), T), hole = loop !== outer;
    shore.poly(pts).stroke({ width: 0.34 * T, color: blend(col, t.dark, 0.6), alpha: glow ? 0.25 : f === "minimal" ? 0.18 : 0.42, alignment: hole ? 0 : 1, join: "round" });
    if (f !== "grit") shore.poly(pts).stroke({ width: (f === "ink" ? 0.07 : 0.1) * T, color: glow ? lift(col, 0.6) : bright, alpha: 0.9, alignment: hole ? 0 : 1, join: "round" });
    else shore.poly(pts).stroke({ width: 0.035 * T, color: bright, alpha: 0.6, alignment: hole ? -2 : 3, join: "round" });
    if (f !== "minimal") shore.poly(pts).stroke({ width: 0.16 * T, color: blend(sink(floor, 0.5), t.dark, f === "ink" ? 0.9 : 0.4), alpha: f === "ink" ? 1 : 0.6, alignment: hole ? 1 : 0, join: "round" });
  }
  c.addChild(shore);
  return c;
}

function sweep(area: Area, t: Tones, tall: (x: number, y: number) => number): Graphics {
  const Q = 4, w = area.w * Q, h = (area.h + 1) * Q;
  const lit = new Uint8Array(w * h);
  const long = t.family === "minimal" ? 1.5 : 1.25;
  for (let y = 0; y < area.h; y++) for (let x = 0; x < area.w; x++) {
    const H = tall(x, y);
    if (!H || (tall(x - 1, y) && tall(x, y + 1) && tall(x - 1, y + 1))) continue;
    const to = castReach(H * long);
    for (let i = 0; i <= 6; i++) {
      const ox = Math.round((x + (to.x * i) / 6) * Q), oy = Math.round((y + (to.y * i) / 6) * Q);
      for (let b = 0; b < Q; b++) for (let a = 0; a < Q; a++) {
        const px = ox + a, py = oy + b;
        if (px >= 0 && py >= 0 && px < w && py < h) lit[py * w + px] = 1;
      }
    }
  }
  const g = new Graphics();
  for (const s of toShapes(traceLoops(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && lit[y * w + x] === 1))) {
    g.poly(flat(roundLoop(s.outer, 0.9, 2), T / Q)).fill(t.dark);
    if (s.holes.length) {
      for (const hl of s.holes) g.poly(flat(roundLoop(hl, 0.9, 2), T / Q));
      g.cut();
    }
  }
  return g;
}

type Filler = (matter: Matter, color: string, seed: string, span?: number) => { texture: Texture; matrix: Matrix; textureSpace: "global" };

function thicket(ctx: SceneCtx, t: Tones, mask: ReturnType<typeof naturalWallMask>, fill: Filler, planted: Sprite[], sorted: Container[], casts: CastLayer): Container {
  const { area, look } = ctx, { w, h } = area, f = t.family, out = new Container();
  const solid = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? tileAt(area, x, y) === Tile.Solid : mask.mass[y * w + x] === 1);
  const leafy = look.floorStyle === "grass" || look.capKind === "grass" || look.capKind === "moss" || look.capKind === "leaves";
  const deep = leafy ? css(look.foliage) : css(look.wall);
  const color = f === "minimal" ? atLuma(blend(t.ground, deep, 0.4), lumaOf(t.ground) * 0.62) : blend(atLuma(deep, 0.17), t.dark, f === "ink" ? 0.6 : 0.3);
  const g = new Graphics();
  const rough = f === "minimal" ? 0 : 0.16;
  for (const s of toShapes(traceLoops(w, h, solid))) {
    const outer = flat(edge(s.outer, 0.48, rough), T);
    g.poly(outer).fill(fill(leafy ? "grass" : look.wallStyle, color, "thicket"));
    if (s.holes.length) {
      for (const hl of s.holes) g.poly(flat(edge(hl, 0.48, rough), T));
      g.cut();
    }
    for (const loop of [s.outer, ...s.holes]) g.poly(flat(edge(loop, 0.48, rough), T)).stroke({ width: f === "ink" ? 5 : 9, color: t.dark, alpha: f === "ink" ? 1 : f === "grit" ? 0.35 : 0, alignment: 0.5, join: "round" });
  }
  out.addChild(g);
  const r = seeded(`thicket:${area.id}:${w}x${h}`);
  const clear = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : solid(x, y) ? 0 : 1);
  const shadow = hex(t.dark);
  const plant = (cat: string, x: number, y: number, scale: number, dim: number, cast: boolean) => {
    const key = `prop:${area.biome}:${cat}`;
    const v = ctx.lib.visual(key, `thicket:${key}`, () => propArt(cat, look, key), x, y);
    const fr = v.frames.idle?.[0];
    if (!fr) return;
    const s = new Sprite(fr.tex);
    s.anchor.set(fr.ax, fr.ay);
    const k = (v.tiles * v.scale * scale * T) / fr.tex.height;
    s.scale.set(r() < 0.5 && f === "minimal" ? -k : k, k);
    s.position.set(x * T, y * T);
    s.zIndex = y * T;
    s.tint = dimTint(shadow, dim);
    planted.push(s);
    sorted.push(s);
    if (cast) casts.of(s);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = r(), b = r(), c = r(), d = r();
    if (!solid(x, y) || mask.bare[y * w + x]) continue;
    const south = clear(x, y + 1), side = clear(x - 1, y) + clear(x + 1, y), north = clear(x, y - 1) + clear(x, y - 2) + clear(x, y - 3) + (leafy ? clear(x, y - 4) * 0.5 : 0);
    const rim = south || side || north;
    const px = x + 0.5 + (a - 0.5) * 0.8, py = y + 0.7 + (b - 0.5) * 0.5;
    if (north) {
      if (c < (f === "minimal" ? 0.4 : 0.62)) plant(d < 0.62 && leafy ? "bush" : "rock", px, py + 0.1, 0.8 + a * 0.45, 0.1, south > 0);
    } else if (rim) {
      if (c < 0.5) plant("tall", px, py, 0.8 + a * 0.35, 0.02, !!south || clear(x - 1, y) > 0);
      else if (c < 0.85) plant(d < 0.55 ? "bush" : "rock", px, py + 0.15, 0.85 + b * 0.4, 0.04, !!south);
    } else if ((x + y * 2) % 3 === 0 && c < 0.8) plant("tall", px, py, 0.85 + a * 0.35, 0.42, false);
  }
  return out;
}

const dimTint = (shadow: number, k: number): number => {
  const ch = (s: number) => Math.round(255 * (1 - k) + ((shadow >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

interface WallKit {
  t: Tones;
  top: HTMLCanvasElement;
  face: HTMLCanvasElement;
  hard: boolean;
  low: boolean;
}

class TopField implements CellField {
  private atlas = new CellAtlas();
  private rows: Container[] = [];
  private cells = new Map<number, Sprite[]>();
  private over = new Map<number, number>();
  private styles = new Map<number, CellStyle>();
  private veils = new Map<number, Sprite>();
  private wall: WallKit;
  private low: WallKit;

  constructor(private ctx: SceneCtx, private t: Tones, sorted: Container[], private veil: Container, private wild: (x: number, y: number) => boolean, private hot: boolean) {
    const { area, look } = ctx;
    const size = PHASE * R, f = t.family;
    const wallCol = css(look.wall), topCol = f === "ink" ? blend(css(look.wallTop), t.dark, look.indoor ? 0.6 : 0.3) : f === "minimal" ? blend(t.ground, css(look.wallTop), 0.3) : look.indoor ? blend(css(look.wallTop), t.dark, 0.4) : css(look.wallTop);
    const faceCol = f === "minimal" ? sink(topCol, 0.3) : lift(wallCol, f === "ink" ? 0.12 : 0.1);
    const hard = isHard(look.wallStyle) || look.indoor;
    this.wall = { t, hard, low: false, top: materialCanvas(t, look.indoor ? "slab" : look.wallStyle, topCol, size, "walltop"), face: materialCanvas(t, look.wallStyle, faceCol, size, "wallface") };
    this.low = { t, hard, low: true, top: materialCanvas(t, look.indoor ? "wood" : look.wallStyle, lift(topCol, 0.14), size, "lowtop"), face: materialCanvas(t, look.indoor ? "wood" : look.wallStyle, sink(faceCol, 0.06), size, "lowface") };
    for (let y = 0; y < area.h; y++) {
      const row = new Container();
      row.zIndex = (y + 1) * T;
      this.rows.push(row);
      sorted.push(row);
      for (let x = 0; x < area.w; x++) this.place(x, y);
    }
    this.atlas.flush();
  }

  private tile(x: number, y: number): number {
    const a = this.ctx.area;
    if (x < 0 || y < 0 || x >= a.w || y >= a.h) return Tile.Solid;
    const i = y * a.w + x;
    if (this.over.has(i)) return this.over.get(i)!;
    return this.wild(x, y) ? -1 : a.tiles[i]!;
  }

  height(x: number, y: number): number {
    const v = this.tile(x, y);
    return isWall(v) ? WALL_H : v === Tile.Low ? LOW_H : 0;
  }

  private art(x: number, y: number): { tex: Texture; dy: number }[] {
    const v = this.tile(x, y);
    const px = x % PHASE, py = y % PHASE;
    if (v === Tile.Hazard && !this.hot) return [{ tex: this.atlas.get(`hz|${(x + y) % 3}`, (g) => paintTraps(g, (x + y) % 3, this.t, this.ctx)), dy: 0 }];
    if (this.over.get(y * this.ctx.area.w + x) === Tile.Pit) return [{ tex: this.atlas.get("pit", (g) => square(g, this.t.dark)), dy: 0 }];
    if (this.over.get(y * this.ctx.area.w + x) === Tile.Water) return [{ tex: this.atlas.get("wet", (g) => square(g, css(this.ctx.look.water))), dy: 0 }];
    if (!isWall(v) && v !== Tile.Low) return [];
    const is = v === Tile.Low ? (q: number) => q === Tile.Low : isWall;
    const s = (dx: number, dy: number) => is(this.tile(x + dx, y + dy));
    const mask = (s(0, -1) ? N : 0) | (s(1, -1) ? NE : 0) | (s(1, 0) ? E : 0) | (s(1, 1) ? SE : 0) | (s(0, 1) ? S : 0) | (s(-1, 1) ? SW : 0) | (s(-1, 0) ? W : 0) | (s(-1, -1) ? NW : 0);
    const kit = v === Tile.Low ? this.low : this.wall, H = v === Tile.Low ? LOW_H : WALL_H, br = v === Tile.Breakable;
    const out = [{ tex: this.atlas.get(`t|${kit.low}|${mask}|${px}|${py}|${br}`, (g) => paintTop(g, mask, px, py, kit, br)), dy: -H }];
    if (!(mask & S)) out.push({ tex: this.atlas.get(`f|${kit.low}|${mask & (E | W)}|${px}|${br}`, (g) => paintFace(g, mask, px, H * R, kit, br)), dy: 1 - H });
    return out;
  }

  private place(x: number, y: number): void {
    const i = y * this.ctx.area.w + x;
    for (const s of this.cells.get(i) ?? []) s.destroy();
    this.cells.delete(i);
    const st = this.styles.get(i);
    const list = this.art(x, y).map(({ tex, dy }) => {
      const s = new Sprite(tex);
      s.scale.set(K);
      s.position.set(x * T - PAD * K, (y + dy) * T - PAD * K);
      s.tint = st?.tint ?? 0xffffff;
      s.alpha = st?.alpha ?? 1;
      s.visible = st?.visible ?? true;
      this.rows[y]!.addChild(s);
      return s;
    });
    if (list.length) this.cells.set(i, list);
    const old = this.veils.get(i);
    const wants = st && !list.length && (st.tint !== undefined || (st.alpha ?? 1) < 1 || st.visible === false);
    if (old && !wants) {
      old.destroy();
      this.veils.delete(i);
    }
    if (!wants) return;
    const v = old ?? new Sprite(Texture.WHITE);
    v.position.set(x * T, y * T);
    v.width = v.height = T;
    v.blendMode = st.tint !== undefined ? "multiply" : "normal";
    v.tint = st.tint ?? hex(this.t.dark);
    v.alpha = st.tint !== undefined ? 1 : st.visible === false ? 1 : 1 - (st.alpha ?? 1);
    if (!old) {
      this.veil.addChild(v);
      this.veils.set(i, v);
    }
  }

  setCell(x: number, y: number, style: CellStyle | null): void {
    const a = this.ctx.area;
    if (x < 0 || y < 0 || x >= a.w || y >= a.h) return;
    const i = y * a.w + x, before = this.tile(x, y);
    if (style) this.styles.set(i, style);
    else this.styles.delete(i);
    if (style?.tile !== undefined) this.over.set(i, style.tile);
    else this.over.delete(i);
    const far = this.tile(x, y) !== before ? 1 : 0;
    for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < a.w && y + dy < a.h) this.place(x + dx, y + dy);
    this.atlas.flush();
  }

  view(y0: number, y1: number): void {
    this.rows.forEach((r, y) => (r.visible = y > y0 - 1 && y < y1 + 1));
  }

  destroy(): void {
    this.atlas.destroy();
  }
}

type G = CanvasRenderingContext2D;

const square = (g: G, c: string): void => {
  g.fillStyle = c;
  g.fillRect(-1, -1, R + 2, R + 2);
};

function skin(g: G, tex: HTMLCanvasElement, px: number, py: number, h: number): void {
  const B = 2;
  g.save();
  g.beginPath();
  g.rect(-B, -B, R + B * 2, h + B * 2);
  g.clip();
  for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
    const x = ox * PHASE * R - px * R, y = oy * PHASE * R - py * R;
    if (x < R + B && x + tex.width > -B && y < h + B && y + tex.height > -B) g.drawImage(tex, x, y);
  }
  g.restore();
}

function paintTop(g: G, mask: number, px: number, py: number, k: WallKit, broken: boolean): void {
  const f = k.t.family;
  skin(g, k.top, px, py, R);
  const lit = blend(k.t.key, k.t.light, 0.3);
  const strip = (x: number, y: number, w: number, h: number, c: string, a: number) => {
    g.fillStyle = fade(c, a);
    g.fillRect(x, y, w, h);
  };
  const w = f === "ink" ? 6 : f === "grit" ? 4 : 5;
  if (f === "grit") {
    if (!(mask & W)) for (let i = 1; i <= 3; i++) strip(0, -1, i * 7, R + 2, k.t.dark, 0.14);
    if (!(mask & S)) for (let i = 1; i <= 2; i++) strip(-1, R - i * 6, R + 2, i * 6, k.t.dark, 0.1);
  }
  if (!(mask & W)) strip(-1, -1, w, R + 2, k.t.dark, f === "minimal" ? 0.25 : f === "ink" ? 1 : 0.7);
  if (!(mask & E)) strip(R - w + 1, -1, w, R + 2, f === "ink" ? k.t.light : lit, f === "minimal" ? 0.35 : f === "ink" ? 0.9 : 0.4);
  if (!(mask & N)) strip(-1, -1, R + 2, w, f === "ink" ? k.t.dark : lit, f === "minimal" ? 0.35 : f === "ink" ? 1 : 0.55);
  if (!(mask & S)) strip(-1, R - w + 1, R + 2, w, f === "ink" ? k.t.light : lit, f === "minimal" ? 0.5 : f === "ink" ? 0.85 : 0.5);
  if (broken) fracture(g, R, R, k.t);
}

function paintFace(g: G, mask: number, px: number, h: number, k: WallKit, broken: boolean): void {
  const f = k.t.family;
  skin(g, k.face, px, 0, h);
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, fade(k.t.dark, f === "minimal" ? 0 : f === "ink" ? 0.1 : 0.12));
  gr.addColorStop(f === "ink" ? 0.5 : 0.7, fade(k.t.dark, f === "minimal" ? 0.06 : f === "ink" ? 0.18 : 0.36));
  gr.addColorStop(1, fade(k.t.dark, f === "minimal" ? 0.14 : f === "ink" ? 0.85 : 0.78));
  g.fillStyle = gr;
  g.fillRect(-1, 0, R + 2, h + 1);
  if (!k.low && k.hard && f !== "minimal") {
    g.fillStyle = fade(k.t.dark, f === "ink" ? 1 : 0.5);
    g.fillRect(-1, h * 0.8, R + 2, f === "ink" ? 4 : 2.5);
  }
  if (f !== "minimal") {
    g.fillStyle = fade(k.t.dark, f === "ink" ? 1 : 0.6);
    g.fillRect(-1, 0, R + 2, f === "ink" ? 5 : 3);
    g.fillRect(-1, h - 3, R + 2, 5);
    if (!(mask & W)) g.fillRect(-1, 0, f === "ink" ? 6 : 4, h);
    if (!(mask & E)) g.fillRect(R - (f === "ink" ? 5 : 2), 0, f === "ink" ? 6 : 3, h);
  }
  if (broken) fracture(g, R, h, k.t);
}

function fracture(g: G, w: number, h: number, t: Tones): void {
  g.strokeStyle = t.family === "minimal" ? fade(t.accent, 0.8) : t.dark;
  g.lineWidth = t.family === "grit" ? 3 : 5;
  g.lineJoin = "round";
  for (const line of [[0.2, 0, 0.42, 0.3, 0.34, 0.55, 0.6, 1], [0.42, 0.3, 0.74, 0.2, 1, 0.42], [0.34, 0.55, 0.1, 0.72, 0, 0.7]]) {
    g.beginPath();
    for (let i = 0; i < line.length; i += 2) g.lineTo(line[i]! * w, line[i + 1]! * h);
    g.stroke();
  }
}

function paintTraps(g: G, n: number, t: Tones, ctx: SceneCtx): void {
  const f = t.family, thorn = ctx.look.hazard === "thorns", ice = ctx.look.hazard === "ice";
  const body = thorn ? blend(css(ctx.look.foliage), t.dark, 0.4) : ice ? blend(t.second, "#dfeef2", 0.6) : blend("#8f9294", t.ground, 0.25);
  g.fillStyle = fade(t.dark, f === "minimal" ? 0.28 : 0.72);
  g.beginPath();
  g.roundRect(4, 6, R - 8, R - 10, f === "minimal" ? 14 : 4);
  g.fill();
  const r = seeded(`trap:${n}`);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const x = 17 + i * 23 + (j % 2) * 4 + (r() - 0.5) * 5, y = 30 + j * 21 + (r() - 0.5) * 3, h = 22 + r() * 6;
    for (const [pts, c] of [[[-7, 0, 0, -h, 0, 2], blend(body, t.dark, 0.5)], [[0, 2, 0, -h, 7, 0], blend(body, t.light, 0.35)]] as const) {
      g.fillStyle = c;
      g.beginPath();
      for (let q = 0; q < pts.length; q += 2) g.lineTo(x + pts[q]!, y + pts[q + 1]!);
      g.fill();
    }
    if (f !== "minimal") {
      g.fillStyle = t.accent;
      g.beginPath();
      g.moveTo(x - 1.8, y - h + 6);
      g.lineTo(x, y - h);
      g.lineTo(x + 1.8, y - h + 6);
      g.fill();
    }
  }
}
