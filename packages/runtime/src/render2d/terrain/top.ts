/**
 * Top-view terrain: textured floors with soft variation and path materials,
 * walls drawn with a front face and a raised top for a 2.5D feel (one sorted
 * strip per row so entities pass behind and in front correctly), pits with a
 * visible drop, animated water and readable hazards.
 */
import { Container, FillGradient, Graphics, Sprite, TilingSprite, type Texture } from "pixi.js";
import { Tile } from "@gen/spec";
import { css, darken, hex, lighten, mix } from "../../assets/color";
import { rng } from "../../assets/hash";
import { makeCanvas } from "../../assets/procedural";
import { T, tileAt, type SceneCtx, type ViewRect } from "../context";
import { flat, roundLoop, rowRuns, toShapes, traceLoops } from "./contours";
import { surfaceFill } from "./surfaces";
import { naturalWallMask } from "./walls";
import type { TerrainLight } from "./side";
import type { PlaceholderArt } from "../../assets/placeholders";
import { spriteBox, type CoverBox, type CoverItem } from "../cover";

/** Visual height of a full wall and a low obstacle, in tiles. */
export const WALL_H = 0.85;
export const LOW_H = 0.4;

export interface TopTerrainBuild {
  ground: Container;
  /** Children to depth-sort with entities; each has zIndex set to its foot line. */
  sorted: Container[];
  lights: TerrainLight[];
  /** Planted boundary sprites and hedges, for the cover fade (render2d/cover.ts). */
  cover: CoverItem[];
  /** How much of a subject's box the faced wall strips in front of it hide, 0..1 (those are not faded; the ghost answers them). */
  wallCover(box: CoverBox): number;
  update(t: number, view: ViewRect): void;
  breakAt(x: number, y: number): void;
  destroy(): void;
}

const isWall = (v: number) => v === Tile.Solid || v === Tile.Breakable;

export function buildTopTerrain(ctx: SceneCtx): TopTerrainBuild {
  const { area, look, palette } = ctx;
  const ground = new Container();
  const sorted: Container[] = [];
  const lights: TerrainLight[] = [];
  const animated: { update(t: number): void }[] = [];
  const at = (x: number, y: number) => tileAt(area, x, y);
  const shadowCol = hex(palette.shadow);
  const floorCol = mix(look.floor, hex(palette.near), 0.1);

  // Base floor across the whole area, in the most common floor material.
  const counts = new Map<number, number>();
  if (area.floor) for (const f of area.floor) if (f) counts.set(f, (counts.get(f) ?? 0) + 1);
  const baseMat = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  // Outdoors, an interior-looking floor (planks, tiles, carpet) would pave the whole map; use the ground texture instead.
  const floorKey = area.materials[baseMat]?.key || `terrain:${area.biome}:floor`;
  const floorAsset = ctx.lib.choose(floorKey)?.asset;
  const indoorFloor = !!floorAsset && /plank|wood|board|tile|carpet|parquet|brick/.test(`${floorAsset.name} ${floorAsset.tags.join(" ")} ${floorAsset.desc}`.toLowerCase());
  // (Without a ground texture the painted procedural surface is still better than wall-to-wall floorboards.)
  const baseKeys = !look.indoor && indoorFloor ? [`terrain:${area.biome}:ground`] : [floorKey, `terrain:${area.biome}:floor`];
  const baseFill = surfaceFill(ctx, baseKeys, look.floorStyle, floorCol, 3, "floor");
  const floorG = new Graphics();
  floorG.rect(-2 * T, -2 * T, (area.w + 4) * T, (area.h + 4) * T).fill({ texture: baseFill.texture, matrix: baseFill.matrix, textureSpace: "global" });
  ground.addChild(floorG);

  // Soft tonal variation so large floors never look stamped.
  const vary = new Container();
  const r = rng(area.w * 131 + area.h);
  const count = Math.floor((area.w * area.h) / (ctx.quality === "low" ? 18 : 7));
  for (let i = 0; i < count; i++) {
    const s = new Sprite(ctx.tex.glow);
    s.anchor.set(0.5);
    s.position.set(r() * area.w * T, r() * area.h * T);
    const k = 2 + r() * 3;
    s.scale.set((k * T) / 128, (k * T * (0.6 + r() * 0.4)) / 128);
    s.tint = r() < 0.55 ? darken(floorCol, 0.4) : lighten(floorCol, 0.35);
    s.alpha = 0.12 + r() * 0.1;
    vary.addChild(s);
  }
  ground.addChild(vary);

  // Path materials as rounded shapes with a soft rim.
  if (area.floor) {
    const others = [...counts.keys()].filter((m) => m !== baseMat);
    const pathG = new Graphics();
    for (const m of others) {
      const col = mix(look.path, hex(palette.near), 0.1);
      const pf = surfaceFill(ctx, [area.materials[m]?.key, `terrain:${area.biome}:path`], look.pathStyle, col, 3, `path${m}`);
      const shapes = toShapes(traceLoops(area.w, area.h, (x, y) => area.floor![y * area.w + x] === m));
      for (const s of shapes) {
        const outer = flat(roundLoop(s.outer, 0.45, 4), T);
        pathG.poly(outer).stroke({ width: 0.3 * T, color: darken(col, 0.25), alpha: 0.35, alignment: 0, join: "round" });
        pathG.poly(outer).fill({ texture: pf.texture, matrix: pf.matrix, textureSpace: "global" });
        if (s.holes.length) {
          for (const h of s.holes) pathG.poly(flat(roundLoop(h, 0.45, 4), T));
          pathG.cut();
        }
        pathG.poly(outer).stroke({ width: 0.14 * T, color: darken(col, 0.3), alpha: 0.3, alignment: 1, join: "round" });
      }
    }
    ground.addChild(pathG);
  }

  // Pits: a dark drop with the far lip visible as a face.
  const pitG = new Graphics();
  const pitShapes = toShapes(traceLoops(area.w, area.h, (x, y) => at(x, y) === Tile.Pit));
  const pitDark = mix(0x05040a, shadowCol, 0.4);
  for (const s of pitShapes) {
    const outer = flat(roundLoop(s.outer, 0.22, 3), T);
    pitG.poly(outer).fill(pitDark);
    if (s.holes.length) {
      for (const h of s.holes) pitG.poly(flat(roundLoop(h, 0.22, 3), T));
      pitG.cut();
    }
  }
  for (const run of rowRuns(area.w, area.h, (x, y) => at(x, y) === Tile.Pit && at(x, y - 1) !== Tile.Pit)) {
    const x = run.x0 * T + 0.05 * T, w = (run.x1 - run.x0) * T - 0.1 * T, y = run.y * T;
    const grad = new FillGradient({ end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: darken(floorCol, 0.35) }, { offset: 1, color: pitDark }] });
    pitG.roundRect(x, y, w, 0.55 * T, 0.12 * T).fill(grad);
  }
  for (const s of pitShapes) {
    const outer = flat(roundLoop(s.outer, 0.22, 3), T);
    pitG.poly(outer).stroke({ width: 0.08 * T, color: lighten(floorCol, 0.15), alpha: 0.5, alignment: 0, join: "round" });
  }
  ground.addChild(pitG);

  // Water and liquid hazards.
  const liquidHaz = look.hazard === "lava" || look.hazard === "acid";
  const liquids: [number, number, boolean][] = [[Tile.Water, look.water, false]];
  if (liquidHaz) liquids.push([Tile.Hazard, look.hazard === "lava" ? 0xff6a1f : 0x8aff4a, true]);
  for (const [tile, col, glow] of liquids) {
    const tex = ctx.lib.canvasTexture(`topwater:${col}:${glow}`, () => waterCanvas(col, glow));
    const shore = new Graphics();
    for (const s of toShapes(traceLoops(area.w, area.h, (x, y) => at(x, y) === tile))) {
      // One tiling sprite per body, masked to the rounded outline.
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of s.outer) {
        x0 = Math.min(x0, p.x);
        y0 = Math.min(y0, p.y);
        x1 = Math.max(x1, p.x);
        y1 = Math.max(y1, p.y);
      }
      const ts = new TilingSprite({ texture: tex as Texture, width: (x1 - x0) * T, height: (y1 - y0) * T });
      ts.position.set(x0 * T, y0 * T);
      ts.tileScale.set((2.5 * T) / 256);
      const mask = new Graphics();
      mask.poly(flat(roundLoop(s.outer, 0.4, 4), T)).fill(0xffffff);
      if (s.holes.length) {
        for (const h of s.holes) mask.poly(flat(roundLoop(h, 0.4, 4), T));
        mask.cut();
      }
      ts.mask = mask;
      ground.addChild(ts, mask);
      const ph = x0 * 0.37 + y0 * 0.21;
      animated.push({ update: (t) => ts.tilePosition.set(t * (glow ? 4 : 9) + ph, Math.sin(t * 0.6 + ph) * 6) });
      if (glow) for (let x = Math.floor(x0); x < x1; x += 3) for (let y = Math.floor(y0); y < y1; y += 3) if (at(x, y) === tile) lights.push({ x: x + 1.5, y: y + 1.5, r: 3, color: col });
      for (const loop of [s.outer, ...s.holes]) {
        const pts = flat(roundLoop(loop, 0.4, 4), T);
        const hole = loop !== s.outer;
        shore.poly(pts).stroke({ width: 0.4 * T, color: darken(col, 0.5), alpha: 0.35, alignment: hole ? 0 : 1, join: "round" });
        shore.poly(pts).stroke({ width: 0.09 * T, color: glow ? lighten(col, 0.6) : 0xffffff, alpha: glow ? 0.8 : 0.6, alignment: hole ? 0 : 1, join: "round" });
        shore.poly(pts).stroke({ width: 0.16 * T, color: darken(floorCol, 0.5), alpha: 0.55, alignment: hole ? 1 : 0, join: "round" });
      }
    }
    ground.addChild(shore);
  }

  // Spike hazards: studded plates.
  if (!liquidHaz) {
    const sp = new Graphics();
    const metal = look.hazard === "ice" ? 0xcff0ff : look.hazard === "thorns" ? mix(look.foliage, 0x3a2a1a, 0.5) : 0xb9bec8;
    for (let y = 0; y < area.h; y++)
      for (let x = 0; x < area.w; x++) {
        if (at(x, y) !== Tile.Hazard) continue;
        sp.roundRect(x * T + 3, y * T + 3, T - 6, T - 6, 8).fill({ color: darken(floorCol, 0.5), alpha: 0.6 });
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) {
            const cx = (x + 0.2 + i * 0.3) * T, cy = (y + 0.25 + j * 0.3) * T;
            sp.poly([cx - 0.1 * T, cy + 0.06 * T, cx, cy - 0.16 * T, cx + 0.1 * T, cy + 0.06 * T]).fill(metal).stroke({ width: 2, color: darken(metal, 0.6) });
            sp.poly([cx - 0.1 * T, cy + 0.06 * T, cx, cy - 0.16 * T, cx, cy + 0.06 * T]).fill({ color: 0xffffff, alpha: 0.35 });
          }
      }
    ground.addChild(sp);
  }

  // Contact shadows south of walls, drawn on the floor.
  const contact = new Graphics();
  for (const run of rowRuns(area.w, area.h, (x, y) => (isWall(at(x, y)) || at(x, y) === Tile.Low) && !isWall(at(x, y + 1)) && at(x, y + 1) !== Tile.Low)) {
    for (let k = 0; k < 3; k++) contact.rect(run.x0 * T, (run.y + 1) * T, (run.x1 - run.x0) * T, (0.12 + k * 0.1) * T).fill({ color: shadowCol, alpha: 0.12 });
  }
  // Soft shadow cast east of walls, as if lit from the upper left.
  for (let y = 0; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      const v = at(x, y);
      if (!(isWall(v) || v === Tile.Low) || isWall(at(x + 1, y)) || at(x + 1, y) === Tile.Low) continue;
      for (let k = 0; k < 3; k++) contact.rect((x + 1) * T, y * T, (0.1 + k * 0.1) * T, T).fill({ color: shadowCol, alpha: 0.1 });
    }
  ground.addChild(contact);

  // Walls, one strip per row, sorted with entities by their foot line.
  // Walls use the material most solid cells carry, then the biome's wall slot.
  const wallMats = new Map<number, number>();
  for (let i = 0; i < area.tiles.length; i++) if (isWall(area.tiles[i]!) && area.mat[i]) wallMats.set(area.mat[i]!, (wallMats.get(area.mat[i]!) ?? 0) + 1);
  const wallMat = [...wallMats.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  let wallFace = surfaceFill(ctx, [area.materials[wallMat]?.key, `terrain:${area.biome}:wall`], look.wallStyle, mix(look.wall, hex(palette.mid), 0.1), 2.5, "wall");
  // Outdoors, solid masses read as hedges and overgrown cliffs (a dark leafy top) where the biome is green;
  // indoors and in bare biomes they keep the masonry or rock of the wall.
  const leafy = !look.indoor && (look.floorStyle === "grass" || look.capKind === "grass" || look.capKind === "moss" || look.capKind === "leaves");
  if (leafy && !wallFace.real) wallFace = surfaceFill(ctx, [], "grass", mix(darken(look.foliage, 0.45), shadowCol, 0.3), 2.5, "wallface-leafy");
  const wallTopFill = leafy
    ? surfaceFill(ctx, [], "grass", mix(darken(look.foliage, 0.25), shadowCol, 0.25), 2.5, "walltop-leafy")
    : surfaceFill(ctx, look.indoor ? [`terrain:${area.biome}:wall`] : [`terrain:${area.biome}:ground`], look.indoor ? look.wallStyle : look.wallStyle, look.wallTop, 2.5, "walltop");
  const outline = mix(darken(look.wall, 0.65), shadowCol, 0.5);
  const breakables = new Map<number, Graphics>();
  // Natural biomes build their solid masses out of the biome's own art: tree lines, rocks and
  // bushes over a shaded base. Built places (interiors, cities) keep faced walls.
  const natural = usesNaturalWalls(ctx);
  const scenery = natural ? buildNaturalWalls(ctx, ground, sorted) : null;
  // Low obstacles outdoors become hedge or fence runs from the biome's art.
  const hedges = !look.indoor ? buildHedges(ctx, sorted, shadowCol) : null;
  for (let y = 0; y < area.h; y++) {
    const strip = new Graphics();
    let any = false;
    const kinds: number[] = [];
    if (!natural) kinds.push(Tile.Solid);
    if (!hedges) kinds.push(Tile.Low);
    for (const kind of kinds) {
      const H = (kind === Tile.Low ? LOW_H : WALL_H) * T;
      const is = (x: number, yy: number) => (kind === Tile.Solid ? isWall(at(x, yy)) : at(x, yy) === Tile.Low);
      const runs = rowRuns(area.w, area.h, (x, yy) => yy === y && is(x, yy) && at(x, yy) !== Tile.Breakable);
      for (const run of runs) {
        any = true;
        const x0 = run.x0 * T, w = (run.x1 - run.x0) * T;
        const southOpen = (x: number) => !is(x, y + 1);
        // Face, only where the south side is open.
        for (const face of rowRuns(area.w, area.h, (x, yy) => yy === y && x >= run.x0 && x < run.x1 && southOpen(x))) {
          const fx = face.x0 * T, fw = (face.x1 - face.x0) * T, fy = (y + 1) * T - H;
          strip.rect(fx, fy, fw, H).fill({ texture: wallFace.texture, matrix: wallFace.matrix, textureSpace: "global", color: kind === Tile.Low ? 0xc8c8c8 : 0xd8d8d8 });
          strip.rect(fx, fy + H * 0.45, fw, H * 0.55).fill({ color: shadowCol, alpha: 0.18 });
          strip.rect(fx, fy + H * 0.75, fw, H * 0.25).fill({ color: shadowCol, alpha: 0.2 });
          strip.rect(fx, fy, fw, 0.05 * T).fill({ color: 0xffffff, alpha: 0.18 });
          strip.rect(fx, fy, fw, H).stroke({ width: 0.04 * T, color: outline, alignment: 1 });
        }
        // Top surface, lifted by the wall height.
        const ty = y * T - H;
        // Indoors the wall tops read as dark masonry so rooms pop; outdoors they keep their colour.
        const topCol = kind === Tile.Low ? 0xf0f0f0 : look.indoor ? mix(0x7a7a80, shadowCol, 0.35) : 0xffffff;
        // Low walls show a capstone top from the wall texture; full walls use the wall-top fill.
        const tf = kind === Tile.Low ? wallFace : wallTopFill;
        strip.rect(x0, ty, w, T).fill({ texture: tf.texture, matrix: tf.matrix, textureSpace: "global", color: topCol });
        // Outline only on exposed top edges so merged walls read as one mass.
        for (let x = run.x0; x < run.x1; x++) {
          const cx = x * T;
          // Bevel: light from the upper left, so north and west rims catch it and south and east fall away.
          const b = 0.14 * T;
          if (!is(x, y - 1)) strip.rect(cx, ty, T, b).fill({ color: 0xffffff, alpha: 0.2 }).rect(cx, ty - 0.02 * T, T, 0.045 * T).fill(outline);
          if (!is(x - 1, y)) strip.rect(cx, ty, b, T).fill({ color: 0xffffff, alpha: 0.12 }).rect(cx, ty, 0.045 * T, T).fill(outline);
          if (!is(x + 1, y)) strip.rect(cx + T - b, ty, b, T).fill({ color: shadowCol, alpha: 0.22 }).rect(cx + T - 0.045 * T, ty, 0.045 * T, T).fill(outline);
          if (!is(x, y + 1)) strip.rect(cx, ty + T - b, T, b).fill({ color: shadowCol, alpha: 0.12 }).rect(cx, ty + T - 0.03 * T, T, 0.05 * T).fill(lighten(look.wallTop, 0.25));
        }
      }
    }
    // Breakable walls are their own pieces so they can disappear.
    for (let x = 0; x < area.w; x++) {
      if (at(x, y) !== Tile.Breakable) continue;
      const g = new Graphics();
      const H = WALL_H * T;
      g.rect(x * T + 2, (y + 1) * T - H, T - 4, H).fill({ texture: wallFace.texture, matrix: wallFace.matrix, textureSpace: "global", color: 0xc0b8b0 }).stroke({ width: 3, color: outline });
      g.rect(x * T + 2, y * T - H, T - 4, T).fill({ texture: wallTopFill.texture, matrix: wallTopFill.matrix, textureSpace: "global", color: 0xd0c8c0 }).stroke({ width: 3, color: outline });
      const cx = x * T + T * 0.5;
      g.moveTo(cx - 0.2 * T, (y + 1) * T - H * 0.9).lineTo(cx + 0.05 * T, (y + 1) * T - H * 0.5).lineTo(cx - 0.1 * T, (y + 1) * T - 4).stroke({ width: 3, color: outline });
      g.zIndex = (y + 1) * T;
      breakables.set(y * area.w + x, g);
      sorted.push(g);
    }
    if (any) {
      strip.zIndex = (y + 1) * T;
      sorted.push(strip);
    } else strip.destroy();
  }

  const cover: CoverItem[] = [...(scenery ?? []), ...(hedges ?? [])].map((s) => ({ sprite: s, box: spriteBox(s, T), base: s.alpha }));
  // Which tiles are drawn as faced strips here (the rest are planted and faded instead).
  const isStrip = (x: number, y: number, v: number) => (v === Tile.Breakable ? breakables.has(y * area.w + x) : (v === Tile.Solid && !natural) || (v === Tile.Low && !hedges));

  return {
    ground,
    sorted,
    lights,
    cover,
    wallCover(b) {
      // A strip of row r sorts at r + 1 and is drawn from r - H (its top) to r + 1; only rows south of the foot line are in front.
      const h = b.y1 - b.y0, w = b.x1 - b.x0;
      if (h <= 0 || w <= 0) return 0;
      let best = 0;
      for (let r = Math.floor(b.foot); r <= Math.floor(b.foot) + 1; r++) {
        if (r + 1 <= b.foot) continue;
        let cols = 0, H = 0;
        for (let x = Math.floor(b.x0); x < b.x1; x++) {
          const v = at(x, r);
          if (!isStrip(x, r, v)) continue;
          cols += Math.min(x + 1, b.x1) - Math.max(x, b.x0);
          H = Math.max(H, v === Tile.Low ? LOW_H : WALL_H);
        }
        const vh = Math.min(r + 1, b.y1) - Math.max(r - H, b.y0);
        if (cols > 0 && vh > 0) best = Math.max(best, (cols / w) * (vh / h));
      }
      return best;
    },
    update(t, view) {
      for (const a of animated) a.update(t);
      if (hedges) for (const s of hedges) s.visible = s.x > (view.x0 - 3) * T && s.x < (view.x1 + 3) * T && s.y > (view.y0 - 2) * T && s.y < (view.y1 + 3) * T;
      // Cull the soft variation sprites; there can be a thousand on a big map.
      const x0 = (view.x0 - 3) * T, x1 = (view.x1 + 3) * T, y0 = (view.y0 - 3) * T, y1 = (view.y1 + 3) * T;
      for (const s of vary.children) s.visible = s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1;
      // Scenery sprites extend upward (canopies), so allow a taller margin above.
      if (scenery) for (const s of scenery) s.visible = s.x > x0 - 2 * T && s.x < x1 + 2 * T && s.y > y0 && s.y < y1 + 5 * T;
    },
    breakAt(wx, wy) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const k = (Math.floor(wy) + dy) * area.w + Math.floor(wx) + dx;
        const g = breakables.get(k);
        if (g) {
          g.visible = false;
          breakables.delete(k);
        }
      }
    },
    destroy() {
      ground.destroy({ children: true });
      for (const s of sorted) s.destroy({ children: true });
    },
  };
}

/**
 * Solid masses in natural biomes: a shaded base in the ground layer, then the
 * biome's tall props, rocks and bushes planted over it, densest along the edge
 * the player sees, sorted with entities so canopies overlap whoever walks
 * behind them. Returns the planted sprites for culling.
 */
/** Built places (interiors, cities) keep faced walls; everything else uses planted boundaries. */
export function usesNaturalWalls(ctx: SceneCtx): boolean {
  return ctx.view === "top" && !ctx.look.indoor && ctx.area.biome !== "city";
}

/** Assets of a slot usable as boundary planting: real trees for tall, foliage for bush, natural stone for rock. */
function boundaryPool(ctx: SceneCtx, cat: string): string[] {
  const pool = ctx.lib.pool(`prop:${ctx.area.biome}:${cat}`);
  const ok = pool.filter((a) => {
    const name = `${a.id} ${a.name}`.toLowerCase();
    if (cat === "tall") return a.roles.includes("tree");
    if (cat === "bush") return a.roles.includes("foliage") || a.roles.includes("bush");
    return a.roles.includes("rock") && /rock|boulder|stone|stump|log|crystal|cactus|coral|ice/.test(name) && !/mill|cart|pile|barrel|crate|wood|well/.test(name);
  });
  // Hedges first: they read as a boundary.
  ok.sort((a, b) => Number(/hedge|shrub|bush/.test(b.id)) - Number(/hedge|shrub|bush/.test(a.id)));
  return ok.map((a) => a.id);
}

/**
 * Low tiles outdoors: a run of hedge (or bush) sprites along the cells,
 * clearly lower than a full wall, over a thin shaded base so the line reads
 * as a barrier. Returns null when the biome has no foliage art (the caller
 * then draws low walls from the wall texture).
 */
function buildHedges(ctx: SceneCtx, sorted: Container[], shadowCol: number): Sprite[] | null {
  const { area } = ctx;
  const ids = boundaryPool(ctx, "bush");
  if (!ids.length) return null;
  const key = `prop:${area.biome}:bush`;
  const hedgeId = ids[0]!;
  const out: Sprite[] = [];
  const base = new Graphics();
  const r = rng(area.w * 13 + area.h * 7);
  for (let y = 0; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      if (tileAt(area, x, y) !== Tile.Low) continue;
      base.roundRect(x * T - 2, y * T + 0.2 * T, T + 4, 0.75 * T, 0.2 * T).fill({ color: shadowCol, alpha: 0.28 });
      for (const ox of [0.28, 0.78]) {
        const v = ctx.lib.visual(key, `hedge:${key}`, () => emptyArt(), x + ox, y, hedgeId);
        if (v.placeholder) return null;
        const f = v.frames.idle?.[0];
        if (!f) continue;
        const s = new Sprite(f.tex);
        s.anchor.set(f.ax, f.ay);
        // About one tile tall: under a full wall (and the player's head), so it reads as a low barrier.
        const k = (0.95 * T) / f.tex.height;
        s.scale.set(r() < 0.5 ? -k : k, k);
        s.position.set((x + ox) * T, (y + 0.92) * T);
        s.zIndex = (y + 0.92) * T;
        s.tint = mix(v.tint, shadowCol, 0.05 + r() * 0.08);
        out.push(s);
        sorted.push(s);
      }
    }
  base.zIndex = -1e9;
  sorted.push(base);
  return out;
}

function emptyArt(): PlaceholderArt {
  return propArtFallback();
}

function buildNaturalWalls(ctx: SceneCtx, ground: Container, sorted: Container[]): Sprite[] {
  const { area, look, palette } = ctx;
  const w = area.w, h = area.h;
  // A set piece's own solid ground is just ground: the structure is the boundary there. Every other
  // solid cell is wall mass, unplanted near a set piece so a house is not buried in trees (walls.ts, #28).
  const mask = naturalWallMask(area);
  // Beyond the map edge counts as wall, as tileAt says.
  const solid = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? tileAt(area, x, y) === Tile.Solid : mask.mass[y * w + x] === 1);
  // Distance (in cells) from open ground, capped.
  const dist = new Int16Array(w * h).fill(99);
  const queue: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) {
        dist[y * w + x] = 1;
        queue.push(y * w + x);
      }
    }
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi]!;
    const d = dist[c]!;
    if (d >= 6) continue;
    const x = c % w, y = (c - x) / w;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || !solid(nx, ny)) continue;
      const n = ny * w + nx;
      if (dist[n]! > d + 1) {
        dist[n] = d + 1;
        queue.push(n);
      }
    }
  }
  // Base: the wall texture, darker toward the interior, with a soft rim where it meets open ground.
  const shadowCol = hex(palette.shadow);
  const leafy = look.floorStyle === "grass" || look.capKind === "grass" || look.capKind === "moss" || look.capKind === "leaves";
  const base = leafy
    ? surfaceFill(ctx, [], "grass", mix(look.foliage, 0x1e3418, 0.4), 3, "natural-base-leafy")
    : surfaceFill(ctx, [`terrain:${area.biome}:ground`], look.groundStyle, mix(look.ground, look.foliage, 0.4), 3, "natural-base");
  const g = new Graphics();
  for (const s of toShapes(traceLoops(w, h, solid))) {
    const outer = flat(roundLoop(s.outer, 0.45, 4), T);
    g.poly(outer).fill({ texture: base.texture, matrix: base.matrix, textureSpace: "global", color: mix(0xb0b0b0, shadowCol, 0.25) });
    if (s.holes.length) {
      for (const hl of s.holes) g.poly(flat(roundLoop(hl, 0.45, 4), T));
      g.cut();
    }
    const rim = leafy ? mix(shadowCol, 0x10200c, 0.6) : shadowCol;
    for (const [sw, a] of [[3.5, 0.12], [2, 0.14], [0.9, 0.15]] as const) g.poly(outer).stroke({ width: sw * T, color: rim, alpha: a, alignment: 1, join: "round" });
  }
  ground.addChild(g);

  // Planting: a jittered grid, denser near the edge.
  const planted: Sprite[] = [];
  const r = rng(w * 977 + h * 31 + area.id.length);
  const pools: Record<string, string[]> = { tall: boundaryPool(ctx, "tall"), bush: boundaryPool(ctx, "bush"), rock: boundaryPool(ctx, "rock") };
  const plant = (cat: string, x: number, y: number, scale: number, d: number) => {
    if (!pools[cat]!.length) cat = pools.tall!.length ? "tall" : pools.bush!.length ? "bush" : "rock";
    const ids = pools[cat]!;
    if (!ids.length) return;
    const key = `prop:${area.biome}:${cat}`;
    const id = ids[Math.floor(r() * ids.length)]!;
    const v = ctx.lib.visual(key, `scenery:${key}`, () => propArtFallback(), x, y, id);
    if (v.placeholder) return;
    const f = v.frames.idle?.[0];
    if (!f) return;
    const s = new Sprite(f.tex);
    s.anchor.set(f.ax, f.ay);
    const k = (v.tiles * v.scale * scale * T) / f.tex.height;
    s.scale.set(r() < 0.5 ? -k : k, k);
    s.position.set(x * T, y * T);
    s.zIndex = y * T;
    // Deeper rows recede: slightly darker so the edge reads in front.
    s.tint = mix(v.tint, shadowCol, Math.min(0.35, (d - 1) * 0.08));
    planted.push(s);
    sorted.push(s);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = dist[y * w + x]!;
      if (d === 99 || mask.bare[y * w + x]) continue;
      // Edge band: a plant in most cells; further in, sparser and only trees.
      const step = d <= 1 ? 1 : 2;
      if (x % step || y % step) continue;
      if (d > 1 && r() < 0.12) continue;
      const jx = x + 0.5 + (r() - 0.5) * 0.7, jy = y + 0.85 + (r() - 0.5) * 0.4;
      const roll = r();
      // Open ground just south of the edge is what the camera faces: keep it varied.
      const southEdge = d === 1 && !solid(x, y + 1);
      // A tree rooted just below open ground would spread its canopy over the play space: keep those low.
      const openAbove = !solid(x, y - 1) || !solid(x, y - 2) || !solid(x, y - 3);
      let cat = d >= 2 ? "tall" : southEdge ? (roll < 0.45 ? "tall" : roll < 0.75 ? "bush" : "rock") : roll < 0.65 ? "tall" : roll < 0.85 ? "bush" : "rock";
      if (openAbove && cat === "tall") cat = roll < 0.6 ? "bush" : "rock";
      plant(cat, jx, jy, cat === "tall" ? 0.85 + r() * 0.3 : 0.9 + r() * 0.3, d);
    }
  return planted;
}

function propArtFallback(): PlaceholderArt {
  const [c] = makeCanvas(2, 2);
  return { canvas: c, frames: { idle: [{ x: 0, y: 0, w: 2, h: 2, px: 1, py: 2 }] }, tiles: 1, facing: "none" };
}

/** Seamless water texture with soft caustic bands. */
function waterCanvas(col: number, glow: boolean): HTMLCanvasElement {
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = css(glow ? col : darken(col, 0.1));
  g.fillRect(0, 0, S, S);
  const r = rng(glow ? 5 : 3);
  for (let i = 0; i < 10; i++) {
    const y0 = r() * S;
    g.strokeStyle = css(glow ? lighten(col, 0.55) : lighten(col, 0.4), glow ? 0.55 : 0.35);
    g.lineWidth = 2 + r() * 3;
    for (const oy of [-S, 0, S]) {
      g.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const y = y0 + oy + Math.sin((x / S) * Math.PI * 2 * 2 + i) * 10 + Math.sin((x / S) * Math.PI * 2 * 3 + i * 2) * 5;
        (x ? g.lineTo : g.moveTo).call(g, x, y);
      }
      g.stroke();
    }
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = css(glow ? 0xfff0a0 : 0xffffff, 0.35);
    g.fillRect(r() * S, r() * S, 3, 2);
  }
  if (glow) {
    for (let i = 0; i < 14; i++) {
      g.fillStyle = css(darken(col, 0.45), 0.5);
      g.beginPath();
      g.ellipse(r() * S, r() * S, 12 + r() * 20, 6 + r() * 10, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}

