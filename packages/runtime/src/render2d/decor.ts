/**
 * Decor: scenery sprites in four bands (far, back, mid, front), with gentle
 * sway on foliage, emissive lights, haze on far props, and fading of
 * foreground props that would hide the player.
 */
import { Container, Sprite } from "pixi.js";
import type { Decor } from "@gen/spec";
import { hex, mix } from "../assets/color";
import { hashStr } from "../assets/hash";
import { objectArt, propArt } from "../assets/placeholders";
import { T, type SceneCtx } from "./context";
import type { TerrainLight } from "./terrain/side";
import { planDecor, type DecorPlanStats } from "./decorPlan";
import { usesNaturalWalls } from "./terrain/top";
import { spriteBox, type CoverItem } from "./cover";

export interface DecorItem {
  sprite: Sprite;
  d: Decor;
  /** World-space bounds in tiles for culling. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  sway: number;
  phase: number;
  front: boolean;
  baseAlpha: number;
}

export interface DecorBuild {
  far: Container;
  back: Container;
  mid: Container;
  /** Top view: mid sprites to depth-sort with entities (zIndex is set). */
  sorted: Sprite[];
  front: Container;
  items: DecorItem[];
  lights: TerrainLight[];
  /** Top view: the mid sprites sorted with entities, for the cover fade (render2d/cover.ts). */
  cover?: CoverItem[];
  /** True while the cover fade drives the alpha of `cover`; this layer's own point test then leaves them alone. */
  coverManaged?: boolean;
  update(t: number, view: { x0: number; y0: number; x1: number; y1: number }, player: { x: number; y: number } | null): void;
  destroy(): void;
}

const FOLIAGE = /tree|bush|fern|grass|vine|leaf|leaves|reed|flower|plant|palm|kelp|foliage|tall|hanging|small/;

export function categoryOf(key: string): string {
  const parts = key.split(":");
  if (parts[0] === "prop" && parts[2]) return parts[2];
  if (parts[0] === "landmark") return "structure";
  const k = key.toLowerCase();
  if (/tree|pine|oak|palm|pillar|column|spire|mushroom/.test(k)) return "tall";
  if (/bush|fern|shrub|hedge/.test(k)) return "bush";
  if (/rock|boulder|stump|stone/.test(k)) return "rock";
  if (/lamp|lantern|torch|crystal|brazier|candle/.test(k)) return "light";
  if (/crate|barrel|pot|urn|box/.test(k)) return "container";
  if (/house|hut|ruin|arch|tower|statue|well|wreck/.test(k)) return "structure";
  if (/vine|chain|banner/.test(k)) return "hanging";
  if (/sign|grave|post/.test(k)) return "sign";
  return "small";
}

/** What the last decor build kept and dropped (dev harness and reports). */
export let lastPlanStats: DecorPlanStats | null = null;

export function buildDecor(ctx: SceneCtx): DecorBuild {
  const far = new Container(), back = new Container(), mid = new Container(), front = new Container();
  const sorted: Sprite[] = [];
  const items: DecorItem[] = [];
  const lights: TerrainLight[] = [];
  const haze = hex(ctx.palette.haze);
  const top = ctx.view === "top";
  const plan = planDecor(ctx.area, categoryOf, (k) => ctx.lib.pool(k), { naturalWalls: top && usesNaturalWalls(ctx) });
  lastPlanStats = plan.stats;
  for (const { d, asset } of plan.picks) {
    const cat = categoryOf(d.key);
    // Generators may dress scenery with object looks (a door on a house front): use the object placeholder.
    const objType = d.key.startsWith("objtype:") ? d.key.split(":")[1]! : "";
    const v = objType
      ? ctx.lib.visual(d.key, `ph:obj:${objType}:${ctx.area.biome}`, () => objectArt(objType, ctx.look, hex(ctx.palette.accent)), d.x, d.y, asset)
      : ctx.lib.visual(d.key, `prop:${ctx.area.biome}:${cat}:${hashStr(d.key + d.x + d.y) % 5}`, () => propArt(cat, ctx.look, `${d.key}:${Math.round(d.x)}:${Math.round(d.y)}`), d.x, d.y, asset);
    const f = v.frames.idle?.[0];
    if (!f) continue;
    const s = new Sprite(f.tex);
    s.anchor.set(f.ax, f.ay);
    const h = v.tiles * v.scale * (d.scale || 1) * T;
    const k = h / f.tex.height;
    s.scale.set(d.flip ? -k : k, k);
    s.position.set(d.x * T, d.y * T);
    let tint = v.tint;
    if (d.layer === "far") tint = mix(tint, haze, 0.45);
    // Side view: scenery behind the play space recedes a little so the playfield and the player lead.
    if (d.layer === "back" && !top) tint = mix(tint, haze, 0.14);
    if (d.layer === "front" && !top) tint = mix(tint, hex(ctx.palette.shadow), 0.35);
    s.tint = tint;
    const wTiles = (f.tex.width * k) / T, hTiles = h / T;
    const item: DecorItem = {
      sprite: s,
      d,
      x0: d.x - wTiles * f.ax,
      y0: d.y - hTiles * f.ay,
      x1: d.x + wTiles * (1 - f.ax),
      y1: d.y + hTiles * (1 - f.ay),
      sway: d.sway || FOLIAGE.test(d.key) ? (cat === "tall" ? 0.025 : 0.05) : 0,
      phase: (d.x * 0.7 + d.y * 0.3) % 6.28,
      // Front props always fade over the player; in top view, mid props sorted in front of the player do too.
      front: d.layer === "front" || (top && d.layer === "mid"),
      baseAlpha: d.layer === "front" && !top ? 0.92 : 1,
    };
    s.alpha = item.baseAlpha;
    items.push(item);
    const light = d.light ?? v.light;
    if (light) lights.push({ x: d.x, y: d.y - hTiles * (cat === "light" ? 0.78 : 0.5), r: light.r, color: hex(light.color, 0xffc66b) });
    if (d.layer === "far") far.addChild(s);
    else if (d.layer === "back") back.addChild(s);
    else if (d.layer === "front") front.addChild(s);
    else if (top) {
      s.zIndex = d.y * T;
      sorted.push(s);
    } else mid.addChild(s);
  }
  const cover: CoverItem[] = items.filter((it) => top && it.d.layer === "mid").map((it) => ({ sprite: it.sprite, box: spriteBox(it.sprite, T), base: it.baseAlpha }));
  const coverSet = new Set(cover.map((c) => c.sprite));
  const out: DecorBuild = {
    far,
    back,
    mid,
    sorted,
    front,
    items,
    lights,
    cover,
    coverManaged: false,
    update(t, view, player) {
      for (const it of items) {
        const vis = it.x1 > view.x0 && it.x0 < view.x1 && it.y1 > view.y0 && it.y0 < view.y1;
        it.sprite.visible = vis;
        if (!vis) continue;
        if (it.sway) it.sprite.skew.x = Math.sin(t * 1.4 + it.phase) * it.sway + Math.sin(t * 2.9 + it.phase * 2) * it.sway * 0.3;
        if (it.front && player && !(out.coverManaged && coverSet.has(it.sprite))) {
          // Foreground props fade when they would cover the player.
          const over = player.x > it.x0 - 0.3 && player.x < it.x1 + 0.3 && player.y > it.y0 && player.y < it.y1 + (top ? -0.05 : 1.5) && player.y - 1.6 < it.y1;
          const want = over ? 0.4 : it.baseAlpha;
          it.sprite.alpha += (want - it.sprite.alpha) * 0.15;
        }
      }
    },
    destroy() {
      for (const c of [far, back, mid, front]) c.destroy({ children: true });
      for (const s of sorted) s.destroy();
    },
  };
  return out;
}
