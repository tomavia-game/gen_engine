import { Container, Sprite, Texture, TilingSprite } from "pixi.js";
import { Tile, type Area } from "@gen/spec";
import { blend, lift, sink, type Tones } from "@gen/design";
import type { CapKind } from "../assets/biomes";
import { hex } from "../assets/color";
import { makeCanvas } from "../assets/procedural";
import { T, tileAt, type SceneCtx, type ViewRect } from "../render2d/context";
import { mergeRects } from "../render2d/terrain/contours";
import type { TerrainBuild, TerrainLight } from "../render2d/terrain/side";
import { CellAtlas } from "./atlas";
import { E, N, NE, NW, PAD, PHASE, R, S, SE, SW, W, isHard, massColor, paintBreakable, paintLadder, paintPlatform, paintSolid, paintSpikes, type CellKit } from "./cells";
import { areaTones, css } from "./look";
import { materialCanvas } from "./material";
import { fade } from "./paint";

export interface CellStyle {
  tint?: number;
  alpha?: number;
  visible?: boolean;
  tile?: number;
}

export interface CellField {
  setCell(x: number, y: number, style: CellStyle | null): void;
}

const CHUNK = 16;
const K = T / R;

export function cellKit(t: Tones, ctx: Pick<SceneCtx, "look" | "area">, seed = ""): CellKit {
  const { look, area } = ctx;
  const base = massColor(t, look);
  const hard = isHard(look.groundStyle);
  const size = PHASE * R;
  return {
    t, look, base, hard,
    mass: materialCanvas(t, look.groundStyle, base, size, `${area.biome}${seed}`),
    wood: materialCanvas(t, "wood", css(look.wood), size, "plank"),
    brick: materialCanvas(t, hard ? look.groundStyle : "rock", blend(base, t.light, 0.18), size, "brk"),
    round: t.family === "minimal" ? 0.26 : hard ? 0.03 : t.family === "ink" ? 0.1 : 0.16,
    rough: t.family === "minimal" ? 0 : hard ? 0.012 : t.family === "ink" ? 0.05 : 0.07,
  };
}

export class SideField implements CellField {
  readonly root = new Container();
  private chunks = new Map<number, Container>();
  private cells = new Map<number, Sprite>();
  private over = new Map<number, number>();
  private styles = new Map<number, CellStyle>();
  private atlas = new CellAtlas();
  private kits = new Map<string, CellKit>();
  private cols: number;

  constructor(private ctx: SceneCtx, private t: Tones) {
    this.cols = Math.ceil(ctx.area.w / CHUNK);
    const { w, h } = ctx.area;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.place(x, y);
    this.atlas.flush();
  }

  private tile(x: number, y: number): number {
    const a = this.ctx.area;
    if (x < 0 || y < 0 || x >= a.w || y >= a.h) return y < 0 ? Tile.Empty : Tile.Solid;
    return this.over.get(y * a.w + x) ?? tileAt(a, x, y);
  }

  private kit(x: number, y: number): { kit: CellKit; id: string; cap: CapKind } {
    const { area, look } = this.ctx;
    const m = area.mat[y * area.w + x] ?? 0;
    const id = area.materials[m]?.key ?? "";
    let kit = this.kits.get(id);
    if (!kit) this.kits.set(id, (kit = cellKit(this.t, this.ctx, id)));
    return { kit, id, cap: look.capKind === "none" ? "rock" : look.capKind };
  }

  private mask(x: number, y: number): number {
    const s = (dx: number, dy: number) => this.tile(x + dx, y + dy) === Tile.Solid;
    return (s(0, -1) ? N : 0) | (s(1, -1) ? NE : 0) | (s(1, 0) ? E : 0) | (s(1, 1) ? SE : 0) | (s(0, 1) ? S : 0) | (s(-1, 1) ? SW : 0) | (s(-1, 0) ? W : 0) | (s(-1, -1) ? NW : 0);
  }

  private art(x: number, y: number): Texture | null {
    const v = this.tile(x, y);
    const px = ((x % PHASE) + PHASE) % PHASE, py = ((y % PHASE) + PHASE) % PHASE;
    const liquid = this.ctx.look.hazard === "lava" || this.ctx.look.hazard === "acid";
    switch (v) {
      case Tile.Solid: {
        const { kit, id, cap } = this.kit(x, y);
        const m = this.mask(x, y);
        return this.atlas.get(`s|${id}|${m}|${px}|${py}`, (g) => paintSolid(g, m, px, py, kit, cap));
      }
      case Tile.OneWay: {
        const l = this.tile(x - 1, y) !== Tile.OneWay, r = this.tile(x + 1, y) !== Tile.OneWay;
        const { kit } = this.kit(x, y);
        return this.atlas.get(`p|${l}|${r}|${px}`, (g) => paintPlatform(g, l, r, px, kit));
      }
      case Tile.Ladder: {
        const top = this.tile(x, y - 1) !== Tile.Ladder;
        const { kit } = this.kit(x, y);
        return this.atlas.get(`l|${top}`, (g) => paintLadder(g, top, kit));
      }
      case Tile.Breakable: {
        const { kit } = this.kit(x, y);
        return this.atlas.get(`b|${px}|${py}`, (g) => paintBreakable(g, px, py, kit));
      }
      case Tile.Hazard: {
        if (liquid) return null;
        const s = (dx: number, dy: number) => this.tile(x + dx, y + dy) === Tile.Solid;
        const dir = s(0, 1) ? 0 : s(0, -1) ? 2 : s(-1, 0) ? 1 : s(1, 0) ? 3 : 0;
        const { kit } = this.kit(x, y);
        return this.atlas.get(`h|${dir}|${px}|${py}`, (g) => paintSpikes(g, dir, px, py, kit));
      }
      default:
        return null;
    }
  }

  private place(x: number, y: number): void {
    const i = y * this.ctx.area.w + x;
    const tex = this.art(x, y);
    let s = this.cells.get(i);
    if (!tex) {
      if (s) {
        s.destroy();
        this.cells.delete(i);
      }
      return;
    }
    if (!s) {
      s = new Sprite(tex);
      s.scale.set(K);
      s.position.set(x * T - PAD * K, y * T - PAD * K);
      this.cells.set(i, s);
      const ck = Math.floor(y / CHUNK) * this.cols + Math.floor(x / CHUNK);
      let c = this.chunks.get(ck);
      if (!c) {
        this.chunks.set(ck, (c = new Container()));
        this.root.addChild(c);
      }
      c.addChild(s);
    } else s.texture = tex;
    const st = this.styles.get(i);
    s.tint = st?.tint ?? 0xffffff;
    s.alpha = st?.alpha ?? 1;
    s.visible = st?.visible ?? true;
  }

  setCell(x: number, y: number, style: CellStyle | null): void {
    const a = this.ctx.area;
    if (x < 0 || y < 0 || x >= a.w || y >= a.h) return;
    const i = y * a.w + x;
    const before = this.tile(x, y);
    if (style) this.styles.set(i, style);
    else this.styles.delete(i);
    if (style?.tile !== undefined) this.over.set(i, style.tile);
    else this.over.delete(i);
    if (this.tile(x, y) !== before) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (x + dx >= 0 && y + dy >= 0 && x + dx < a.w && y + dy < a.h) this.place(x + dx, y + dy);
    }
    else this.place(x, y);
    this.atlas.flush();
  }

  view(v: ViewRect): void {
    for (const [k, c] of this.chunks) {
      const x = (k % this.cols) * CHUNK, y = Math.floor(k / this.cols) * CHUNK;
      c.visible = x < v.x1 + 1 && x + CHUNK > v.x0 - 1 && y < v.y1 + 1 && y + CHUNK > v.y0 - 1;
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
    this.atlas.destroy();
  }
}

export function buildDrawnSide(ctx: SceneCtx): TerrainBuild & { field: SideField } {
  const { area, look } = ctx;
  const t = areaTones(ctx.spec, area);
  const back = new Container(), main = new Container(), front = new Container();
  const lights: TerrainLight[] = [];
  const animated: ((time: number) => void)[] = [];
  const own: Texture[] = [];
  const field = new SideField(ctx, t);
  const broken = new Set<number>();
  const behind = pocketShade(area, t, own);
  if (behind) back.addChild(behind);
  main.addChild(field.root, depthShade(area, t, own));

  const liquid = look.hazard === "lava" || look.hazard === "acid";
  const pools: [number, string, boolean][] = [[Tile.Water, css(look.water), false]];
  if (liquid) pools.push([Tile.Hazard, look.hazard === "lava" ? blend("#e8641f", t.accent, 0.4) : blend("#8fbf3a", t.second, 0.15), true]);
  for (const [tile, color, hot] of pools)
    for (const r of mergeRects(area.w, area.h, (x, y) => tileAt(area, x, y) === tile)) {
      pool(area, front, animated, own, r, color, hot, t);
      if (hot) for (let x = r.x; x < r.x + r.w; x += 3) lights.push({ x: x + 1, y: r.y + 0.3, r: 3.2, color: hex(color) });
    }

  return {
    back, main, front, lights, field,
    update(time, view) {
      for (const a of animated) a(time);
      field.view(view);
    },
    breakAt(wx, wy) {
      const stack = [[Math.floor(wx), Math.floor(wy)]];
      const seen = new Set<number>();
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) stack.push([Math.floor(wx) + dx!, Math.floor(wy) + dy!]);
      while (stack.length) {
        const [x, y] = stack.pop()! as [number, number];
        const k = y * area.w + x;
        if (seen.has(k) || broken.has(k)) continue;
        seen.add(k);
        if (tileAt(area, x, y) !== Tile.Breakable) continue;
        broken.add(k);
        field.setCell(x, y, { tile: Tile.Empty });
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
    },
    destroy() {
      field.destroy();
      back.destroy({ children: true });
      main.destroy({ children: true });
      front.destroy({ children: true });
      for (const x of own) x.destroy(true);
    },
  };
}

function lowMap(area: Area, own: Texture[], color: string, alphaAt: (x: number, y: number, qx: number, qy: number) => number): Sprite {
  const Q = 2;
  const [c, g] = makeCanvas(area.w * Q, area.h * Q);
  const im = g.createImageData(area.w * Q, area.h * Q);
  const n = hex(color);
  for (let y = 0; y < area.h * Q; y++)
    for (let x = 0; x < area.w * Q; x++) {
      const i = (y * area.w * Q + x) * 4;
      im.data[i] = (n >> 16) & 255;
      im.data[i + 1] = (n >> 8) & 255;
      im.data[i + 2] = n & 255;
      im.data[i + 3] = Math.max(0, Math.min(1, alphaAt(Math.floor(x / Q), Math.floor(y / Q), (x + 0.5) / Q, (y + 0.5) / Q))) * 255;
    }
  g.putImageData(im, 0, 0);
  const tex = Texture.from(c, true);
  own.push(tex);
  const s = new Sprite(tex);
  s.width = area.w * T;
  s.height = area.h * T;
  return s;
}

function distances(area: Area, solid: boolean): Float32Array {
  const { w, h } = area;
  const d = new Float32Array(w * h).fill(99);
  const is = (i: number) => (area.tiles[i] === Tile.Solid || area.tiles[i] === Tile.Breakable) === solid;
  for (let i = 0; i < w * h; i++) if (!is(i)) d[i] = 0;
  const step = (i: number, j: number, c: number) => {
    if (d[j]! + c < d[i]!) d[i] = d[j]! + c;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (x) step(i, i - 1, 1);
    if (y) step(i, i - w, 1);
    if (x && y) step(i, i - w - 1, 1.41);
    if (y && x < w - 1) step(i, i - w + 1, 1.41);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (x < w - 1) step(i, i + 1, 1);
    if (y < h - 1) step(i, i + w, 1);
    if (x < w - 1 && y < h - 1) step(i, i + w + 1, 1.41);
    if (x && y < h - 1) step(i, i + w - 1, 1.41);
  }
  return d;
}

function depthShade(area: Area, t: Tones, own: Texture[]): Sprite {
  const d = distances(area, true);
  const [from, span, most] = t.family === "ink" ? [0.8, 2.6, 0.94] : t.family === "grit" ? [0.8, 5, 0.78] : [0.8, 6, 0.34];
  return lowMap(area, own, t.family === "minimal" ? sink(t.ground, 0.45) : t.dark, (x, y) => {
    const v = d[y * area.w + x]!;
    const mottled = t.family === "minimal" ? 0 : (Math.sin(x * 0.37 + y * 0.61) * Math.sin(x * 0.17 - y * 0.29 + 2) + Math.sin(x * 0.09 + y * 0.13)) * 0.09;
    return v <= 0 ? 0 : Math.max(0, Math.min(most, ((v - from) / span) * most) + mottled * Math.min(1, v * 0.7));
  });
}

function pocketShade(area: Area, t: Tones, own: Texture[]): Sprite | null {
  const { w, h } = area;
  const roof = new Float32Array(w * h);
  let any = false;
  for (let x = 0; x < w; x++) {
    let since = 99;
    for (let y = 0; y < h; y++) {
      const v = area.tiles[y * w + x]!;
      const solid = v === Tile.Solid || v === Tile.Breakable;
      if (solid) since = 0;
      else {
        since += 1;
        roof[y * w + x] = since < 14 ? 1 - since / 14 : 0;
        if (since < 6) any = true;
      }
    }
  }
  if (!any) return null;
  const k = t.family === "minimal" ? 0.1 : t.family === "ink" ? 0.42 : 0.5;
  return lowMap(area, own, t.dark, (x, y) => roof[y * w + x]! * k);
}

function pool(area: Area, layer: Container, animated: ((t: number) => void)[], own: Texture[], r: { x: number; y: number; w: number; h: number }, color: string, hot: boolean, t: Tones): void {
  const f = t.family;
  const top = !(r.y > 0 && tileAt(area, r.x, r.y - 1) === tileAt(area, r.x, r.y));
  const x = r.x * T, y = r.y * T, w = r.w * T, h = r.h * T;
  const [c, g] = makeCanvas(4, 128);
  const gr = g.createLinearGradient(0, 0, 0, 128);
  const a0 = hot ? 0.96 : f === "ink" ? 0.86 : f === "grit" ? 0.72 : 0.6;
  gr.addColorStop(0, fade(hot ? lift(color, 0.15) : color, a0));
  gr.addColorStop(1, fade(blend(color, t.dark, hot ? 0.5 : f === "minimal" ? 0.25 : 0.75), Math.min(1, a0 + 0.2)));
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 128);
  const tex = Texture.from(c, true);
  own.push(tex);
  const body = new Sprite(tex);
  body.position.set(x, y + (top ? 0.16 * T : 0));
  body.width = w;
  body.height = h - (top ? 0.16 * T : 0);
  layer.addChild(body);
  if (!top) return;
  for (const [i, [amp, speed, alpha, dy]] of ([[5, 13, 1, 0], [4, -9, 0.6, 9]] as const).entries()) {
    if (f === "minimal" && i) continue;
    const wt = Texture.from(waveArt(t, color, amp, hot, i === 1), true);
    own.push(wt);
    const s = new TilingSprite({ texture: wt, width: w, height: 24 });
    s.position.set(x, y + dy);
    s.alpha = alpha;
    layer.addChild(s);
    animated.push((time) => {
      s.tilePosition.x = time * speed * (f === "minimal" ? 0.5 : 1);
      s.y = y + dy + Math.sin(time * 1.1 + i * 2 + r.x) * 1.6;
    });
  }
}

function waveArt(t: Tones, color: string, amp: number, hot: boolean, second: boolean): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 24);
  const f = t.family;
  const yAt = (x: number) => 8 + (f === "minimal" ? 0 : Math.sin((x / 256) * Math.PI * 4) * amp * 0.6 + Math.sin((x / 256) * Math.PI * 10 + 1) * amp * 0.35);
  if (!second) {
    g.beginPath();
    g.moveTo(0, 24);
    for (let x = 0; x <= 256; x += 4) g.lineTo(x, yAt(x));
    g.lineTo(256, 24);
    g.closePath();
    g.fillStyle = fade(hot ? lift(color, 0.2) : color, hot ? 0.96 : f === "ink" ? 0.86 : f === "grit" ? 0.72 : 0.6);
    g.fill();
  }
  g.strokeStyle = hot ? lift(color, 0.65) : f === "ink" ? t.light : f === "grit" ? blend(color, t.key, 0.65) : blend(color, "#ffffff", 0.7);
  g.lineWidth = f === "ink" ? 4 : f === "minimal" ? 5 : 2.4;
  g.lineCap = "round";
  if (second) g.setLineDash(f === "ink" ? [34, 46, 12, 36] : [18, 40, 40, 30]);
  g.beginPath();
  for (let x = 0; x <= 256; x += 4) (x ? g.lineTo : g.moveTo).call(g, x, yAt(x));
  g.stroke();
  return c;
}
