/**
 * The 2D renderer's open-world scene (docs/OPENWORLD.md, "2D fallback (R2)"):
 * top-down and north-up, chunk render textures for everything flat (chunks.ts,
 * paint.ts), upright props streamed per chunk (props.ts), vehicles rotated by
 * heading (vehicles.ts), night from the clock (daynight.ts), and door mats, secret
 * glints and side-job signs (marks.ts, G2). Renderer2D builds
 * this instead of the regional top-view terrain when an area has `open`.
 */
import { Container } from "pixi.js";
import { Flag, type Area, type BuiltWorld, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import type { Camera } from "../camera";
import type { DecorBuild } from "../decor";
import type { SceneCtx, ViewRect } from "../context";
import type { LightLayer } from "../lighting";
import type { TerrainLight } from "../terrain/side";
import { ChunkCache, type ChunkStats } from "./chunks";
import { applyEdits, classifyArea, roadMarkings, type OpenGrid } from "./classify";
import { clockPreset, nightness } from "./daynight";
import { MarkLayer } from "./marks";
import { FleshLayer } from "./flesh2d/layer";
import type { FleshFx } from "./flesh2d/events";
import { PropLayer } from "./props";
import { VehicleLayer } from "./vehicles";

export interface OpenScene {
  /** Chunk sprites, under everything else. */
  ground: Container;
  /** Always empty: the scene adds its own lights in frame(), lamps only after dark. */
  lights: TerrainLight[];
  update(t: number, view: ViewRect): void;
  /** Per frame, after entities sync: edits, vehicles, clock lighting. */
  frame(state: SimState, alpha: number, dt: number, cam: Camera, lights: LightLayer, events?: readonly SimEvent[]): void;
  breakAt(x: number, y: number): void;
  destroy(): void;
  readonly stats: ChunkStats & { props: number; vehicles: number };
}

/** Texture pixels per tile of chunk textures: sharp enough on a phone, small enough to keep a dozen resident. */
export const CHUNK_PPT = { high: 32, low: 20 } as const;
/** Resident chunk textures (each 1024 px square on high quality). */
export const CHUNK_CAP = { high: 16, low: 9 } as const;

const NO_EVENTS: readonly SimEvent[] = [];

export function buildOpenScene(ctx: SceneCtx, world: Pick<BuiltWorld, "blocks">, layer: Container, flesh?: { fx: FleshFx; overlay: Container }): OpenScene {
  const area = ctx.area;
  const grid: OpenGrid = classifyArea(area, world, ctx.spec);
  const blockIds = world.blocks ?? [""];
  const q = ctx.quality;
  const chunks = new ChunkCache({ ctx, area, grid, markings: roadMarkings(area), ppt: CHUNK_PPT[q], blockIds }, CHUNK_CAP[q], q === "low" ? 4 : 6);
  const props = new PropLayer(ctx, area, grid, blockIds, layer);
  const vehicles = new VehicleLayer(ctx.spec, ctx.lib, ctx.tex, layer);
  const marks = new MarkLayer(area, layer);
  const fl = new FleshLayer(ctx, layer, flesh?.overlay ?? layer);
  const applied = new Map<number, number>();
  let editRev = -1;
  let first = true;
  let player: { x: number; y: number } | null = null;
  let zoom = 1;

  return {
    ground: chunks.container,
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
      vehicles.sync(state.entities, state.tick, alpha, dt, night, cam, lights);
      marks.sync(state, (state.tick + alpha) / 60);
      fl.frame(state, events, dt, flesh?.fx ?? null);
      // Lamps and windows glow after dark; torches and glowing ore always do.
      for (const l of props.lights) lights.add(cam, l.x, l.y, l.r, l.color, 0.12 + 0.88 * night, 0, 0.9);
      if (night > 0.1) for (const l of props.windows) lights.add(cam, l.x, l.y, l.r, l.color, 0.75 * night, 0, 0.6);
      // Pull the camera back with speed so a driver sees the road ahead.
      const v = o?.vehicle;
      const want = v && v.maxSpeed > 0 ? 1 + 0.45 * Math.min(1, v.speed / v.maxSpeed) : 1;
      zoom += (want - zoom) * Math.min(1, dt * 1.5);
      cam.setZoom(Math.round(zoom * 200) / 200);
    },
    breakAt() {
      // Breakable cells of open worlds change through edits, which rebuild their chunk.
    },
    destroy() {
      vehicles.clear();
      marks.destroy();
      fl.destroy();
      props.destroy();
      chunks.destroy();
    },
    get stats() {
      return { ...chunks.stats, props: props.count, vehicles: vehicles.count };
    },
  };
}

/** Slot keys an open area needs beyond the regional ones: road, sidewalk, facade and roof textures, blocks, vehicles, pedestrians, POIs. */
/** No regional decor build for an open area: its decor streams per chunk with the props. */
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
  for (const w of ["car", "heavy", "bike"]) k.add(`vehicle:_wreck_${w}`);
  for (const p of spec.peds ?? []) k.add(`ped:${p.id}`);
  for (const p of o.pois) k.add(`poi:${p.kind}:${o.districts.find((d) => d.regionId === p.district)?.biome ?? area.biome}`);
  return k;
}

export { mockOpenWorld, mockOpenState, mockOpenView, mockClock } from "./mock";
