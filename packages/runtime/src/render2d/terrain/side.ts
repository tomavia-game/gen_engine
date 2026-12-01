/**
 * Side-view terrain: merged, rounded solid shapes filled with the tiling
 * terrain texture, an inner edge shade and outline, cap strips along exposed
 * top edges, plus distinct looks for one-way platforms, ladders, hazards,
 * water and breakable blocks.
 */
import { Container, FillGradient, Graphics, TilingSprite, type Texture } from "pixi.js";
import { Tile } from "@gen/spec";
import { css, darken, hex, lighten, mix } from "../../assets/color";
import { hash01 } from "../../assets/hash";
import { makeCanvas } from "../../assets/procedural";
import { T, tileAt, type SceneCtx, type ViewRect } from "../context";
import { colRuns, flat, mergeRects, rowRuns, roundLoop, toShapes, traceLoops, type Pt } from "./contours";
import { surfaceFill } from "./surfaces";

export interface TerrainLight {
  x: number;
  y: number;
  r: number;
  color: number;
}

export interface TerrainBuild {
  back: Container;
  main: Container;
  front: Container;
  lights: TerrainLight[];
  update(t: number, view: ViewRect): void;
  breakAt(x: number, y: number): void;
  destroy(): void;
}

const isSolid = (v: number) => v === Tile.Solid;

export function buildSideTerrain(ctx: SceneCtx): TerrainBuild {
  const { area, look, palette } = ctx;
  const back = new Container();
  const main = new Container();
  const front = new Container();
  const lights: TerrainLight[] = [];
  const animated: { update(t: number): void }[] = [];
  const shadowCol = hex(palette.shadow);
  const nearCol = hex(palette.near);
  const groundCol = mix(look.ground, nearCol, 0.12);
  const outline = mix(darken(groundCol, 0.62), shadowCol, 0.45);
  const at = (x: number, y: number) => tileAt(area, x, y);

  // Interiors get a dim back wall so caves and halls read as enclosed.
  if (look.indoor) {
    const wall = surfaceFill(ctx, [`terrain:${area.biome}:wall`], look.wallStyle, look.wall, 4, "back");
    const g = new Graphics();
    g.rect(0, 0, area.w * T, area.h * T).fill({ texture: wall.texture, matrix: wall.matrix, textureSpace: "global", color: mix(0xd2d2da, shadowCol, 0.25) });
    g.rect(0, 0, area.w * T, area.h * T).fill({ color: mix(mix(hex(palette.mid), hex(palette.haze), 0.3), 0x8a94a8, 0.45), alpha: 0.3 });
    back.addChild(g);
  }

  // Solid ground, grouped by material so different strata keep their texture.
  const matIds = new Set<number>();
  for (let i = 0; i < area.tiles.length; i++) if (isSolid(area.tiles[i]!)) matIds.add(area.mat[i] ?? 0);
  const fillG = new Graphics();
  const shadeG = new Graphics();
  if (!look.indoor) back.addChild(caveBackWall(ctx, shadowCol));
  for (const m of matIds) {
    const material = area.materials[m];
    const fill = surfaceFill(ctx, [material?.key, `terrain:${area.biome}:ground`], look.groundStyle, groundCol, 3, `g${m}`);
    const inside = (x: number, y: number) => isSolid(at(x, y)) && (matIds.size === 1 || (area.mat[y * area.w + x] ?? 0) === m);
    const shapes = toShapes(traceLoops(area.w, area.h, inside));
    for (const s of shapes) {
      const outer = roundLoop(s.outer, 0.32, 4);
      fillG.poly(flat(outer, T)).fill({ texture: fill.texture, matrix: fill.matrix, textureSpace: "global" });
      if (s.holes.length) {
        for (const h of s.holes) fillG.poly(flat(roundLoop(h, 0.32, 4), T));
        fillG.cut();
      }
      // Inner edge shade: stacked inside strokes darken toward the boundary.
      for (const loop of [outer, ...s.holes.map((h) => roundLoop(h, 0.32, 4))]) {
        const isHole = loop !== outer;
        const pts = flat(loop, T);
        for (const [w, a] of [[0.9, 0.1], [0.5, 0.12], [0.22, 0.16]] as const) {
          shadeG.poly(pts).stroke({ width: w * T, color: shadowCol, alpha: a, alignment: isHole ? 0 : 1, join: "round" });
        }
        shadeG.poly(pts).stroke({ width: 0.07 * T, color: outline, alpha: 0.9, alignment: 0.5, join: "round" });
      }
    }
  }
  main.addChild(fillG, depthShade(area, shadowCol), shadeG);

  // Cap strips along every exposed top edge.
  const capLayer = new Container();
  const topRuns = rowRuns(area.w, area.h, (x, y) => isSolid(at(x, y)) && !isSolid(at(x, y - 1)) && at(x, y - 1) !== Tile.Breakable);
  for (const run of topRuns) {
    const material = area.materials[area.mat[run.y * area.w + run.x0] ?? 0];
    drawCap(ctx, capLayer, run.x0, run.x1, run.y, material?.cap, isSolid(at(run.x0 - 1, run.y)), isSolid(at(run.x1, run.y)));
  }
  main.addChild(capLayer);

  // One-way platforms: planks with a lit top and brackets underneath.
  const plat = new Graphics();
  const plank = surfaceFill(ctx, [`terrain:${area.biome}:platform`], look.indoor && /metal/.test(look.groundStyle) ? "metal" : "wood", look.wood, 2, "plank");
  for (const run of rowRuns(area.w, area.h, (x, y) => at(x, y) === Tile.OneWay)) {
    const x = run.x0 * T + 2, y = run.y * T, w = (run.x1 - run.x0) * T - 4, h = 0.3 * T;
    plat.roundRect(x + 4, y + h - 2, w - 8, 0.12 * T, 4).fill({ color: 0x000000, alpha: 0.25 });
    for (let bx = run.x0; bx < run.x1; bx += 2) {
      const cx = (bx + 0.5) * T;
      plat.poly([cx - 0.1 * T, y + h, cx + 0.1 * T, y + h, cx, y + h + 0.32 * T]).fill(darken(look.wood, 0.35)).stroke({ width: 3, color: outline });
    }
    plat.roundRect(x, y, w, h, 0.1 * T).fill({ texture: plank.texture, matrix: plank.matrix, textureSpace: "global" }).stroke({ width: 0.06 * T, color: outline, join: "round" });
    plat.roundRect(x + 4, y + 3, w - 8, 0.06 * T, 3).fill({ color: 0xffffff, alpha: 0.22 });
  }
  main.addChild(plat);

  // Ladders: two rails and rungs.
  const lad = new Graphics();
  const railCol = lighten(look.wood, 0.08);
  for (const run of colRuns(area.w, area.h, (x, y) => at(x, y) === Tile.Ladder)) {
    const x0 = run.x * T, y0 = run.y0 * T - 0.25 * T, y1 = run.y1 * T;
    for (let y = y0 + 0.2 * T; y < y1; y += 0.34 * T) lad.roundRect(x0 + 0.18 * T, y, 0.64 * T, 0.09 * T, 3).fill(darken(railCol, 0.1)).stroke({ width: 3, color: outline });
    for (const rx of [0.14, 0.78]) lad.roundRect(x0 + rx * T, y0, 0.09 * T, y1 - y0, 4).fill(railCol).stroke({ width: 3, color: outline });
  }
  main.addChild(lad);

  // Hazards.
  const haz = new Graphics();
  const liquid = look.hazard === "lava" || look.hazard === "acid";
  if (liquid) {
    const col = look.hazard === "lava" ? 0xff6a1f : 0x8aff4a;
    for (const r of mergeRects(area.w, area.h, (x, y) => at(x, y) === Tile.Hazard)) {
      buildLiquid(ctx, haz, front, animated, r, col, true);
      for (let x = r.x; x < r.x + r.w; x += 3) lights.push({ x: x + 1, y: r.y + 0.3, r: 3.2, color: col });
    }
  } else {
    const spike = look.hazard === "ice" ? 0xcff0ff : look.hazard === "thorns" ? mix(look.foliage, 0x3a2a1a, 0.55) : 0xc6c9d2;
    for (let y = 0; y < area.h; y++)
      for (let x = 0; x < area.w; x++) {
        if (at(x, y) !== Tile.Hazard) continue;
        const dir = isSolid(at(x, y + 1)) ? 0 : isSolid(at(x, y - 1)) ? 2 : isSolid(at(x - 1, y)) ? 1 : isSolid(at(x + 1, y)) ? 3 : 0;
        drawSpikes(haz, x, y, dir, spike, outline, look.hazard === "thorns");
      }
  }
  main.addChild(haz);

  // Water: translucent body in front of entities, with an animated surface.
  for (const r of mergeRects(area.w, area.h, (x, y) => at(x, y) === Tile.Water)) {
    buildLiquid(ctx, new Graphics(), front, animated, r, look.water, false);
  }

  // Breakable blocks: individual cracked blocks that disappear when broken.
  const breakables = new Map<number, Graphics>();
  const bfill = surfaceFill(ctx, [`terrain:${area.biome}:ground`], look.groundStyle === "soil" ? "rock" : look.groundStyle, lighten(groundCol, 0.12), 2, "brk");
  for (let y = 0; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      if (at(x, y) !== Tile.Breakable) continue;
      const g = new Graphics();
      const p = 0.05 * T;
      g.roundRect(x * T + p, y * T + p, T - 2 * p, T - 2 * p, 0.14 * T).fill({ texture: bfill.texture, matrix: bfill.matrix, textureSpace: "global" }).stroke({ width: 0.06 * T, color: outline });
      g.roundRect(x * T + p * 2, y * T + p * 2, T - 4 * p, 0.08 * T, 3).fill({ color: 0xffffff, alpha: 0.18 });
      const cx = x * T + T * (0.3 + hash01(x, y) * 0.4);
      g.moveTo(cx, y * T + p * 2).lineTo(cx + 0.12 * T, y * T + 0.4 * T).lineTo(cx - 0.05 * T, y * T + 0.62 * T).lineTo(cx + 0.1 * T, y * T + T - p * 2)
        .stroke({ width: 0.04 * T, color: darken(groundCol, 0.6), alpha: 0.8 });
      main.addChild(g);
      breakables.set(y * area.w + x, g);
    }

  return {
    back,
    main,
    front,
    lights,
    update(t) {
      for (const a of animated) a.update(t);
    },
    breakAt(wx, wy) {
      // Remove the connected group of breakable cells around the hit point.
      const stack = [[Math.floor(wx), Math.floor(wy)]];
      const seen = new Set<number>();
      for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) stack.push([Math.floor(wx) + dx!, Math.floor(wy) + dy!]);
      while (stack.length) {
        const [x, y] = stack.pop()!;
        const k = y! * area.w + x!;
        if (seen.has(k)) continue;
        seen.add(k);
        const g = breakables.get(k);
        if (!g) continue;
        g.visible = false;
        breakables.delete(k);
        stack.push([x! + 1, y!], [x! - 1, y!], [x!, y! + 1], [x!, y! - 1]);
      }
    },
    destroy() {
      back.destroy({ children: true });
      main.destroy({ children: true });
      front.destroy({ children: true });
    },
  };
}

/**
 * Air pockets cut off from the sky (they never reach the top row) are caves:
 * they get a dim back wall instead of showing the sky through the rock.
 * Rectangles are padded under the terrain so rounded edges leave no gaps.
 */
function caveBackWall(ctx: SceneCtx, shadowCol: number): Graphics {
  const { area, look } = ctx;
  const g = new Graphics();
  const w = area.w, h = area.h;
  const air = (i: number) => {
    const t = area.tiles[i]!;
    return t !== Tile.Solid && t !== Tile.Breakable;
  };
  const comp = new Int32Array(w * h).fill(-1);
  const enclosed: boolean[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (comp[i] !== -1 || !air(i)) continue;
    const id = enclosed.length;
    let open = false;
    let size = 0;
    comp[i] = id;
    stack.push(i);
    while (stack.length) {
      const c = stack.pop()!;
      const x = c % w, y = (c - x) / w;
      if (y === 0) open = true;
      size++;
      for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) {
        if (n >= 0 && comp[n] === -1 && air(n)) {
          comp[n] = id;
          stack.push(n);
        }
      }
    }
    // Very large enclosed spaces (a climb walled in on every side) still read better with the sky behind them.
    enclosed.push(!open && size < w * h * 0.2);
  }
  if (!enclosed.some(Boolean)) return g;
  const wall = surfaceFill(ctx, [`terrain:${area.biome}:wall`], look.groundStyle === "soil" ? "rock" : look.groundStyle, mix(look.ground, look.rock, 0.5), 4, "cave");
  const pad = 0.45;
  for (const r of mergeRects(w, h, (x, y) => { const c = comp[y * w + x]!; return c >= 0 && enclosed[c]!; })) {
    g.rect((r.x - pad) * T, (r.y - pad) * T, (r.w + 2 * pad) * T, (r.h + 2 * pad) * T).fill({ texture: wall.texture, matrix: wall.matrix, textureSpace: "global", color: 0xb8b8c0 });
    // Atmospheric lift: back walls take on the palette's mid tone so dark rock still reads under dim light.
    g.rect((r.x - pad) * T, (r.y - pad) * T, (r.w + 2 * pad) * T, (r.h + 2 * pad) * T).fill({ color: mix(mix(hex(ctx.palette.mid), hex(ctx.palette.haze), 0.3), 0x8a94a8, 0.45), alpha: 0.3 });
  }
  return g;
}

/**
 * Ground darkens with depth below its surface, so thick terrain reads as mass
 * and the lit top edge stands out. Columns with the same surface and depth are
 * merged into one gradient rectangle.
 */
function depthShade(area: SceneCtx["area"], shadowCol: number): Graphics {
  const g = new Graphics();
  const grad = new FillGradient({
    end: { x: 0, y: 1 },
    colorStops: [{ offset: 0, color: `rgba(0,0,0,0)` }, { offset: 1, color: shadowCol }],
  });
  const MAXD = 6;
  const runs: { x0: number; x1: number; y: number; d: number }[] = [];
  for (let x = 0; x < area.w; x++) {
    for (let y = 0; y < area.h; y++) {
      if (!isSolid(tileAt(area, x, y)) || isSolid(tileAt(area, x, y - 1))) continue;
      let d = 0;
      while (y + d < area.h && isSolid(tileAt(area, x, y + d))) d++;
      const last = runs.find((r) => r.x1 === x && r.y === y && r.d === d);
      if (last) last.x1 = x + 1;
      else runs.push({ x0: x, x1: x + 1, y, d });
    }
  }
  for (const r of runs) {
    const gd = Math.min(r.d, MAXD);
    if (gd < 1.5) continue;
    g.rect(r.x0 * T, (r.y + 0.6) * T, (r.x1 - r.x0) * T, (gd - 0.6) * T).fill({ fill: grad, alpha: 0.4 * (gd / MAXD) });
    if (r.d > MAXD) g.rect(r.x0 * T, (r.y + MAXD) * T, (r.x1 - r.x0) * T, (r.d - MAXD) * T).fill({ color: shadowCol, alpha: 0.4 });
  }
  return g;
}

function drawSpikes(g: Graphics, x: number, y: number, dir: number, col: number, outline: number, thorns: boolean): void {
  const n = 3;
  const pts: Pt[][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n;
    const w = 0.5 / n + 0.04;
    const h = thorns ? 0.55 + hash01(x * 3 + i, y) * 0.2 : 0.7;
    pts.push([{ x: a - w, y: 1 }, { x: a, y: 1 - h }, { x: a + w, y: 1 }]);
  }
  const rot = (p: Pt): Pt => {
    // Rotate in the unit cell: 0 up, 1 right (from a left wall), 2 down, 3 left.
    const cx = p.x - 0.5, cy = p.y - 0.5;
    const [rx, ry] = dir === 0 ? [cx, cy] : dir === 1 ? [-cy, cx] : dir === 2 ? [-cx, -cy] : [cy, -cx];
    return { x: (x + rx + 0.5) * T, y: (y + ry + 0.5) * T };
  };
  for (const tri of pts) {
    const p = tri.map(rot);
    g.poly([p[0]!.x, p[0]!.y, p[1]!.x, p[1]!.y, p[2]!.x, p[2]!.y]).fill(col).stroke({ width: 0.045 * T, color: outline, join: "round" });
    // Lit left face.
    g.poly([p[0]!.x, p[0]!.y, p[1]!.x, p[1]!.y, (p[0]!.x + p[2]!.x) / 2, (p[0]!.y + p[2]!.y) / 2]).fill({ color: 0xffffff, alpha: 0.3 });
  }
}

/** Water, lava or acid: a body plus a scrolling surface strip. */
function buildLiquid(ctx: SceneCtx, body: Graphics, layer: Container, animated: { update(t: number): void }[], r: { x: number; y: number; w: number; h: number }, col: number, glowing: boolean): void {
  const x = r.x * T, y = r.y * T, w = r.w * T, h = r.h * T;
  const top = !(r.y > 0 && tileAt(ctx.area, r.x, r.y - 1) === tileAt(ctx.area, r.x, r.y));
  body.rect(x, y + (top ? 0.12 * T : 0), w, h - (top ? 0.12 * T : 0)).fill({ color: glowing ? col : darken(col, 0.15), alpha: glowing ? 0.95 : 0.5 });
  body.rect(x, y + h - Math.min(h, 1.5 * T), w, Math.min(h, 1.5 * T)).fill({ color: darken(col, 0.5), alpha: glowing ? 0.5 : 0.25 });
  layer.addChild(body);
  if (!top) return;
  const tex = ctx.lib.canvasTexture(`wave:${col}:${glowing}`, () => waveCanvas(col, glowing));
  const strip = new TilingSprite({ texture: tex as Texture, width: w, height: 0.34 * T });
  strip.position.set(x, y - 0.05 * T);
  strip.tileScale.set((0.34 * T) / 32);
  layer.addChild(strip);
  const speed = glowing ? 6 : 14;
  animated.push({ update: (t) => (strip.tilePosition.x = t * speed) });
}

function waveCanvas(col: number, glowing: boolean): HTMLCanvasElement {
  const [c, g] = makeCanvas(128, 32);
  g.fillStyle = css(glowing ? lighten(col, 0.25) : col, glowing ? 1 : 0.55);
  g.beginPath();
  g.moveTo(0, 32);
  for (let x = 0; x <= 128; x += 4) g.lineTo(x, 10 + Math.sin((x / 128) * Math.PI * 4) * 3);
  g.lineTo(128, 32);
  g.fill();
  g.strokeStyle = glowing ? css(lighten(col, 0.7)) : "rgba(255,255,255,0.85)";
  g.lineWidth = 3;
  g.beginPath();
  for (let x = 0; x <= 128; x += 4) (x ? g.lineTo : g.moveTo).call(g, x, 10 + Math.sin((x / 128) * Math.PI * 4) * 3);
  g.stroke();
  return c;
}

/* ---------------------------------------------------------------- caps */

function drawCap(ctx: SceneCtx, layer: Container, x0: number, x1: number, y: number, capKey: string | undefined, leftWall: boolean, rightWall: boolean): void {
  const { look, area, palette } = ctx;
  const real = ctx.lib.texture(capKey ?? `cap:${area.biome}`) ?? ctx.lib.texture(`cap:${area.biome}`);
  const ox0 = leftWall ? 0 : -0.08, ox1 = rightWall ? 0 : 0.08;
  const X0 = (x0 + ox0) * T, X1 = (x1 + ox1) * T, Y = y * T;
  if (real) {
    const h = 0.6 * T;
    const s = new TilingSprite({ texture: real.tex, width: X1 - X0, height: h });
    s.tileScale.set(h / real.tex.height);
    s.tilePosition.x = -X0;
    s.position.set(X0, Y - 0.2 * T);
    layer.addChild(s);
    return;
  }
  if (look.capKind === "none") return;
  const g = new Graphics();
  const capCol = mix(look.cap, hex(palette.near), 0.1);
  const outline = mix(darken(capCol, 0.6), hex(palette.shadow), 0.4);
  const step = 0.125;
  const bottom: number[] = [];
  const kind = look.capKind;
  const depth = kind === "snow" || kind === "frosting" ? 0.3 : kind === "grass" || kind === "moss" || kind === "leaves" ? 0.2 : kind === "sand" ? 0.14 : 0.1;
  for (let x = x1 + ox1; x >= x0 + ox0 - 1e-6; x -= step) {
    const n = hash01(Math.round(x * 8), y, 3);
    let d: number;
    if (kind === "snow" || kind === "frosting") d = depth * (0.65 + 0.35 * Math.sin(x * 2.3 + y) + (n > 0.85 ? 0.5 : 0));
    else if (kind === "grass" || kind === "moss" || kind === "leaves") d = depth * (0.55 + n * 0.9);
    else d = depth * (0.8 + n * 0.3);
    // Taper the ends so the strip wraps around rounded ledge corners.
    const e = Math.min(x - (x0 + ox0), x1 + ox1 - x);
    if (e < 0.3 && !(leftWall && x - x0 < 0.3) && !(rightWall && x1 - x < 0.3)) d *= 0.4 + (e / 0.3) * 0.6;
    bottom.push(x * T, Y + d * T);
  }
  const topY = Y - 0.06 * T;
  const pts = [X0, topY + 0.04 * T, X0 + 0.06 * T, topY, X1 - 0.06 * T, topY, X1, topY + 0.04 * T, ...bottom];
  g.poly(pts).fill(capCol).stroke({ width: 0.05 * T, color: outline, join: "round" });
  // Lit upper band.
  g.rect(X0 + 0.06 * T, topY + 0.02 * T, X1 - X0 - 0.12 * T, 0.06 * T).fill({ color: lighten(capCol, kind === "snow" ? 0.6 : 0.35), alpha: 0.8 });
  if (kind === "grass" || kind === "moss" || kind === "leaves") {
    // Blades and tufts poking above the surface.
    for (let x = x0 + 0.05; x < x1 - 0.05; x += 0.16) {
      const n = hash01(Math.round(x * 16), y, 11);
      if (n < 0.35) continue;
      const bx = x * T, h = (0.08 + n * 0.16) * T, lean = (hash01(Math.round(x * 16), y, 12) - 0.5) * 0.12 * T;
      const c = n > 0.7 ? lighten(capCol, 0.25) : darken(capCol, 0.12);
      g.poly([bx - 0.035 * T, topY + 0.04 * T, bx + lean, topY - h, bx + 0.035 * T, topY + 0.04 * T]).fill(c);
    }
    if (kind === "leaves") {
      for (let x = x0 + 0.2; x < x1; x += 0.55) {
        const n = hash01(Math.round(x * 8), y, 13);
        g.ellipse(x * T, topY + 0.02 * T, 0.1 * T, 0.05 * T).fill(n > 0.5 ? 0xe0902a : 0xb84a24);
      }
    }
    // Occasional flower for meadows and forests.
    if (kind === "grass") {
      for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.9) {
        const n = hash01(Math.round(x * 4), y, 17);
        if (n < 0.72) continue;
        const fc = [0xffffff, 0xffe066, 0xff8fb8][Math.floor(n * 30) % 3]!;
        g.circle(x * T, topY - 0.1 * T, 0.045 * T).fill(fc).stroke({ width: 2, color: outline });
      }
    }
  }
  layer.addChild(g);
}

