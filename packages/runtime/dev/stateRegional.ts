/**
 * Regional state harness (scripts/state-regional-flow.mjs): a regional game bundle (scripts/build-games.ts,
 * art resolved from the library) on the real sim and the real 2D renderer, with three entities of the
 * game's own drawn in a row above the player: an enemy, a chest and a door, copied from the real
 * entities of the area (their refs, sizes and variants) and put where the camera sees them.
 *
 * The states are set on the state's way to the renderer (never in the sim), as dev/wreck.ts does for a
 * vehicle: an enemy unhurt (`idle`, no hurt time) or just hit (`hurt`, hurt time 1 tick: the hurt flash),
 * a chest and a door shut (`idle`) or open (`open`: the art's open frame, else the drawn stand-in of
 * assets/stateLook.ts, a door narrowed ajar to its hinge, a chest lit inside). Every other entity but the
 * player is left out and the sim does not step (`freeze`), so the crops change with the target only.
 *
 *   game=<bundle name under dist/games/>  area=<area id>  quality=low|high
 * window.__state = { set(target, state), hide(target, on), run(n), screen(target), grab(box, n, gap), info(target), standIn(on) }
 * `standIn(true)` draws the door from its art without the open frame (patching this page's entity layer
 * only), so the drawn stand-in (ajar to its hinge) is what the open state shows.
 */
import { NO_INPUT, type BuiltWorld, type EntityView, type GameSpec, type ResolvedAssets, type SimState } from "@gen/spec";
import { Renderer2D } from "../src/render2d/Renderer2D";
import { resolveCreateSim } from "../src/player/deps";

type Target = "enemy" | "chest" | "door";
type Look = "calm" | "hurt" | "closed" | "open";

declare global {
  interface Window {
    __ready?: boolean;
    __error?: string;
    __state?: {
      set(t: Target, s: Look): void;
      hide(t: Target | null): void;
      run(n: number): void;
      screen(t: Target): { x: number; y: number; ppt: number; w: number; h: number; tw: number; th: number };
      grab(box: { x: number; y: number; w: number; h: number }, n?: number, gap?: number): { w: number; h: number; data: string };
      info(t: Target): Record<string, unknown>;
      snap(width: number): string;
      standIn(on: boolean): void;
    };
  }
}

const q = new URLSearchParams(location.search);
const IDS: Record<Target, number> = { enemy: 900001, chest: 900002, door: 900003 };

async function main(): Promise<void> {
  const name = q.get("game") ?? "top_lanternfox";
  const bundle = (await (await fetch(`./dist/games/${name}.json`)).json()) as { spec: GameSpec; world: BuiltWorld; assets: ResolvedAssets };
  const { spec, world } = bundle;
  const areaId = q.get("area") ?? world.startArea;
  world.startArea = areaId;
  const area = world.areas[areaId]!;
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const r = new Renderer2D();
  await r.init({ canvas, spec, world, assets: bundle.assets, quality: (q.get("quality") as "high" | "low") ?? "low" });
  r.resize(canvas.clientWidth, canvas.clientHeight, 1);
  const sim = resolveCreateSim()!({ spec, world, seed: spec.meta.seed ?? 1, autostart: true });
  sim.inject({ godMode: true });
  for (let i = 0; i < 30; i++) {
    sim.step(NO_INPUT);
    r.frame(sim.state, sim.drainEvents(), 1, 1 / 60);
  }
  const s0 = sim.state;
  const pe = s0.entities.find((e) => e.id === s0.player.entity)!;
  // The game's own entities: the first enemy, chest and door of the area as the sim spawned them.
  const real: Record<Target, EntityView | undefined> = {
    enemy: s0.entities.find((e) => e.kind === "enemy"),
    chest: s0.entities.find((e) => e.kind === "object" && /chest/.test(`${e.ref} ${e.variant}`)),
    door: s0.entities.find((e) => e.kind === "object" && /door|gate/.test(`${e.ref} ${e.variant}`)),
  };
  for (const t of Object.keys(real) as Target[]) if (!real[t]) throw new Error(`no ${t} in ${name}/${areaId}`);
  // In a row above the player on the room's floor, three tiles apart (top view: the camera centres on the player).
  const side = area.view === "side";
  const at: Record<Target, { x: number; y: number }> = {
    enemy: { x: pe.x - 3.2, y: pe.y - (side ? 0 : 2.4) },
    chest: { x: pe.x + (side ? 3.2 : 0), y: pe.y - (side ? 0 : 2.4) },
    door: { x: pe.x + (side ? 6.4 : 3.2), y: pe.y - (side ? 0 : 2.4) },
  };
  const look: Record<Target, Look> = { enemy: "calm", chest: "closed", door: "closed" };
  let hidden: Target | null = null;
  let extra = 0;
  const fake = (t: Target): EntityView => {
    const e = real[t]!;
    const l = look[t];
    const anim = l === "hurt" ? "hurt" : l === "open" ? "open" : "idle";
    return { ...e, id: IDS[t], x: at[t].x, y: at[t].y, vx: 0, vy: 0, anim, animT: 0, hurtT: l === "hurt" ? 1 : -1, flags: 0, telegraphs: [], facing: 1, hp: e.maxHp, z: 0 };
  };
  const state = (): SimState => {
    const s = sim.state;
    const ents = s.entities.filter((e) => e.id === s.player.entity);
    for (const t of ["enemy", "chest", "door"] as Target[]) if (t !== hidden) ents.push(fake(t));
    return { ...s, tick: s.tick + extra, entities: ents };
  };
  // Frozen: the sim does not step; the tick still moves so the renderer's clock runs on.
  const frame = () => {
    extra++;
    r.frame(state(), [], 1, 1 / 60);
  };
  const copy = (box: { x: number; y: number; w: number; h: number }): Uint8ClampedArray => {
    const cv = document.createElement("canvas");
    cv.width = box.w;
    cv.height = box.h;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
    return g.getImageData(0, 0, box.w, box.h).data;
  };
  const b64 = (u: Uint8Array | Uint8ClampedArray): string => {
    let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const layer = (r as unknown as { entities: { gfx: Map<number, { body: { scale: { x: number; y: number } }; sprite: { texture: { uid: number; frame: { x: number; y: number; width: number; height: number } } }; flash: { visible: boolean; alpha: number } }> } }).entities;
  const vl = layer as unknown as { visualFor(e: EntityView): { frames: Record<string, unknown> } };
  const visualFor = vl.visualFor;
  window.__state = {
    standIn(on) {
      vl.visualFor = !on ? visualFor : function (this: unknown, e: EntityView) {
        const v = visualFor.call(this, e);
        if (e.id !== IDS.door) return v;
        const { open: _open, ...frames } = v.frames;
        return { ...v, frames };
      };
      // The layer keeps the visual it took; drop the door's so the next frame asks again.
      const g = (layer.gfx as unknown as Map<number, { visual: unknown }>).get(IDS.door);
      if (g) g.visual = null;
    },
    set(t, s) {
      look[t] = s;
    },
    hide(t) {
      hidden = t;
    },
    run(n) {
      for (let i = 0; i < n; i++) frame();
    },
    screen(t) {
      const p = r.worldToScreen(at[t].x, at[t].y);
      const ppt = r.stats.ppt;
      const e = real[t]!;
      return { x: p.x, y: p.y, ppt, w: canvas.width, h: canvas.height, tw: e.w, th: e.h };
    },
    grab(box, n = 1, gap = 1) {
      const acc = new Float32Array(box.w * box.h * 4);
      for (let k = 0; k < n; k++) {
        for (let i = 0; i < gap; i++) frame();
        const d = copy(box);
        for (let i = 0; i < d.length; i++) acc[i] += d[i]!;
      }
      const out = new Uint8Array(acc.length);
      for (let i = 0; i < acc.length; i++) out[i] = Math.round(acc[i]! / n);
      return { w: box.w, h: box.h, data: b64(out) };
    },
    // What the entity layer drew for the target: the frame (an "open" frame of the art or the base
    // picture), the body's width scale (a door ajar narrows), the hurt flash.
    info(t) {
      const g = layer.gfx.get(IDS[t]);
      const e = real[t]!;
      return { ref: e.ref, variant: e.variant, kind: e.kind, look: look[t], frame: g ? `${g.sprite.texture.uid}:${g.sprite.texture.frame.x},${g.sprite.texture.frame.y}` : null, bodyX: g ? +Math.abs(g.body.scale.x).toFixed(3) : null, flash: g ? (g.flash.visible ? +g.flash.alpha.toFixed(2) : 0) : null };
    },
    snap(width) {
      frame();
      const cv = document.createElement("canvas");
      cv.width = width;
      cv.height = Math.round((canvas.height * width) / canvas.width);
      cv.getContext("2d")!.drawImage(canvas, 0, 0, cv.width, cv.height);
      return cv.toDataURL("image/webp", 0.8);
    },
  };
  for (let i = 0; i < 60; i++) frame();
  window.__ready = true;
}

main().catch((e: unknown) => {
  console.error(e);
  window.__error = String((e as Error)?.stack ?? e);
});
