import { Container } from "pixi.js";
import { Container as PixiContainer } from "pixi.js";
import { DRAWN_FX, Flag, slot, type Area, type BuiltWorld, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import type { Camera } from "../camera";
import type { DecorBuild } from "../decor";
import type { SceneCtx, ViewRect } from "../context";
import type { LightLayer } from "../lighting";
import type { TerrainLight } from "../terrain/side";
import { drawnStreets } from "../../drawn/streets";
import { skyAt, skyMask } from "../../assets/skyFloor";
import { ChunkCache, type ChunkStats } from "./chunks";
import { applyEdits, classifyArea, roadMarkings, type OpenGrid } from "./classify";
import { clockPreset, nightness } from "./daynight";
import { MarkLayer } from "./marks";
import { FleshLayer } from "./flesh2d/layer";
import type { FleshFx } from "./flesh2d/events";
import { PropLayer } from "./props";
import { ScarPatches } from "./scars";
import type { OpenScars } from "../../scars/open";
import { VehicleLayer } from "./vehicles";
import { VehFxLayer, vehEvent, type VehEmitters } from "./vehfx";

export type OpenFx = FleshFx & VehEmitters & {
  claimExplosion: ((ev: Extract<SimEvent, { t: "explosion" }>) => boolean) | null;
  noWater?: ((x: number, y: number) => boolean) | null;
};

export interface OpenScene {
  ground: Container;
  lights: TerrainLight[];
  update(t: number, view: ViewRect): void;
  frame(state: SimState, alpha: number, dt: number, cam: Camera, lights: LightLayer, events?: readonly SimEvent[]): void;
  breakAt(x: number, y: number): void;
  vehiclePose(id: number): { x: number; y: number; dir: number } | null;
  destroy(): void;
  readonly stats: ChunkStats & { props: number; vehicles: number; scorch: number; skid: number; debris: number };
}

export const CHUNK_PPT = { high: 32, low: 20 } as const;
export const CHUNK_CAP = { high: 16, low: 9 } as const;

const NO_EVENTS: readonly SimEvent[] = [];

export function buildOpenScene(ctx: SceneCtx, world: Pick<BuiltWorld, "blocks">, layer: Container, flesh?: { fx: OpenFx; overlay: Container }, scars?: OpenScars): OpenScene {
  const area = ctx.area;
  const grid: OpenGrid = classifyArea(area, world, ctx.spec);
  const blockIds = world.blocks ?? [""];
  const q = ctx.quality;
  const streets = drawnStreets(ctx);
  const chunks = new ChunkCache({ ctx, area, grid, markings: roadMarkings(area), ppt: CHUNK_PPT[q], blockIds, streets, scars: scars ? new ScarPatches(scars) : null }, CHUNK_CAP[q], q === "low" ? 4 : 6);
  const props = new PropLayer(ctx, area, grid, blockIds, layer, scars);
  const vfx = flesh ? new VehFxLayer(ctx.lib, flesh.fx, ctx.tex.particle.shard, q) : null;
  const ground = new PixiContainer();
  ground.addChild(chunks.container);
  if (vfx) {
    ground.addChild(vfx.ground);
    layer.addChild(vfx.over);
  }
  const vehicles = new VehicleLayer(ctx.spec, ctx.lib, ctx.tex, layer, vfx, q);
  if (streets) vehicles.drawn = streets.cars;
  const vinfo = (id: number | undefined, x?: number, y?: number) => vehicles.info(id, x, y);
  if (flesh && vfx) flesh.fx.claimExplosion = (ev) => vehEvent(vfx, ev, vinfo, vfx.claims, q) !== 0;
  const sky = skyMask(area);
  if (flesh && sky) flesh.fx.noWater = (x, y) => skyAt(sky, area, x, y);
  if (sky) vehicles.sky = (x, y) => skyAt(sky, area, x, y);
  const marks = new MarkLayer(area, layer);
  const fl = new FleshLayer(ctx, layer, flesh?.overlay ?? layer);
  const applied = new Map<number, number>();
  let editRev = -1;
  let first = true;
  let player: { x: number; y: number } | null = null;
  let zoom = 1;

  return {
    ground,
    lights: [],
    update(t, view) {
      chunks.update(view, first);
      first = false;
      props.update(t, view, player);
    },
    frame(state, alpha, dt, cam, lights, events = NO_EVENTS) {
      const o = state.open;
      if (state.areaId && state.areaId !== area.id) return;
      if (o && o.edits.rev !== editRev) {
        editRev = o.edits.rev;
        const dirty = applyEdits(area, grid, o.edits.cells, applied);
        if (dirty.size) {
          chunks.invalidate(dirty);
          props.invalidate(dirty);
        }
      }
      const night = o ? nightness(o.clock) : 0;
      if (o) lights.setPreset(clockPreset(o.clock, ctx.palette));
      const pe = state.entities.find((e) => e.id === state.player.entity);
      player = pe && !(pe.flags & Flag.Driving) ? { x: pe.x, y: pe.y } : null;
      if (vfx) for (const ev of events) if (ev.t !== "explosion") vehEvent(vfx, ev, vinfo, vfx.claims, q);
      vehicles.sync(state.entities, state.tick, alpha, dt, night, cam, lights);
      vfx?.update(dt);
      marks.sync(state, (state.tick + alpha) / 60);
      fl.frame(state, events, dt, flesh?.fx ?? null);
      for (const l of props.lights) lights.add(cam, l.x, l.y, l.r, l.color, 0.12 + 0.88 * night, 0, 0.9);
      if (night > 0.1) for (const l of props.windows) lights.add(cam, l.x, l.y, l.r, l.color, 0.75 * night, 0, 0.6);
      const v = o?.vehicle;
      const want = v && v.maxSpeed > 0 ? 1 + 0.45 * Math.min(1, v.speed / v.maxSpeed) : 1;
      zoom += (want - zoom) * Math.min(1, dt * 1.5);
      cam.setZoom(Math.round(zoom * 200) / 200);
    },
    vehiclePose: (id) => vehicles.pose(id),
    breakAt() {
    },
    destroy() {
      if (flesh && flesh.fx.claimExplosion) flesh.fx.claimExplosion = null;
      if (flesh && sky) flesh.fx.noWater = null;
      vehicles.clear();
      vfx?.destroy();
      marks.destroy();
      fl.destroy();
      props.destroy();
      chunks.destroy();
    },
    get stats() {
      return { ...chunks.stats, props: props.count, vehicles: vehicles.count, ...(vfx ? vfx.stats : { scorch: 0, skid: 0, debris: 0 }) };
    },
  };
}

export function emptyDecor(): DecorBuild {
  return {
    far: new Container(), back: new Container(), mid: new Container(), front: new Container(), sorted: [], items: [], lights: [],
    update() {},
    destroy() {},
  };
}

export function openSlotKeys(spec: GameSpec, area: Area): Set<string> {
  const k = new Set<string>();
  const o = area.open;
  if (!o) return k;
  const biomes = new Set(o.districts.map((d) => d.biome));
  for (const b of biomes) {
    for (const part of ["ground", "floor", "path", "wall", "road", "sidewalk", "plaza", "marking"]) k.add(`terrain:${b}:${part}`);
    for (const c of ["tall", "bush", "rock", "light", "small", "structure"]) k.add(`prop:${b}:${c}`);
  }
  for (const b of o.buildings) {
    k.add(b.facade);
    k.add(b.roof);
  }
  for (const b of spec.blocks ?? []) k.add(`block:${b.id}`);
  for (const v of spec.vehicles ?? []) k.add(`vehicle:${v.id}`);
  for (const w of ["car", "heavy", "bike", "boat", "cart", "hover"]) k.add(`vehicle:_wreck_${w}`);
  for (const v of spec.vehicles ?? []) k.add(`vehicle:${v.id}#wreck`);
  for (const f of DRAWN_FX.open) k.add(slot.fx(f));
  for (const p of spec.peds ?? []) k.add(`ped:${p.id}`);
  for (const p of o.pois) k.add(`poi:${p.kind}:${o.districts.find((d) => d.regionId === p.district)?.biome ?? area.biome}`);
  return k;
}

export { mockOpenWorld, mockOpenState, mockOpenView, mockClock } from "./mock";
