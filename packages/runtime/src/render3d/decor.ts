/**
 * Decor as standing cards in the world, batched by texture, with a soft
 * contact shadow each, swaying foliage, and glows and lights for emissive
 * props. "far" decor recedes into the haze.
 */
import * as THREE from "three";
import { hex, mix } from "../assets/color";
import { hashStr } from "../assets/hash";
import { objectArt, propArt } from "../assets/placeholders";
import { categoryOf } from "../render2d/decor";
import { readsAsLoot } from "../render2d/decorPlan";
import type { CardCollector } from "./billboard";
import type { BlobLayer } from "./blobs";
import { col, type Ctx3, type StaticLight } from "./context";

const FOLIAGE = /tree|bush|fern|grass|vine|leaf|leaves|reed|flower|plant|palm|kelp|foliage|tall|hanging|small/;

export function buildDecor(ctx: Ctx3, cards: CardCollector, glows: CardCollector, blobs: BlobLayer, glowTex: THREE.Texture): StaticLight[] {
  const lights: StaticLight[] = [];
  const haze = col(ctx.palette.haze);
  const white = new THREE.Color(1, 1, 1);
  for (const d of ctx.area.decor) {
    const cat = categoryOf(d.key);
    // A crate or pot on walkable ground would look like a breakable that never breaks (#18).
    if (readsAsLoot(ctx.area, d, cat)) continue;
    const objType = d.key.startsWith("objtype:") ? d.key.split(":")[1]! : "";
    const v = objType
      ? ctx.lib.visual(d.key, `ph:obj:${objType}:${ctx.area.biome}`, () => objectArt(objType, ctx.look, hex(ctx.palette.accent)), d.x, d.y)
      : ctx.lib.visual(d.key, `prop:${ctx.area.biome}:${cat}:${hashStr(d.key + d.x + d.y) % 5}`, () => propArt(cat, ctx.look, `${d.key}:${Math.round(d.x)}:${Math.round(d.y)}`), d.x, d.y);
    const f = ctx.tex.frames(v, d.key, d.x, d.y).idle?.[0];
    if (!f) continue;
    const h = v.tiles * v.scale * (d.scale || 1);
    const w = (h * f.w) / f.h;
    let c = col(v.tint);
    if (d.layer === "far") c = c.clone().lerp(haze, 0.45);
    const sway = d.sway || FOLIAGE.test(d.key) ? (cat === "tall" ? 0.012 : 0.03) : 0;
    // Hanging and wall decor have no ground to stand on in top view: lift them a little.
    const z = cat === "hanging" ? 0.6 : 0;
    cards.add(f.tex, { x: d.x, y: d.y, z, w, h, uv: f.uv, ax: f.ax, ay: f.ay, flip: d.flip, sway, color: c.equals(white) ? white : c });
    if (cat !== "hanging" && cat !== "small") blobs.add(d.x, d.y - 0.05, Math.min(2.6, w * 0.42), Math.min(1.6, w * 0.24), d.layer === "far" ? 0.25 : 0.42);
    const light = d.light ?? v.light;
    if (light) {
      const ly = h * (cat === "light" ? 0.78 : 0.5);
      const color = hex(light.color, 0xffc66b);
      lights.push({ x: d.x, y: d.y, h: ly, r: light.r, color });
      // A soft halo card around the flame.
      const gs = Math.max(1, light.r * 0.4);
      glows.add(glowTex, { x: d.x, y: d.y + 0.02, z: ly - gs / 2, w: gs, h: gs, uv: new THREE.Vector4(0, 0, 1, 1), ax: 0.5, ay: 1, flip: false, sway: 0, color: col(mix(color, 0xffffff, 0.2)).multiplyScalar(0.3) });
    }
  }
  return lights;
}
