import * as THREE from "three";
import { isDrawn } from "@gen/spec";
import { hex, mix } from "../assets/color";
import { standingKind, standingSpawns, unstack, type Settled, type Standing } from "../drawn/stack";
import { decorTint, multiply, scarKey } from "../scars/art";
import { hashStr } from "../assets/hash";
import { objectArt, propArt } from "../assets/placeholders";
import { categoryOf } from "../render2d/decor";
import { readsAsLoot } from "../render2d/decorPlan";
import type { CardCollector } from "./billboard";
import type { BlobLayer } from "./blobs";
import { col, type Ctx3, type StaticLight } from "./context";

const FOLIAGE = /tree|bush|fern|grass|vine|leaf|leaves|reed|flower|plant|palm|kelp|foliage|tall|hanging|small/;

const PITCH = 0.72;

function settle(ctx: Ctx3): Settled[] {
  const list = ctx.area.decor.map((d): Standing => {
    const cat = categoryOf(d.key), v = ctx.lib.has(d.key) ? ctx.lib.visual(d.key, d.key, () => ({ canvas: document.createElement("canvas"), frames: {}, tiles: 1, facing: "none" }), d.x, d.y) : null, f = v?.frames.idle?.[0];
    const h = v && f ? v.tiles * v.scale * (d.scale || 1) : 0;
    return { x: d.x, base: d.y, w: f ? (h * f.tex.width) / f.tex.height : 0, h: h * PITCH, kind: d.layer === "mid" ? standingKind(d.key, cat) : "fixed" };
  });
  return unstack([...list, ...standingSpawns(ctx.area)]);
}

export function buildDecor(ctx: Ctx3, cards: CardCollector, glows: CardCollector, blobs: BlobLayer, glowTex: THREE.Texture): StaticLight[] {
  const lights: StaticLight[] = [];
  const haze = col(ctx.palette.haze);
  const scarTint = decorTint(ctx.area);
  const white = new THREE.Color(1, 1, 1);
  const settled = isDrawn(ctx.spec) ? settle(ctx) : null;
  for (const [i, d] of ctx.area.decor.entries()) {
    const cat = categoryOf(d.key), fit = settled?.[i];
    if (fit?.hide) continue;
    if (readsAsLoot(ctx.area, d, cat)) continue;
    const objType = d.key.startsWith("objtype:") ? d.key.split(":")[1]! : "";
    const v = objType
      ? ctx.lib.visual(d.key, `ph:obj:${objType}:${ctx.area.biome}`, () => objectArt(objType, ctx.look, hex(ctx.palette.accent)), d.x, d.y)
      : ctx.lib.visual(d.key, `prop:${ctx.area.biome}:${cat}:${hashStr(d.key + d.x + d.y) % 5}`, () => propArt(cat, ctx.look, `${d.key}:${Math.round(d.x)}:${Math.round(d.y)}`), d.x, d.y);
    const f = ctx.tex.frames(v, d.key, d.x, d.y).idle?.[0];
    if (!f) continue;
    const h = v.tiles * v.scale * (d.scale || 1) * (fit?.scale ?? 1);
    const w = (h * f.w) / f.h;
    let c = col(scarTint !== 0xffffff && !scarKey(d.key, ctx.area.scarred ?? [], ctx.area.biome) ? multiply(v.tint, scarTint) : v.tint);
    if (d.layer === "far") c = c.clone().lerp(haze, 0.45);
    const sway = d.sway || FOLIAGE.test(d.key) ? (cat === "tall" ? 0.012 : 0.03) : 0;
    const z = cat === "hanging" ? 0.6 : 0;
    cards.add(f.tex, { x: d.x, y: d.y, z, w, h, uv: f.uv, ax: f.ax, ay: f.ay, flip: d.flip, sway, color: c.equals(white) ? white : c });
    if (cat !== "hanging" && cat !== "small") blobs.add(d.x, d.y - 0.05, Math.min(2.6, w * 0.42), Math.min(1.6, w * 0.24), d.layer === "far" ? 0.25 : 0.42);
    const light = d.light ?? v.light;
    if (light) {
      const ly = h * (cat === "light" ? 0.78 : 0.5);
      const color = hex(light.color, 0xffc66b);
      lights.push({ x: d.x, y: d.y, h: ly, r: light.r, color });
      const gs = Math.max(1, light.r * 0.4);
      glows.add(glowTex, { x: d.x, y: d.y + 0.02, z: ly - gs / 2, w: gs, h: gs, uv: new THREE.Vector4(0, 0, 1, 1), ax: 0.5, ay: 1, flip: false, sway: 0, color: col(mix(color, 0xffffff, 0.2)).multiplyScalar(0.3) });
    }
  }
  return lights;
}
