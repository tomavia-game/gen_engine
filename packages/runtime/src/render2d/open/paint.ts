/**
 * Paints one chunk of an open area into a render texture: ground by district,
 * hill shading, paths, sidewalks and roads with lane markings, water, cliffs,
 * flat blocks and buildings (roof plus a facade strip on the south side, with a
 * cast shadow). Everything static that lies flat goes here once; upright things
 * (trees, stations, lamps, decor) are sprites sorted with entities (props.ts).
 *
 * Drawing happens in world units (T per tile) with a one-tile margin around the
 * chunk so rounded edges and shadows continue seamlessly into the next chunk.
 */
import { Container, Graphics, Matrix, RenderTexture, Sprite } from "pixi.js";
import type { Area } from "@gen/spec";
import { css, darken, lighten, mix } from "../../assets/color";
import { hashStr, rng } from "../../assets/hash";
import { makeCanvas } from "../../assets/procedural";
import { T, type SceneCtx } from "../context";
import { flat, mergeRects, roundLoop, toShapes, traceLoops } from "../terrain/contours";
import { surfaceFill, type SurfaceFill } from "../terrain/surfaces";
import { Cell, UPRIGHT_BLOCKS, type CellKind, type Marking, type OpenGrid } from "./classify";
import { isUrban, openBiomeLook, roofColor, surfaceColors } from "./looks";

export interface PaintEnv {
  ctx: SceneCtx;
  area: Area;
  grid: OpenGrid;
  markings: Marking[];
  /** Texture pixels per tile. */
  ppt: number;
  /** Block ids by index (BuiltWorld.blocks). */
  blockIds: string[];
}

const M = 1;

/** Render chunk (cx, cy) into `rt` (created when absent). */
export function paintChunk(env: PaintEnv, cx: number, cy: number, rt?: RenderTexture): RenderTexture {
  const { grid, ppt, ctx } = env;
  const C = grid.chunk;
  const size = C * ppt;
  const target = rt ?? RenderTexture.create({ width: size, height: size, resolution: 1 });
  const root = new Container();
  const world = new Container();
  root.addChild(world);
  const x0 = cx * C, y0 = cy * C;
  world.scale.set(ppt / T);
  world.position.set(-x0 * ppt, -y0 * ppt);
  drawChunk(env, world, x0 - M, y0 - M, C + 2 * M);
  ctx.renderer.render({ container: root, target, clear: true });
  root.destroy({ children: true });
  return target;
}

/** Cell kind lookup in area coordinates; outside is cliff. */
function kindAt(g: OpenGrid, x: number, y: number): CellKind {
  return x < 0 || y < 0 || x >= g.w || y >= g.h ? Cell.Cliff : (g.kind[y * g.w + x]! as CellKind);
}

function drawChunk(env: PaintEnv, world: Container, rx: number, ry: number, n: number): void {
  const { grid, area, ctx } = env;
  const low = ctx.quality === "low";
  const g = new Graphics();
  world.addChild(g);
  const inRegion = (f: (x: number, y: number) => boolean) => (lx: number, ly: number) => f(rx + lx, ry + ly);
  const shapes = (pred: (x: number, y: number) => boolean) => toShapes(traceLoops(n, n, inRegion(pred)));
  const poly = (loop: { x: number; y: number }[], r: number) => flat(roundLoop(loop, r, 4), T, rx * T, ry * T);
  const district = (x: number, y: number) => grid.district[Math.max(0, Math.min(grid.h - 1, y)) * grid.w + Math.max(0, Math.min(grid.w - 1, x))]!;
  const biomeOf = (d: number) => area.open!.districts[d]?.biome ?? area.biome;
  const fillCache = new Map<string, SurfaceFill>();
  const fill = (key: string, make: () => SurfaceFill) => {
    let f = fillCache.get(key);
    if (!f) fillCache.set(key, (f = make()));
    return f;
  };
  const districtsHere = new Set<number>();
  for (let y = ry; y < ry + n; y++) for (let x = rx; x < rx + n; x++) districtsHere.add(district(x, y));

  // 1. Ground, per district.
  for (const d of districtsHere) {
    const biome = biomeOf(d);
    const look = openBiomeLook(biome);
    const urban = isUrban(biome);
    const col = urban ? mix(look.floor, 0x8a8a7a, 0.25) : look.floor;
    const f = fill(`ground:${biome}`, () => surfaceFill(ctx, [`terrain:${biome}:ground`, `terrain:${biome}:floor`], urban ? "soil" : look.floorStyle, col, 3, `og-${biome}`));
    for (const r of mergeRects(n, n, inRegion((x, y) => district(x, y) === d))) {
      g.rect((rx + r.x) * T, (ry + r.y) * T, r.w * T, r.h * T).fill({ texture: f.texture, matrix: f.matrix, textureSpace: "global" });
    }
  }
  // Soft tonal blobs so open ground never looks stamped.
  const r = rng(hashStr(`${rx}:${ry}`));
  const blobs = new Container();
  for (let i = 0; i < (low ? 6 : 16); i++) {
    const s = new Sprite(ctx.tex.glow);
    s.anchor.set(0.5);
    const bx = rx + r() * n, by = ry + r() * n;
    const look = openBiomeLook(biomeOf(district(Math.floor(bx), Math.floor(by))));
    s.position.set(bx * T, by * T);
    const k = 3 + r() * 4;
    s.scale.set((k * T) / 128, (k * T * (0.6 + r() * 0.4)) / 128);
    s.tint = r() < 0.55 ? darken(look.floor, 0.45) : lighten(look.floor, 0.35);
    s.alpha = 0.1 + r() * 0.08;
    blobs.addChild(s);
  }
  world.addChild(blobs);
  const g2 = new Graphics();
  world.addChild(g2);

  // 2. Hill shading from the visual elevation, lit from the north-west.
  const elev = area.open!.elev;
  if (elev && !low) {
    const e = (x: number, y: number) => elev[Math.max(0, Math.min(grid.h - 1, y)) * grid.w + Math.max(0, Math.min(grid.w - 1, x))] ?? 0;
    for (let y = ry; y < ry + n; y++) for (let x = rx; x < rx + n; x++) {
      const k = kindAt(grid, x, y);
      if (k === Cell.Water || k === Cell.Sky || k === Cell.Building) continue;
      const s = (e(x - 1, y - 1) - e(x + 1, y + 1)) * 0.5;
      const a = Math.min(0.22, Math.abs(s) * 0.16);
      if (a < 0.02) continue;
      g2.rect(x * T, y * T, T, T).fill({ color: s > 0 ? 0xfff4dc : 0x1a1420, alpha: a });
    }
  }

  // 3. Paving, paths, sidewalks, roads.
  for (const d of districtsHere) {
    const biome = biomeOf(d);
    const sc = surfaceColors(biome);
    const inD = (x: number, y: number) => district(x, y) === d;
    const paving = fill(`paving:${biome}`, () => surfaceFill(ctx, [`terrain:${biome}:plaza`, `terrain:${biome}:floor`], "tiles", sc.paving, 2, `pv-${biome}`));
    for (const s of shapes((x, y) => inD(x, y) && kindAt(grid, x, y) === Cell.Paving)) {
      const outer = poly(s.outer, 0.3);
      g2.poly(outer).fill({ texture: paving.texture, matrix: paving.matrix, textureSpace: "global" });
      g2.poly(outer).stroke({ width: 0.08 * T, color: darken(sc.paving, 0.35), alpha: 0.5, alignment: 1 });
    }
    const path = fill(`path:${biome}`, () => surfaceFill(ctx, [`terrain:${biome}:path`], openBiomeLook(biome).pathStyle, sc.path, 3, `pa-${biome}`));
    for (const s of shapes((x, y) => inD(x, y) && kindAt(grid, x, y) === Cell.Path)) {
      const outer = poly(s.outer, 0.6);
      g2.poly(outer).stroke({ width: 0.3 * T, color: darken(sc.path, 0.3), alpha: 0.3, alignment: 0, join: "round" });
      g2.poly(outer).fill({ texture: path.texture, matrix: path.matrix, textureSpace: "global" });
    }
    const walk = fill(`sidewalk:${biome}`, () => surfaceFill(ctx, [`terrain:${biome}:sidewalk`], "tiles", sc.sidewalk, 1, `sw-${biome}`));
    for (const rc of mergeRects(n, n, inRegion((x, y) => inD(x, y) && kindAt(grid, x, y) === Cell.Sidewalk))) {
      g2.rect((rx + rc.x) * T, (ry + rc.y) * T, rc.w * T, rc.h * T).fill({ texture: walk.texture, matrix: walk.matrix, textureSpace: "global" });
    }
    const asphalt = fill(`road:${biome}`, () => roadFill(ctx, biome, sc.road));
    for (const rc of mergeRects(n, n, inRegion((x, y) => inD(x, y) && kindAt(grid, x, y) === Cell.Road))) {
      g2.rect((rx + rc.x) * T, (ry + rc.y) * T, rc.w * T, rc.h * T).fill({ texture: asphalt.texture, matrix: asphalt.matrix, textureSpace: "global" });
    }
    // Kerbs: a light edge where the sidewalk meets the road, a soft gutter shadow on the road.
    for (let y = ry; y < ry + n; y++) for (let x = rx; x < rx + n; x++) {
      if (!inD(x, y) || kindAt(grid, x, y) !== Cell.Sidewalk) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (kindAt(grid, x + dx, y + dy) !== Cell.Road) continue;
        const ex = dx === 1 ? (x + 1) * T - 0.12 * T : x * T, ey = dy === 1 ? (y + 1) * T - 0.12 * T : y * T;
        const ew = dx === 0 ? T : 0.12 * T, eh = dy === 0 ? T : 0.12 * T;
        g2.rect(ex, ey, ew, eh).fill({ color: sc.kerb, alpha: 0.9 });
        const gx = dx === 1 ? (x + 1) * T : dx === -1 ? x * T - 0.18 * T : x * T, gy = dy === 1 ? (y + 1) * T : dy === -1 ? y * T - 0.18 * T : y * T;
        g2.rect(gx, gy, dx === 0 ? T : 0.18 * T, dy === 0 ? T : 0.18 * T).fill({ color: 0x000000, alpha: 0.16 });
      }
    }
  }
  drawMarkings(g2, env, rx, ry, n);

  // 4. Water with a foam line and a dark shore.
  const waterGfx = new Graphics();
  world.addChild(waterGfx);
  for (const s of shapes((x, y) => kindAt(grid, x, y) === Cell.Water)) {
    const look = openBiomeLook(biomeOf(district(rx + Math.floor(n / 2), ry + Math.floor(n / 2))));
    const wt = ctx.lib.canvasTexture(`ow-water:${look.water}`, () => waterCanvas(look.water));
    const outer = poly(s.outer, 0.5);
    const holes = s.holes.map((h) => poly(h, 0.5));
    waterGfx.poly(outer).fill({ texture: wt, matrix: new Matrix().scale((3 * T) / 256, (3 * T) / 256), textureSpace: "global" });
    if (holes.length) {
      for (const h of holes) waterGfx.poly(h);
      waterGfx.cut();
    }
    for (const loop of [outer, ...holes]) {
      const hole = loop !== outer;
      waterGfx.poly(loop).stroke({ width: 0.45 * T, color: darken(look.water, 0.5), alpha: 0.3, alignment: hole ? 0 : 1, join: "round" });
      waterGfx.poly(loop).stroke({ width: 0.08 * T, color: 0xffffff, alpha: 0.55, alignment: hole ? 0 : 1, join: "round" });
    }
  }

  // 4b. Open sky between floating islands: no water, a sky with soft clouds, a dark rim on the
  // island's edge and the island's own rock face hanging over the void on its south side.
  drawSky(world, env, rx, ry, n, shapes, poly, (x, y) => biomeOf(district(x, y)));

  // 5. Cliffs and rough ground, low fences.
  const rock = new Graphics();
  world.addChild(rock);
  for (const d of districtsHere) {
    const biome = biomeOf(d);
    const look = openBiomeLook(biome);
    const urban = isUrban(biome);
    const base = urban ? mix(look.wall, 0x2a2a30, 0.35) : mix(look.rock, look.foliage, look.floorStyle === "grass" ? 0.35 : 0.1);
    const rf = fill(`cliff:${biome}`, () => surfaceFill(ctx, [`terrain:${biome}:wall`], look.wallStyle, base, 2.5, `cl-${biome}`));
    for (const s of shapes((x, y) => district(x, y) === d && kindAt(grid, x, y) === Cell.Cliff)) {
      const outer = poly(s.outer, 0.45);
      rock.poly(outer).stroke({ width: 0.5 * T, color: 0x000000, alpha: 0.18, alignment: 0, join: "round" });
      rock.poly(outer).fill({ texture: rf.texture, matrix: rf.matrix, textureSpace: "global", color: 0xc8c8c8 });
      if (s.holes.length) {
        for (const h of s.holes) rock.poly(poly(h, 0.45));
        rock.cut();
      }
      rock.poly(outer).stroke({ width: 0.12 * T, color: lighten(base, 0.3), alpha: 0.5, alignment: 1, join: "round" });
    }
  }
  for (let y = ry; y < ry + n; y++) for (let x = rx; x < rx + n; x++) {
    if (kindAt(grid, x, y) !== Cell.Low) continue;
    const c = openBiomeLook(biomeOf(district(x, y))).wood;
    rock.rect(x * T, (y + 0.4) * T, T, 0.2 * T).fill(darken(c, 0.1)).rect(x * T + 0.1 * T, (y + 0.2) * T, 0.14 * T, 0.6 * T).fill(lighten(c, 0.1));
  }

  // 6. Flat blocks: a textured top and a short south face so they read as raised.
  const blocks = new Graphics();
  world.addChild(blocks);
  const shadowsUpright = new Graphics();
  world.addChild(shadowsUpright);
  for (let y = ry; y < ry + n; y++) for (let x = rx; x < rx + n; x++) {
    if (x < 0 || y < 0 || x >= grid.w || y >= grid.h) continue;
    const bi = grid.block[y * grid.w + x]!;
    if (!bi) continue;
    const kind = grid.blockKinds[bi] ?? "";
    if (UPRIGHT_BLOCKS.has(kind)) {
      // A contact shadow for the upright sprite (props.ts) standing here.
      shadowsUpright.ellipse((x + 0.5) * T, (y + 0.78) * T, (kind === "tree" ? 0.55 : 0.4) * T, 0.2 * T).fill({ color: 0x000000, alpha: 0.22 });
      continue;
    }
    drawBlock(blocks, env, x, y, bi, kind);
  }

  // 7. Buildings.
  const cx = Math.floor((rx + M) / grid.chunk), cy = Math.floor((ry + M) / grid.chunk);
  const near = new Set<number>();
  for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
    if (i < 0 || j < 0 || i >= grid.cols || j >= grid.rows) continue;
    for (const b of grid.chunkBuildings[j * grid.cols + i]!) near.add(b);
  }
  const shadowG = new Graphics();
  const bodyG = new Graphics();
  world.addChild(shadowG, bodyG);
  for (const bi of [...near].sort((a, b) => a - b)) drawBuilding(shadowG, bodyG, env, bi, rx, ry, n);
}

function drawMarkings(g: Graphics, env: PaintEnv, rx: number, ry: number, n: number): void {
  const pad = 2;
  for (const m of env.markings) {
    if (Math.max(m.x0, m.x1) < rx - pad || Math.min(m.x0, m.x1) > rx + n + pad || Math.max(m.y0, m.y1) < ry - pad || Math.min(m.y0, m.y1) > ry + n + pad) continue;
    const len = Math.hypot(m.x1 - m.x0, m.y1 - m.y0);
    const ux = (m.x1 - m.x0) / len, uy = (m.y1 - m.y0) / len;
    if (m.style === "double") {
      for (const off of [-0.09, 0.09]) {
        g.moveTo((m.x0 - uy * off) * T, (m.y0 + ux * off) * T).lineTo((m.x1 - uy * off) * T, (m.y1 + ux * off) * T);
      }
      g.stroke({ width: 0.08 * T, color: 0xe8c040, alpha: 0.9 });
      continue;
    }
    // Dashes on a fixed world rhythm so they line up across chunks.
    const dash = 1.2, gap = 1.3, period = dash + gap;
    const start = Math.ceil((m.x0 * ux + m.y0 * uy) / period) * period - (m.x0 * ux + m.y0 * uy);
    for (let t = start; t < len; t += period) {
      const a = Math.max(0, t), b = Math.min(len, t + dash);
      if (b <= a) continue;
      g.moveTo((m.x0 + ux * a) * T, (m.y0 + uy * a) * T).lineTo((m.x0 + ux * b) * T, (m.y0 + uy * b) * T);
    }
    g.stroke({ width: (m.style === "lane" ? 0.07 : 0.1) * T, color: 0xf2efe6, alpha: m.style === "lane" ? 0.6 : 0.85 });
  }
}

function drawBlock(g: Graphics, env: PaintEnv, x: number, y: number, bi: number, kind: string): void {
  const { ctx } = env;
  const id = env.blockIds[bi] ?? "";
  const b = ctx.spec.blocks?.find((s) => s.id === id);
  const words = `${b?.name ?? ""} ${b?.look.tags ?? ""}`.toLowerCase();
  const tex = ctx.lib.texture(`block:${id}`, x, y);
  const base = blockColor(kind, words, id);
  const X = x * T, Y = y * T;
  const face = 0.22 * T;
  if (tex) {
    const k = T / tex.tex.width;
    g.rect(X, Y, T, T - face).fill({ texture: tex.tex, matrix: new Matrix().scale(k, k).translate(X, Y), textureSpace: "global" });
  } else {
    g.rect(X, Y, T, T - face).fill(base);
    const r = rng(hashStr(`${id}:${x}:${y}`));
    // Grain: planks run across, stone gets cracks, ore gets coloured specks.
    if (/plank|wood|log/.test(words)) for (let k = 1; k < 3; k++) g.rect(X, Y + (k * (T - face)) / 3, T, 2).fill({ color: darken(base, 0.35), alpha: 0.7 });
    else if (kind === "built" || /cobble|brick/.test(words)) {
      for (let k = 0; k < 3; k++) g.roundRect(X + 4 + r() * (T - 26), Y + 4 + r() * (T - face - 22), 16 + r() * 8, 12 + r() * 6, 4).fill({ color: lighten(base, 0.12), alpha: 0.8 }).stroke({ width: 1.5, color: darken(base, 0.4), alpha: 0.6 });
    } else {
      g.moveTo(X + r() * T, Y + 4).lineTo(X + T * 0.5, Y + T * 0.35).lineTo(X + r() * T, Y + T - face - 4).stroke({ width: 2, color: darken(base, 0.35), alpha: 0.5 });
    }
    if (kind === "ore") {
      const fleck = oreColor(words, id);
      for (let k = 0; k < 5; k++) g.circle(X + 8 + r() * (T - 16), Y + 6 + r() * (T - face - 12), 3 + r() * 3).fill(fleck).stroke({ width: 1, color: darken(fleck, 0.5) });
    }
    if (kind === "seal") g.moveTo(X, Y + T * 0.3).bezierCurveTo(X + T * 0.4, Y, X + T * 0.6, Y + T * 0.6, X + T, Y + T * 0.2).stroke({ width: 3, color: 0x6a4a2a, alpha: 0.8 });
  }
  // Bevel and the south face.
  g.rect(X, Y, T, 3).fill({ color: 0xffffff, alpha: 0.25 }).rect(X, Y, 3, T - face).fill({ color: 0xffffff, alpha: 0.15 });
  g.rect(X + T - 3, Y, 3, T - face).fill({ color: 0x000000, alpha: 0.15 });
  g.rect(X, Y + T - face, T, face).fill(darken(base, 0.35)).rect(X, Y + T - 3, T, 3).fill({ color: 0x000000, alpha: 0.3 });
}

export function blockColor(kind: string, words: string, id: string): number {
  if (/plank|wood|log/.test(words)) return 0xa8763e;
  if (/cobble/.test(words)) return 0x8a8a86;
  if (/brick/.test(words)) return 0xa8563e;
  if (/basalt|ash|black/.test(words)) return 0x3a3438;
  if (/sand/.test(words)) return 0xd8c08a;
  if (/snow/.test(words)) return 0xeef2f8;
  if (/dirt|soil|clay|mud/.test(words)) return 0x7a5a3a;
  switch (kind) {
    case "rock": case "ore": return 0x8a8884;
    case "soil": case "crop": return 0x7a5a3a;
    case "seal": return 0x5a5652;
    case "built": return 0xa8a090;
    default: return mix(0x8a8884, hashStr(id) & 0xffffff, 0.15);
  }
}

export function oreColor(words: string, id: string): number {
  if (/coal/.test(words)) return 0x1e1e22;
  if (/iron|rust/.test(words)) return 0xb0583a;
  if (/copper/.test(words)) return 0xd08a48;
  if (/gold/.test(words)) return 0xf0c840;
  if (/sun|orange|glow/.test(words)) return 0xffa630;
  if (/crystal|gem|blue/.test(words)) return 0x6ad0f0;
  return mix(0x9a9a9a, hashStr(id) & 0xffffff, 0.7);
}

function drawBuilding(shadow: Graphics, body: Graphics, env: PaintEnv, bi: number, rx: number, ry: number, n: number): void {
  const { area, ctx, grid } = env;
  const b = area.open!.buildings[bi]!;
  const { x, y, w, h } = b.rect;
  if (x > rx + n + 2 || y > ry + n + 2 || x + w < rx - 2 || y + h < ry - 2) return;
  const d = grid.district[Math.min(grid.h - 1, Math.floor(y + h / 2)) * grid.w + Math.min(grid.w - 1, Math.floor(x + w / 2))]!;
  const biome = area.open!.districts[d]?.biome ?? area.biome;
  const look = openBiomeLook(biome);
  const seed = hashStr(`${x}:${y}`);
  // Taller buildings show more facade and cast a longer shadow (light from the north-west).
  const fh = Math.min(h * 0.45, 0.45 + 0.12 * b.floors);
  const sh = Math.min(2.2, 0.25 + 0.16 * b.floors);
  shadow.poly([(x + w) * T, y * T, (x + w + sh) * T, (y + sh * 0.6) * T, (x + w + sh) * T, (y + h + sh * 0.6) * T, (x + sh) * T, (y + h + sh * 0.6) * T, x * T, (y + h) * T, (x + w) * T, (y + h) * T]).fill({ color: 0x0a0814, alpha: 0.28 });
  // Facade: the library strip tiled along the south wall, or a wall with window rows.
  const fy = (y + h - fh) * T, fw = w * T, fhh = fh * T;
  const facade = ctx.lib.texture(b.facade, x, y);
  const wall = mix(look.wall, roofColor(biome, seed >> 3), 0.3);
  if (facade) {
    // Facade textures are one storey per tile; the strip shows the lowest storeys foreshortened.
    const k = Math.max(fhh, T * 0.8) / facade.tex.height;
    body.rect(x * T, fy, fw, fhh).fill({ texture: facade.tex, matrix: new Matrix().scale(k, k).translate(x * T, fy), textureSpace: "global" });
  } else {
    body.rect(x * T, fy, fw, fhh).fill(wall);
    const rows = Math.max(1, Math.min(4, Math.round(fh / 0.35)));
    const winCol = mix(0x2a3a4a, look.water, 0.25);
    for (let row = 0; row < rows; row++) {
      const wy = fy + (row + 0.25) * (fhh / rows);
      for (let wx = x + 0.3; wx < x + w - 0.35; wx += 0.7) body.rect(wx * T, wy, 0.32 * T, (fhh / rows) * 0.45).fill({ color: winCol, alpha: 0.85 });
    }
    body.rect(x * T, fy + fhh - 0.08 * T, fw, 0.08 * T).fill({ color: 0x000000, alpha: 0.35 });
  }
  body.rect(x * T, fy, fw, 0.05 * T).fill({ color: 0x000000, alpha: 0.35 });
  // Roof: library texture or a flat roof with a parapet and some rooftop kit.
  const roofH = (h - fh) * T;
  const roof = ctx.lib.texture(b.roof, x, y);
  const rc = roofColor(biome, seed);
  if (roof) {
    const k = (2 * T) / roof.tex.width;
    body.rect(x * T, y * T, fw, roofH).fill({ texture: roof.tex, matrix: new Matrix().scale(k, k), textureSpace: "global" });
  } else {
    const rf = surfaceFill(ctx, [], biome === "suburbs" ? "tiles" : "sand", 0xe6e6e6, 2, "roof");
    body.rect(x * T, y * T, fw, roofH).fill({ texture: rf.texture, matrix: rf.matrix, textureSpace: "global", color: rc });
    const p = 0.16 * T;
    body.rect(x * T, y * T, fw, roofH).stroke({ width: p, color: lighten(rc, 0.18), alignment: 1 });
    body.rect(x * T + p, y * T + p, fw - 2 * p, 0.06 * T).fill({ color: 0x000000, alpha: 0.18 });
    const r = rng(seed);
    const kit = Math.floor(w * h / 10);
    for (let i = 0; i < Math.min(5, kit); i++) {
      const kx = x + 0.4 + r() * Math.max(0.1, w - 1.4), ky = y + 0.4 + r() * Math.max(0.1, h - fh - 1.2);
      const kw = 0.5 + r() * 0.6, kh = 0.4 + r() * 0.4;
      body.rect((kx + 0.12) * T, (ky + 0.12) * T, kw * T, kh * T).fill({ color: 0x000000, alpha: 0.22 });
      body.rect(kx * T, ky * T, kw * T, kh * T).fill(r() < 0.5 ? 0xb8bcc4 : darken(rc, 0.25)).stroke({ width: 2, color: 0x000000, alpha: 0.25 });
    }
  }
  body.rect(x * T, y * T, fw, h * T).stroke({ width: 0.05 * T, color: 0x14101c, alpha: 0.55, alignment: 1 });
  // A point of interest: a coloured door and a roof badge.
  if (b.poi) {
    const poi = area.open!.pois.find((p) => p.id === b.poi);
    const col = POI_COLORS[poi?.kind ?? ""] ?? 0xf0c860;
    const dx = poi?.door ? poi.door.x + 0.5 : x + w / 2;
    body.rect((dx - 0.4) * T, (y + h) * T - fhh * 0.7, 0.8 * T, fhh * 0.7).fill(darken(col, 0.2)).stroke({ width: 2, color: 0x000000, alpha: 0.4 });
    body.rect((dx - 0.55) * T, (y + h) * T - fhh * 0.82, 1.1 * T, fhh * 0.14).fill(col);
    const bx = (x + w / 2) * T, by = (y + (h - fh) / 2) * T;
    body.circle(bx, by, 0.55 * T).fill({ color: 0x000000, alpha: 0.25 });
    body.circle(bx, by - 3, 0.5 * T).fill(col).stroke({ width: 3, color: 0xffffff, alpha: 0.85 });
  }
}

const POI_COLORS: Record<string, number> = {
  safehouse: 0x5ab06a, home: 0x5ab06a, shop: 0xf0c860, armory: 0xd85a40, garage: 0xe08a30, clinic: 0xe8e8e8, station: 0x3a6fd8,
  hangout: 0xb05ad8, race_start: 0xf0f0f0, dock: 0x4aa0c8, tower: 0xd84a4a, landmark: 0xf0c860,
};

function roadFill(ctx: SceneCtx, biome: string, color: number): SurfaceFill {
  const t = ctx.lib.texture(`terrain:${biome}:road`);
  if (t) {
    const span = 4 * T;
    return { texture: t.tex, matrix: new Matrix().scale(span / t.tex.width, span / t.tex.width), real: true };
  }
  const size = ctx.quality === "low" ? 128 : 256;
  const tex = ctx.lib.canvasTexture(`ow-asphalt:${color}:${size}`, () => asphaltCanvas(color, size));
  const span = 4 * T;
  return { texture: tex, matrix: new Matrix().scale(span / size, span / size), real: false };
}

function asphaltCanvas(base: number, size: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(size, size);
  g.fillStyle = css(base);
  g.fillRect(0, 0, size, size);
  const r = rng(7);
  for (let i = 0; i < size * 6; i++) {
    g.fillStyle = css(r() < 0.5 ? darken(base, 0.25) : lighten(base, 0.12), 0.5);
    g.fillRect(r() * size, r() * size, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  // A few worn patches and a tar seam.
  for (let i = 0; i < 4; i++) {
    g.fillStyle = css(darken(base, 0.12), 0.35);
    g.beginPath();
    g.ellipse(r() * size, r() * size, 20 + r() * 30, 10 + r() * 20, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = css(darken(base, 0.35), 0.4);
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, r() * size);
  for (let x = 0; x <= size; x += 16) g.lineTo(x, size * 0.3 + Math.sin(x * 0.05) * 12);
  g.stroke();
  return c;
}

/** Depth of an island's rock face drawn over the sky south of it, in tiles. */
export const SKY_FACE = 0.75;

function drawSky(
  world: Container, env: PaintEnv, rx: number, ry: number, n: number,
  shapes: (pred: (x: number, y: number) => boolean) => ReturnType<typeof toShapes>,
  poly: (loop: { x: number; y: number }[], r: number) => number[],
  biomeAt: (x: number, y: number) => string,
): void {
  const { grid, ctx } = env;
  const isSky = (x: number, y: number) => kindAt(grid, x, y) === Cell.Sky;
  let any = false;
  for (let y = ry; y < ry + n && !any; y++) for (let x = rx; x < rx + n; x++) if (isSky(x, y)) { any = true; break; }
  if (!any) return;
  const g = new Graphics();
  world.addChild(g);
  const look = openBiomeLook(biomeAt(rx + Math.floor(n / 2), ry + Math.floor(n / 2)));
  // One sky for the whole world, whichever district owns the channel tile: the airy biome's azure.
  const skyCol = skyColor(openBiomeLook(SKY_BIOME).water);
  const st = ctx.lib.canvasTexture(`ow-sky:${skyCol}`, () => skyCanvas(skyCol));
  const rim = darken(look.rock, 0.55);
  for (const s of shapes(isSky)) {
    const outer = poly(s.outer, 0.5);
    const holes = s.holes.map((h) => poly(h, 0.5));
    g.poly(outer).fill({ texture: st, matrix: new Matrix().scale((8 * T) / 256, (8 * T) / 256), textureSpace: "global" });
    if (holes.length) {
      for (const h of holes) g.poly(h);
      g.cut();
    }
    // The island's shadow falls into the sky all round its edge, then a dark rock rim right at it.
    for (const loop of [outer, ...holes]) {
      const al = loop !== outer ? 0 : 1;
      g.poly(loop).stroke({ width: 0.9 * T, color: darken(skyCol, 0.35), alpha: 0.28, alignment: al, join: "round" });
      g.poly(loop).stroke({ width: 0.22 * T, color: rim, alpha: 0.85, alignment: al, join: "round" });
    }
  }
  // South faces: where an island lies north of the sky, its rock side shows below its edge (the
  // view is top-down and north-up, so a raised thing shows its south face, as buildings do).
  for (let y = ry; y < ry + n; y++) for (let x = rx; x < rx + n; x++) {
    if (!isSky(x, y) || isSky(x, y - 1) || y - 1 < 0) continue;
    const rock = openBiomeLook(biomeAt(x, y - 1)).rock;
    g.rect(x * T, y * T, T, SKY_FACE * T).fill({ color: darken(rock, 0.25), alpha: 0.95 });
    g.rect(x * T, y * T, T, 0.12 * T).fill({ color: lighten(rock, 0.15), alpha: 0.9 });
    g.rect(x * T, (y + SKY_FACE) * T, T, 0.35 * T).fill({ color: darken(rock, 0.6), alpha: 0.35 });
  }
}

/** The biome whose look gives the void its colour. */
const SKY_BIOME = "sky_islands";

/** The sky's colour in the void: the airy biome's water hue (an azure), lifted. */
export function skyColor(water: number): number {
  return lighten(water, 0.22);
}

/** A tileable sky with soft clouds, from a fixed seed (the same every run). */
function skyCanvas(col: number): HTMLCanvasElement {
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = css(col);
  g.fillRect(0, 0, S, S);
  const r = rng(11);
  for (let i = 0; i < 14; i++) {
    const x0 = r() * S, y0 = r() * S, rad = 14 + r() * 30, a = 0.18 + r() * 0.22;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const gr = g.createRadialGradient(x0 + ox, y0 + oy, 0, x0 + ox, y0 + oy, rad);
      gr.addColorStop(0, css(0xffffff, a));
      gr.addColorStop(1, css(0xffffff, 0));
      g.fillStyle = gr;
      g.fillRect(x0 + ox - rad, y0 + oy - rad, rad * 2, rad * 2);
    }
  }
  return c;
}

function waterCanvas(col: number): HTMLCanvasElement {
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = css(darken(col, 0.08));
  g.fillRect(0, 0, S, S);
  const r = rng(3);
  for (let i = 0; i < 9; i++) {
    const y0 = r() * S;
    g.strokeStyle = css(lighten(col, 0.35), 0.3);
    g.lineWidth = 2 + r() * 3;
    for (const oy of [-S, 0, S]) {
      g.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const y = y0 + oy + Math.sin((x / S) * Math.PI * 4 + i) * 9 + Math.sin((x / S) * Math.PI * 6 + i * 2) * 4;
        (x ? g.lineTo : g.moveTo).call(g, x, y);
      }
      g.stroke();
    }
  }
  return c;
}

