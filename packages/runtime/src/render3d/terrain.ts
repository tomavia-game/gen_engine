/**
 * Top-view terrain in three dimensions:
 * - ground: one grid mesh over the area with holes where pits and liquids
 *   are, the floor texture blended into path materials through a soft mask,
 *   and vertex colours for tonal variation and contact shadow;
 * - walls and low barriers: merged extruded geometry, faces only where they
 *   are exposed, texture on the faces and a distinct top (two draws each);
 * - pits: real holes with shaded shafts down into darkness;
 * - water and liquid hazards: an animated surface below ground level, foam
 *   along the shore, glowing for lava and acid;
 * - spikes and thorns: small merged 3D cones;
 * - natural biomes: solid masses become planted tree lines, bushes and rocks
 *   (billboards) over a low earthen mound, rather than bare walls.
 */
import * as THREE from "three";
import { Tile } from "@gen/spec";
import { darken, hex, lighten, mix } from "../assets/color";
import { hash01, rng } from "../assets/hash";
import { surfaceCanvas } from "../assets/procedural";
import type { Surface } from "../assets/biomes";
import { CardCollector, SEE_THRU_GLSL, type SharedUniforms } from "./billboard";
import { LOW_H, PIT_D, WALL_H, WATER_Y, col, isNatural, tileAt, type Ctx3, type StaticLight } from "./context";

export interface TerrainBuild {
  group: THREE.Group;
  lights: StaticLight[];
  /** Static scenery cards (natural walls) for the shared decor batches. */
  update(t: number): void;
  breakAt(x: number, y: number): void;
  /** Height of the walkable surface or obstacle top at a cell (for the camera). */
  heightAt(x: number, y: number): number;
  dispose(): void;
}

const isWall = (v: number) => v === Tile.Solid || v === Tile.Breakable;
/** Tiles of world built around the area (wall mass or planted scenery) so its edge never shows the void. */
const SKIRT = 12;

interface SurfTex {
  tex: THREE.Texture;
  span: number;
  real: boolean;
}

function surface(ctx: Ctx3, keys: (string | undefined)[], style: Surface, color: number, span: number, salt: string): SurfTex {
  for (const k of keys) {
    if (!k) continue;
    const s = ctx.tex.surface(k);
    if (s) return { tex: s.tex, span: s.tiles, real: true };
  }
  const size = ctx.quality === "low" ? 128 : 256;
  const tex = ctx.tex.canvas(`surf:${style}:${color}:${size}:${ctx.area.biome}:${salt}`, () => surfaceCanvas(style, color, ctx.area.biome + salt, size), true);
  return { tex, span, real: false };
}

/**
 * Lambert material that samples its texture by world position (attribute
 * aWorld), optionally blended with a second texture through a mask, and that
 * opens the see-through hole around the player.
 */
function worldMaterial(shared: SharedUniforms, o: {
  map: SurfTex;
  tint?: THREE.Color;
  path?: SurfTex;
  mask?: THREE.DataTexture;
  size?: [number, number];
  seeThru?: boolean;
  vertexColors?: boolean;
}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: o.tint ?? new THREE.Color(1, 1, 1), vertexColors: o.vertexColors ?? true });
  const u = {
    uMap: { value: o.map.tex },
    uSpan: { value: o.map.span },
    uPath: { value: o.path?.tex ?? o.map.tex },
    uPathSpan: { value: o.path?.span ?? 1 },
    uMask: { value: o.mask ?? null },
    uSize: { value: new THREE.Vector2(...(o.size ?? [1, 1])) },
  };
  const path = !!(o.path && o.mask);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, shared);
    sh.vertexShader = "attribute vec2 aWorld;\nvarying vec2 vW;\nvarying float vViewDepth;\n" + sh.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = aWorld;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvViewDepth = -mvPosition.z;");
    sh.fragmentShader =
      `uniform sampler2D uMap;\nuniform float uSpan;\nuniform sampler2D uPath;\nuniform float uPathSpan;\nuniform sampler2D uMask;\nuniform vec2 uSize;\nvarying vec2 vW;\nvarying float vViewDepth;\n${o.seeThru ? SEE_THRU_GLSL : ""}\n` +
      sh.fragmentShader
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${o.seeThru ? "seeThru(vViewDepth);" : ""}`)
        .replace(
          "#include <map_fragment>",
          path
            ? `vec4 tf = texture2D(uMap, vW / uSpan);
               vec4 tp = texture2D(uPath, vW / uPathSpan);
               float pm = texture2D(uMask, vW / uSize).r;
               // Wobble the edge with the textures' own detail so paths do not read as blurred squares.
               pm = smoothstep(0.4, 0.62, pm + (tf.g - 0.5) * 0.25);
               vec4 tc = mix(tf, tp, pm);
               diffuseColor *= tc;`
            : "diffuseColor *= texture2D(uMap, vW / uSpan);",
        );
  };
  m.customProgramCacheKey = () => `world|${path}|${!!o.seeThru}|${o.vertexColors ?? true}`;
  return m;
}

/** Geometry accumulator: positions, world-uv, colours, indices, with draw groups. */
class Geo {
  pos: number[] = [];
  uv: number[] = [];
  colr: number[] = [];
  idx: number[] = [];
  groups: { start: number; count: number; mat: number }[] = [];
  private gStart = 0;

  /** Quad from four corners (counter-clockwise seen from the front), with world uvs and per-vertex shade. */
  quad(p: number[][], w: number[][], shade: number[], c: THREE.Color): void {
    const b = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(p[i]![0]!, p[i]![1]!, p[i]![2]!);
      this.uv.push(w[i]![0]!, w[i]![1]!);
      const s = shade[i]!;
      this.colr.push(c.r * s, c.g * s, c.b * s);
    }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }

  group(mat: number): void {
    const n = this.idx.length - this.gStart;
    if (n > 0) this.groups.push({ start: this.gStart, count: n, mat });
    this.gStart = this.idx.length;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("aWorld", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.colr, 3));
    g.setIndex(this.idx);
    for (const gr of this.groups) g.addGroup(gr.start, gr.count, gr.mat);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Extruded boxes for a set of cells: top at height h, side faces where the
 * neighbour is not in the set. Top in group 0, sides in group 1.
 */
function extrude(geo: Geo, rect: [number, number, number, number], inSet: (x: number, y: number) => boolean, h: number | ((x: number, y: number) => number), topCol: THREE.Color, sideCol: THREE.Color, base = 0): void {
  const H = (x: number, y: number) => (typeof h === "number" ? h : h(x, y));
  const [x0, y0, x1, y1] = rect;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (!inSet(x, y)) continue;
      const t = H(x, y);
      // Small per-cell shade variation keeps big wall tops from reading as one flat sheet.
      const v = 0.92 + hash01(x, y, 3) * 0.12;
      geo.quad([[x, t, y + 1], [x + 1, t, y + 1], [x + 1, t, y], [x, t, y]], [[x, y + 1], [x + 1, y + 1], [x + 1, y], [x, y]], [v, v, v, v], topCol);
    }
  geo.group(0);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (!inSet(x, y)) continue;
      const t = H(x, y);
      // Base darker (contact occlusion), top edge a touch lighter.
      const sh = [0.55, 0.55, 1.08, 1.08];
      // South face (+z), toward the camera.
      if (!inSet(x, y + 1)) geo.quad([[x, base, y + 1], [x + 1, base, y + 1], [x + 1, t, y + 1], [x, t, y + 1]], [[x, -base], [x + 1, -base], [x + 1, -t], [x, -t]], sh, sideCol);
      // North face (-z).
      if (!inSet(x, y - 1)) geo.quad([[x + 1, base, y], [x, base, y], [x, t, y], [x + 1, t, y]], [[x + 1, -base], [x, -base], [x, -t], [x + 1, -t]], sh.map((s) => s * 0.8), sideCol);
      // East face (+x).
      if (!inSet(x + 1, y)) geo.quad([[x + 1, base, y + 1], [x + 1, base, y], [x + 1, t, y], [x + 1, t, y + 1]], [[y + 1, -base], [y, -base], [y, -t], [y + 1, -t]], sh.map((s) => s * 0.9), sideCol);
      // West face (-x).
      if (!inSet(x - 1, y)) geo.quad([[x, base, y], [x, base, y + 1], [x, t, y + 1], [x, t, y]], [[y, -base], [y + 1, -base], [y + 1, -t], [y, -t]], sh.map((s) => s * 0.95), sideCol);
    }
  geo.group(1);
}

/**
 * F1: an open world's interior seen from a chase or first-person camera. Walls stand at
 * room height (`ROOM_H`) and a ceiling closes the room, so walking in does not drop the
 * player into a doll's house. The overhead camera keeps the low diorama walls.
 */
export interface TerrainOptions {
  room?: boolean;
}

/** Wall height of a room seen from eye height, tiles (the eye is CAMERA.eye.foot). */
export const ROOM_H = 2.6;

export function buildTerrain(ctx: Ctx3, cards: CardCollector, opts: TerrainOptions = {}): TerrainBuild {
  const { area, look, palette, shared } = ctx;
  const wallH = opts.room ? ROOM_H : WALL_H;
  const W = area.w, H = area.h;
  const at = (x: number, y: number) => tileAt(area, x, y);
  const group = new THREE.Group();
  const lights: StaticLight[] = [];
  const disposables: { dispose(): void }[] = [];
  const animated: ((t: number) => void)[] = [];
  const shadowCol = hex(palette.shadow);
  const natural = isNatural(ctx);
  const liquidHaz = look.hazard === "lava" || look.hazard === "acid";
  const isLiquid = (v: number) => v === Tile.Water || (liquidHaz && v === Tile.Hazard);
  const isHole = (v: number) => v === Tile.Pit || isLiquid(v);

  const add = (m: THREE.Object3D, ...d: { dispose(): void }[]) => {
    group.add(m);
    disposables.push(...d);
  };

  /* ---------------------------------------------------------- ground */
  const counts = new Map<number, number>();
  if (area.floor) for (const f of area.floor) if (f) counts.set(f, (counts.get(f) ?? 0) + 1);
  const baseMat = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const floorKey = area.materials[baseMat]?.key || `terrain:${area.biome}:floor`;
  const floorAsset = ctx.lib.choose(floorKey)?.asset;
  const indoorFloor = !!floorAsset && /plank|wood|board|tile|carpet|parquet|brick/.test(`${floorAsset.name} ${floorAsset.tags.join(" ")} ${floorAsset.desc}`.toLowerCase());
  const baseKeys = !look.indoor && indoorFloor ? [`terrain:${area.biome}:ground`] : [floorKey, `terrain:${area.biome}:floor`];
  const floorCol = mix(look.floor, hex(palette.near), 0.1);
  const floorS = surface(ctx, baseKeys, look.floorStyle, floorCol, 3, "floor");
  // Path mask: one texel per cell, bilinear sampled so edges come out soft and rounded.
  const others = [...counts.keys()].filter((m) => m !== baseMat);
  let pathS: SurfTex | undefined;
  let mask: THREE.DataTexture | undefined;
  if (area.floor && others.length) {
    const pm = others[0]!;
    pathS = surface(ctx, [area.materials[pm]?.key, `terrain:${area.biome}:path`], look.pathStyle, mix(look.path, hex(palette.near), 0.1), 3, "path");
    const data = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const on = area.floor[i] && area.floor[i] !== baseMat ? 255 : 0;
      data[i * 4] = on;
      data[i * 4 + 3] = 255;
    }
    mask = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    mask.magFilter = mask.minFilter = THREE.LinearFilter;
    mask.flipY = false;
    mask.needsUpdate = true;
    disposables.push(mask);
  }
  // Ground covers the area plus a skirt beyond it, so the edges of the map never show the void.
  // A room of an open world (it names a parent) stops at its walls: outside them is the dark
  // surround the renderer clears to, not floor running to the edge of the screen (stream K).
  const M = area.parent ? 0 : 14;
  const gx0 = -M, gy0 = -M, GW = W + 2 * M, GH = H + 2 * M;
  const vw = GW + 1;
  const pos = new Float32Array((GW + 1) * (GH + 1) * 3);
  const wuv = new Float32Array((GW + 1) * (GH + 1) * 2);
  const vcol = new Float32Array((GW + 1) * (GH + 1) * 3);
  const r = rng(W * 131 + H);
  void r;
  const tint = new THREE.Color(1, 1, 1);
  const dark = col(mix(shadowCol, 0x000000, 0.2));
  for (let j = 0; j <= GH; j++)
    for (let i = 0; i <= GW; i++) {
      const x = gx0 + i, y = gy0 + j;
      const k = j * vw + i;
      pos.set([x, 0, y], k * 3);
      wuv.set([x, y], k * 2);
      // Low-frequency tonal variation (value noise at a quarter of the tile rate).
      const n = smoothNoise(x / 4.5, y / 4.5, 11) * 0.6 + smoothNoise(x / 1.7, y / 1.7, 5) * 0.4;
      let s = 0.86 + n * 0.22;
      // Contact shadow: vertices touching walls, low barriers or holes darken.
      let occ = 0;
      for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) {
        const v = at(x + dx, y + dy);
        if (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue;
        if (isWall(v) && !natural) occ += 1;
        else if (isWall(v)) occ += 0.6;
        else if (v === Tile.Low) occ += 0.5;
      }
      s *= 1 - Math.min(0.45, occ * 0.16);
      // Outside the area: fade toward the palette shadow so the skirt recedes.
      const out = Math.max(0, -x, x - W, -y, y - H);
      const c = tint.clone().lerp(dark, Math.min(0.7, out / 10));
      vcol.set([c.r * s, c.g * s, c.b * s], k * 3);
    }
  const gidx: number[] = [];
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = gx0 + i, y = gy0 + j;
      const inside = x >= 0 && y >= 0 && x < W && y < H;
      if (inside && isHole(at(x, y))) continue;
      const a = j * vw + i, b = a + 1, c = a + vw, d = c + 1;
      gidx.push(a, c, b, b, c, d);
    }
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  gGeo.setAttribute("aWorld", new THREE.BufferAttribute(wuv, 2));
  gGeo.setAttribute("color", new THREE.BufferAttribute(vcol, 3));
  gGeo.setIndex(gidx);
  gGeo.computeVertexNormals();
  const gMat = worldMaterial(shared, { map: floorS, path: pathS, mask, size: [W, H] });
  const groundMesh = new THREE.Mesh(gGeo, gMat);
  groundMesh.receiveShadow = true;
  add(groundMesh, gGeo, gMat);

  /* ---------------------------------------------------- pits and banks */
  // Shafts: faces down from ground level along every hole edge, shaded toward black.
  const shaft = new Geo();
  const deep = col(mix(shadowCol, 0x000000, 0.6));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = at(x, y);
      if (!isHole(v)) continue;
      const d = v === Tile.Pit ? PIT_D : 0.9;
      const sh = v === Tile.Pit ? [0.05, 0.05, 0.9, 0.9] : [0.4, 0.4, 0.9, 0.9];
      const solidN = (nx: number, ny: number) => !isHole(at(nx, ny));
      // Faces belong to the neighbouring ground and face into the hole.
      if (solidN(x, y - 1)) shaft.quad([[x, -d, y], [x + 1, -d, y], [x + 1, 0, y], [x, 0, y]], [[x, d], [x + 1, d], [x + 1, 0], [x, 0]], sh, deep.clone().lerp(new THREE.Color(1, 1, 1), 0.6));
      if (solidN(x, y + 1)) shaft.quad([[x + 1, -d, y + 1], [x, -d, y + 1], [x, 0, y + 1], [x + 1, 0, y + 1]], [[x + 1, d], [x, d], [x, 0], [x + 1, 0]], sh, deep.clone().lerp(new THREE.Color(1, 1, 1), 0.4));
      if (solidN(x - 1, y)) shaft.quad([[x, -d, y + 1], [x, -d, y], [x, 0, y], [x, 0, y + 1]], [[y + 1, d], [y, d], [y, 0], [y + 1, 0]], sh, deep.clone().lerp(new THREE.Color(1, 1, 1), 0.5));
      if (solidN(x + 1, y)) shaft.quad([[x + 1, -d, y], [x + 1, -d, y + 1], [x + 1, 0, y + 1], [x + 1, 0, y]], [[y, d], [y + 1, d], [y + 1, 0], [y, 0]], sh, deep.clone().lerp(new THREE.Color(1, 1, 1), 0.5));
      // Floor of the hole.
      const fc = v === Tile.Pit ? new THREE.Color(0, 0, 0) : col(darken(look.water, 0.55));
      shaft.quad([[x, -d, y + 1], [x + 1, -d, y + 1], [x + 1, -d, y], [x, -d, y]], [[x, y + 1], [x + 1, y + 1], [x + 1, y], [x, y]], [1, 1, 1, 1], fc);
    }
  if (shaft.idx.length) {
    shaft.group(0);
    const sg = shaft.build();
    const sm = worldMaterial(shared, { map: surface(ctx, [`terrain:${area.biome}:wall`, `terrain:${area.biome}:ground`], look.wallStyle, look.wall, 2.5, "shaft") });
    const mesh = new THREE.Mesh(sg, sm);
    mesh.receiveShadow = true;
    add(mesh, sg, sm);
  }

  /* -------------------------------------------------- liquid surfaces */
  const liquids: [number, number, boolean][] = [[Tile.Water, look.water, false]];
  if (liquidHaz) liquids.push([Tile.Hazard, look.hazard === "lava" ? 0xff6a1f : 0x8aff4a, true]);
  for (const [tile, c, glow] of liquids) {
    const cells: [number, number][] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === tile) cells.push([x, y]);
    if (!cells.length) continue;
    const data = new Uint8Array(W * H * 4);
    for (const [x, y] of cells) {
      data[(y * W + x) * 4] = 255;
      data[(y * W + x) * 4 + 3] = 255;
    }
    const wm = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    wm.magFilter = wm.minFilter = THREE.LinearFilter;
    wm.needsUpdate = true;
    const geo = new Geo();
    for (const [x, y] of cells) geo.quad([[x, WATER_Y, y + 1], [x + 1, WATER_Y, y + 1], [x + 1, WATER_Y, y], [x, WATER_Y, y]], [[x, y + 1], [x + 1, y + 1], [x + 1, y], [x, y]], [1, 1, 1, 1], new THREE.Color(1, 1, 1));
    geo.group(0);
    const g = geo.build();
    const mat = liquidMaterial(c, glow, wm, [W, H], ctx);
    const mesh = new THREE.Mesh(g, mat);
    mesh.renderOrder = 1;
    add(mesh, g, mat, wm);
    animated.push((t) => (mat.uniforms.uTime!.value = t));
    if (glow) for (let i = 0; i < cells.length; i += 9) lights.push({ x: cells[i]![0] + 0.5, y: cells[i]![1] + 0.5, h: 0.6, r: 4, color: c });
  }

  /* ------------------------------------------------- spikes and thorns */
  if (!liquidHaz) {
    const spikes: THREE.BufferGeometry[] = [];
    const cone = new THREE.ConeGeometry(0.11, 0.34, 5);
    cone.translate(0, 0.17, 0);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (at(x, y) !== Tile.Hazard) continue;
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) {
            const g = cone.clone();
            const s = 0.8 + hash01(x * 3 + i, y * 3 + j, 9) * 0.5;
            g.scale(s, s, s);
            g.translate(x + 0.2 + i * 0.3, 0, y + 0.2 + j * 0.3);
            spikes.push(g);
          }
      }
    if (spikes.length) {
      const merged = mergeGeos(spikes);
      const metal = look.hazard === "ice" ? 0xcff0ff : look.hazard === "thorns" ? mix(look.foliage, 0x3a2a1a, 0.5) : 0xc9ced8;
      const mat = new THREE.MeshStandardMaterial({ color: metal, metalness: look.hazard === "spikes" ? 0.6 : 0.1, roughness: 0.4, flatShading: true });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true;
      add(mesh, merged, mat);
    }
    cone.dispose();
  }

  /* ------------------------------------------------ walls and barriers */
  const wallMats = new Map<number, number>();
  for (let i = 0; i < area.tiles.length; i++) if (isWall(area.tiles[i]!) && area.mat[i]) wallMats.set(area.mat[i]!, (wallMats.get(area.mat[i]!) ?? 0) + 1);
  const wallMat = [...wallMats.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const wallFace = surface(ctx, [area.materials[wallMat]?.key, `terrain:${area.biome}:wall`], look.wallStyle, mix(look.wall, hex(palette.mid), 0.1), 2.5, "wall");
  const leafy = !look.indoor && (look.floorStyle === "grass" || look.capKind === "grass" || look.capKind === "moss" || look.capKind === "leaves");
  const wallTop = look.indoor
    ? surface(ctx, [`terrain:${area.biome}:wall`], look.wallStyle, look.wallTop, 2.5, "walltop")
    : leafy
      ? surface(ctx, [], "grass", mix(darken(look.foliage, 0.2), shadowCol, 0.2), 2.5, "walltop-leafy")
      : surface(ctx, [`terrain:${area.biome}:ground`], look.wallStyle, look.wallTop, 2.5, "walltop");
  const breakables = new Map<number, THREE.Mesh>();
  // Indoors the wall tops are dark masonry so rooms read; outdoors they keep their colour.
  const topTint = look.indoor ? col(mix(0xc4c0c8, shadowCol, 0.2)) : new THREE.Color(1, 1, 1);
  const topMat = worldMaterial(shared, { map: wallTop, seeThru: true, tint: topTint });
  const sideMat = worldMaterial(shared, { map: wallFace, seeThru: true });
  disposables.push(topMat, sideMat);
  if (!natural) {
    const geo = new Geo();
    // Beyond the area edge the masonry continues, so the map never ends in a cliff of void; a room
    // of an open world stops at its own walls instead (seen from above, that plateau read as floor
    // running on to the screen's edge): outside them is the dark surround (stream K).
    const S = area.parent ? 0 : SKIRT;
    extrude(geo, [-S, -S, W + S, H + S], (x, y) => at(x, y) === Tile.Solid, wallH, new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1));
    const g = geo.build();
    const mesh = new THREE.Mesh(g, [topMat, sideMat]);
    mesh.castShadow = mesh.receiveShadow = true;
    add(mesh, g);
  }
  if (opts.room && !natural) {
    // The ceiling: one plane over the room facing down, darker than the walls, lit by the room's lights.
    const cg = new THREE.PlaneGeometry(W + 2, H + 2).rotateX(Math.PI / 2).translate(W / 2, wallH, H / 2);
    // Lit from below only by the hemisphere ground colour, so it glows a little on its own: a ceiling, not a void.
    const cc = col(mix(look.wall, shadowCol, 0.3));
    const cm = new THREE.MeshLambertMaterial({ color: cc, emissive: cc.clone().multiplyScalar(0.55), side: THREE.FrontSide });
    const ceil = new THREE.Mesh(cg, cm);
    ceil.receiveShadow = true;
    add(ceil, cg, cm);
    // D2: beams across the short side and a lit fitting in the middle, so looking up reads as a
    // ceiling with a light in it, not a flat dark lid.
    const beams: THREE.BufferGeometry[] = [];
    const across = W <= H;
    const span = across ? W : H, run = across ? H : W;
    for (let t = 1.5; t < run - 0.5; t += 2.5) {
      const b = new THREE.BoxGeometry(across ? span : 0.22, 0.2, across ? 0.22 : span).translate(across ? span / 2 : t, wallH - 0.1, across ? t : span / 2);
      beams.push(b);
    }
    if (beams.length) {
      const bc = col(mix(look.wall, shadowCol, 0.55));
      const bm = new THREE.MeshLambertMaterial({ color: bc, emissive: bc.clone().multiplyScalar(0.2) });
      for (const b of beams) add(new THREE.Mesh(b, bm), b);
      disposables.push(bm);
    }
    const fg = new THREE.CylinderGeometry(0.32, 0.4, 0.1, 16).translate(W / 2, wallH - 0.05, H / 2);
    const fm = new THREE.MeshBasicMaterial({ color: 0xffe6b0 });
    add(new THREE.Mesh(fg, fm), fg, fm);
  }
  // Low barriers: hedges outdoors in green biomes, short walls elsewhere.
  {
    const geo = new Geo();
    extrude(geo, [0, 0, W, H], (x, y) => at(x, y) === Tile.Low, LOW_H, new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1));
    if (geo.idx.length) {
      const g = geo.build();
      const hedge = leafy && !look.indoor;
      const ls = hedge ? surface(ctx, [], "grass", darken(look.foliage, 0.1), 2, "hedge") : wallFace;
      const lt = hedge ? surface(ctx, [], "grass", lighten(look.foliage, 0.05), 2, "hedgetop") : wallTop;
      const m1 = worldMaterial(shared, { map: lt, seeThru: true, tint: look.indoor ? col(lighten(look.wall, 0.2)) : undefined });
      const m2 = worldMaterial(shared, { map: ls, seeThru: true });
      const mesh = new THREE.Mesh(g, [m1, m2]);
      mesh.castShadow = mesh.receiveShadow = true;
      add(mesh, g, m1, m2);
    }
  }
  // Breakable walls are separate pieces so they can disappear.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (at(x, y) !== Tile.Breakable) continue;
      const geo = new Geo();
      extrude(geo, [x, y, x + 1, y + 1], (cx, cy) => cx === x && cy === y, wallH * 0.9, new THREE.Color(0.85, 0.8, 0.75), new THREE.Color(0.8, 0.74, 0.68));
      const g = geo.build();
      const mesh = new THREE.Mesh(g, [topMat, sideMat]);
      mesh.castShadow = mesh.receiveShadow = true;
      add(mesh, g);
      breakables.set(y * W + x, mesh);
    }

  /* --------------------------------------------------- natural masses */
  let moundH: ((x: number, y: number) => number) | null = null;
  if (natural) moundH = buildNatural(ctx, add, cards, shared, wallFace, floorS);

  return {
    group,
    lights,
    update(t) {
      for (const a of animated) a(t);
    },
    breakAt(wx, wy) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const k = (Math.floor(wy) + dy) * W + Math.floor(wx) + dx;
        const m = breakables.get(k);
        if (m) {
          m.visible = false;
          breakables.delete(k);
        }
      }
    },
    heightAt(x, y) {
      const cx = Math.floor(x), cy = Math.floor(y);
      const v = at(cx, cy);
      if (v === Tile.Solid) return natural ? (moundH?.(cx, cy) ?? 0) + 2.5 : wallH;
      if (v === Tile.Breakable) return wallH;
      if (v === Tile.Low) return LOW_H;
      return 0;
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Natural solid masses: a low earthen mound with rounded shading, planted
 * with the biome's trees, bushes and rocks (densest at the edge the player
 * sees, sparser and taller inside). Returns mound height per cell.
 */
function buildNatural(ctx: Ctx3, add: (m: THREE.Object3D, ...d: { dispose(): void }[]) => void, cards: CardCollector, shared: SharedUniforms, wallFace: SurfTex, floorS: SurfTex): (x: number, y: number) => number {
  const { area, look, palette } = ctx;
  const w = area.w, h = area.h;
  // Work on the area plus a skirt around it, so the world beyond the map edge is forest too.
  const S = SKIRT, EW = w + 2 * S, EH = h + 2 * S;
  const inArea = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const inExt = (x: number, y: number) => x >= -S && y >= -S && x < w + S && y < h + S;
  const idx = (x: number, y: number) => (y + S) * EW + (x + S);
  const solid = (x: number, y: number) => !inArea(x, y) || tileAt(area, x, y) === Tile.Solid;
  const dist = new Int16Array(EW * EH).fill(99);
  const queue: number[] = [];
  const open = (nx: number, ny: number) => inArea(nx, ny) && !solid(nx, ny);
  for (let y = -S; y < h + S; y++)
    for (let x = -S; x < w + S; x++) {
      if (!solid(x, y)) continue;
      if (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1)) {
        dist[idx(x, y)] = 1;
        queue.push(idx(x, y));
      }
    }
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi]!;
    const d = dist[c]!;
    if (d >= 9) continue;
    const x = (c % EW) - S, y = Math.floor(c / EW) - S;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (!inExt(nx, ny) || !solid(nx, ny)) continue;
      const n = idx(nx, ny);
      if (dist[n]! > d + 1) {
        dist[n] = d + 1;
        queue.push(n);
      }
    }
  }
  // Mound: rises from the edge inward, so the mass has a soft shoulder. Deep interior stays at full height.
  const mh = new Float32Array(EW * EH);
  for (let y = -S; y < h + S; y++)
    for (let x = -S; x < w + S; x++) {
      if (!solid(x, y)) continue;
      const d = dist[idx(x, y)]!;
      mh[idx(x, y)] = d < 99 ? Math.min(0.75, 0.22 + (d - 1) * 0.16) : inArea(x, y) ? 0.75 : 0;
    }
  const H = (x: number, y: number) => (inExt(x, y) ? mh[idx(x, y)]! : 0);
  const shadowCol = hex(palette.shadow);
  const geo = new Geo();
  const topC = col(mix(0xffffff, shadowCol, 0.3));
  const sideC = col(mix(0xd0d0d0, shadowCol, 0.35));
  extrude(geo, [-S, -S, w + S, h + S], (x, y) => inExt(x, y) && solid(x, y) && H(x, y) > 0, H, topC, sideC);
  const g = geo.build();
  // The mound is the same earth as the open ground (the biome's "ground" texture is often a side-view fill), its banks the wall or ground face.
  const base = surface(ctx, [`terrain:${area.biome}:ground`, `terrain:${area.biome}:floor`], look.groundStyle, mix(look.ground, look.foliage, 0.4), 3, "natural-base");
  const m1 = worldMaterial(shared, { map: floorS, seeThru: true });
  const m2 = worldMaterial(shared, { map: wallFace.real ? wallFace : base, seeThru: true });
  const mesh = new THREE.Mesh(g, [m1, m2]);
  mesh.receiveShadow = true;
  add(mesh, g, m1, m2);

  // Planting on a jittered grid, denser near the edge.
  const r = rng(w * 977 + h * 31 + area.id.length);
  const shade = new THREE.Color(shadowCol);
  const plant = (cat: string, x: number, y: number, z: number, scale: number, d: number) => {
    const key = `prop:${area.biome}:${cat}`;
    if (!ctx.lib.has(key)) return false;
    const v = ctx.lib.visual(key, `scenery:${key}`, () => ({ canvas: document.createElement("canvas"), frames: {}, tiles: 1, facing: "none" }), x, y);
    if (v.placeholder) return false;
    const f = ctx.tex.frames(v, key, x, y).idle?.[0];
    if (!f) return false;
    const hh = v.tiles * v.scale * scale;
    const c = new THREE.Color(1, 1, 1).lerp(shade, Math.min(0.35, (d - 1) * 0.06));
    cards.add(f.tex, { x, y, z, w: (hh * f.w) / f.h, h: hh, uv: f.uv, ax: f.ax, ay: f.ay, flip: r() < 0.5, sway: cat === "tall" ? 0.012 : cat === "bush" ? 0.025 : 0, color: c });
    return true;
  };
  for (let y = -S; y < h + S; y++)
    for (let x = -S; x < w + S; x++) {
      const d = dist[idx(x, y)]!;
      if (d === 99) continue;
      const step = d <= 1 ? 1 : d <= 3 ? 2 : 3;
      if (((x % step) + step) % step || ((y % step) + step) % step) continue;
      if (d > 1 && r() < 0.3) continue;
      const jx = x + 0.5 + (r() - 0.5) * 0.7, jy = y + 0.5 + (r() - 0.5) * 0.6;
      const roll = r();
      let cat = d >= 2 ? (roll < 0.85 ? "tall" : "rock") : roll < 0.5 ? "tall" : roll < 0.78 ? "bush" : "rock";
      // A mass south of open ground stands between the camera and the play space: keep its first rows low
      // so canopies never cover where the player walks. North of open ground, trees stand tall behind it.
      const openNorth = !solid(x, y - 1) || !solid(x, y - 2) ? 1 : !solid(x, y - 3) || !solid(x, y - 4) ? 0.5 : 0;
      if (cat === "tall" && r() < openNorth) cat = roll < 0.55 ? "bush" : "rock";
      const z = H(x, y);
      if (!plant(cat, jx, jy, z * 0.9, cat === "tall" ? 0.95 + r() * 0.35 : 0.9 + r() * 0.35, d) && cat !== "bush") plant("bush", jx, jy, z, 1, d);
    }
  return H;
}

function liquidMaterial(c: number, glow: boolean, mask: THREE.DataTexture, size: [number, number], ctx: Ctx3): THREE.ShaderMaterial {
  const deepC = glow ? darken(c, 0.35) : mix(darken(c, 0.5), hex(ctx.palette.shadow), 0.3);
  return new THREE.ShaderMaterial({
    transparent: !glow,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uCol: { value: col(c) },
        uDeep: { value: col(deepC) },
        uFoam: { value: col(glow ? lighten(c, 0.6) : 0xffffff) },
        uMask: { value: mask },
        uSize: { value: new THREE.Vector2(...size) },
        uGlow: { value: glow ? 1 : 0 },
        uLevel: { value: 1 },
      },
    ]),
    vertexShader: /* glsl */ `
      attribute vec2 aWorld;
      varying vec2 vW;
      #include <fog_pars_vertex>
      void main() {
        vW = aWorld;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCol, uDeep, uFoam;
      uniform sampler2D uMask;
      uniform vec2 uSize;
      uniform float uGlow, uLevel;
      varying vec2 vW;
      #include <fog_pars_fragment>
      float wave(vec2 p) {
        return sin(p.x * 1.7 + uTime * 1.3) * 0.5 + sin(p.y * 2.3 - uTime * 1.1 + p.x * 0.7) * 0.35 + sin((p.x + p.y) * 3.1 + uTime * 2.0) * 0.15;
      }
      void main() {
        float m = texture2D(uMask, vW / uSize).r;
        // Distance from shore from the soft mask: 0 at the bank, 1 well inside.
        float inner = smoothstep(0.5, 1.0, m);
        float w = wave(vW);
        vec3 c = mix(uCol, uDeep, inner * 0.7);
        // Caustic bands and glints.
        float band = smoothstep(0.75, 0.95, sin(vW.x * 3.0 + w * 2.2 + uTime * 0.8) * sin(vW.y * 2.4 - w * 1.7));
        c += band * (uGlow > 0.5 ? 0.35 : 0.18) * uFoam;
        // Foam along the shore, moving.
        float foam = (1.0 - smoothstep(0.55, 0.78, m)) * (0.6 + 0.4 * sin(uTime * 2.0 + vW.x * 4.0 + vW.y * 3.0));
        c = mix(c, uFoam, foam * 0.7);
        c *= uGlow > 0.5 ? 1.0 : uLevel;
        gl_FragColor = vec4(c, uGlow > 0.5 ? 1.0 : mix(0.72, 0.9, inner));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let nv = 0, ni = 0;
  for (const g of list) {
    nv += g.attributes.position!.count;
    ni += g.index ? g.index.count : g.attributes.position!.count;
  }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
  const idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.attributes.position!.array as Float32Array, vo * 3);
    nor.set(g.attributes.normal!.array as Float32Array, vo * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo;
    else for (let i = 0; i < g.attributes.position!.count; i++) idx[io++] = vo + i;
    vo += g.attributes.position!.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** Smooth value noise in [-1, 1]. */
function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash01(ix, iy, seed), b = hash01(ix + 1, iy, seed), c = hash01(ix, iy + 1, seed), d = hash01(ix + 1, iy + 1, seed);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
