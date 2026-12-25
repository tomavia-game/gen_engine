import { Container, Sprite, Texture } from "pixi.js";
import { SCENE_H, SCENE_W, hashText, makeScene, sceneKind, type Pic, type Scene } from "@gen/design";
import type { Area, GameSpec } from "@gen/spec";
import { rng } from "../assets/hash";
import { hex } from "../assets/color";
import type { Camera } from "../render2d/camera";
import type { SceneCtx } from "../render2d/context";
import { areaPalette, areaTones } from "./look";
import { finish, picCanvas } from "./paint";

export function sceneOf(spec: GameSpec, area: Area): Scene {
  const region = spec.regions.find((r) => r.id === area.regionId);
  const words = `${region?.name ?? ""} ${region?.landmarks.map((l) => `${l.name} ${l.tags}`).join(" ") ?? ""} ${spec.meta.tone ?? ""}`;
  const t = areaTones(spec, area);
  return makeScene(sceneKind(area.biome, words), t, areaPalette(spec, area), area.lighting, `${spec.meta.seed ?? 0}:${hashText(spec.meta.title)}:${area.regionId}`);
}

interface Layer {
  a: Sprite;
  b: Sprite;
  depth: number;
}

const OVER = 1.24;

export class DrawnSky {
  readonly container = new Container();
  private base: Sprite;
  private layers: Layer[] = [];
  private own: Texture[] = [];
  private motes: { s: Sprite; x: number; y: number; z: number; v: number }[] = [];
  private time = 0;

  constructor(private ctx: SceneCtx) {
    const scene = sceneOf(ctx.spec, ctx.area);
    const k = ctx.quality === "high" ? 1.2 : 0.8;
    const bake = (pic: Pic, grain: number): Texture => {
      const c = picCanvas(pic, k);
      finish(c.getContext("2d")!, 0, 0, c.width, c.height, areaTones(ctx.spec, ctx.area), grain);
      const t = Texture.from(c, true);
      this.own.push(t);
      return t;
    };
    this.base = new Sprite(bake(scene.sky, 0.25));
    this.container.addChild(this.base);
    if (ctx.view !== "side") return;
    for (const l of scene.layers) {
      const tex = bake(l.pic, 0.35);
      const a = new Sprite(tex), b = new Sprite(tex);
      this.container.addChild(a, b);
      this.layers.push({ a, b, depth: l.depth });
    }
    if (ctx.quality === "high" && areaTones(ctx.spec, ctx.area).family === "grit") {
      const r = rng(ctx.area.w * 13 + 5);
      for (let i = 0; i < 26; i++) {
        const s = new Sprite(ctx.tex.particle.dot);
        s.anchor.set(0.5);
        s.tint = hex(ctx.palette.key);
        s.alpha = 0.06 + r() * 0.16;
        s.scale.set(0.03 + r() * 0.06);
        this.motes.push({ s, x: r(), y: r(), z: 0.2 + r() * 0.8, v: 0.004 + r() * 0.012 });
        this.container.addChild(s);
      }
    }
  }

  update(cam: Camera, w: number, h: number, dt: number): void {
    this.time += dt;
    const { area, view } = this.ctx;
    const k = Math.max((h * OVER) / SCENE_H, 0.2);
    this.base.width = Math.max(w, SCENE_W * k);
    this.base.height = h * OVER;
    if (view !== "side") return;
    const ppt = cam.ppt;
    const spread = h * (OVER - 1);
    const rise = Math.max(0, Math.min(1, cam.y / Math.max(1, area.h)));
    this.base.y = -spread * rise * 0.5;
    const lw = SCENE_W * k;
    for (const l of this.layers) {
      const off = ((((-cam.x * ppt * l.depth) % lw) + lw) % lw) - lw;
      const y = -spread * Math.min(1, rise * (0.6 + l.depth));
      const n = Math.ceil(w / lw) + 1;
      for (const [i, s] of [l.a, l.b].entries()) {
        s.width = lw + 1;
        s.height = h * OVER;
        s.position.set(Math.round(off + i * lw), y);
        s.visible = i < n + 1;
      }
    }
    for (const m of this.motes) {
      const x = (((m.x + this.time * m.v - (cam.x * ppt * m.z * 0.3) / w) % 1) + 1) % 1, y = (((m.y + this.time * m.v * 0.4) % 1) + 1) % 1;
      m.s.position.set(x * w, y * h);
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
    for (const t of this.own) t.destroy(true);
  }
}
