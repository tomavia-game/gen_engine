/**
 * Test helpers for the vehicle system (not part of the public API).
 *
 * `vehicleWorld` extends the core's hand-built open world (openTestWorld) with what
 * vehicles need until the real generator (W1) lands: a lake with water lanes in one
 * lot (boats, hover), a hedge of Low tiles across an open lot (mounts), and optional
 * parked vehicle spawns along the streets. Streets are the test world's grid: 4 tiles
 * wide every 32 tiles, centrelines at 32k + 2.
 */
import { NO_INPUT, OPEN, Tile, type BuiltWorld, type GameSpec, type Spawn } from "@gen/spec";
import { spawnVehicle } from "./api";
import { enterVehicle } from "./player";
import { Game } from "../../game";
import type { Entity } from "../../entity";
import { openTestWorld } from "../core/testworld";
import { openSpec, plain } from "../core/test-helpers";

/** Lot rectangles (inside the roads) used by the extras. */
export const LAKE = { x: 166, y: 166, w: 24, h: 24 };
export const HEDGE_LOT = { x: 134, y: 166, w: 24, h: 24 };
/** x of the hedge line inside HEDGE_LOT. */
export const HEDGE_X = 146;
/** A long straight street: centreline y = 98 (row 96..99), clear from x = 36 to 220. */
export const ROAD_Y = 98;

export interface VehicleWorldOptions {
  /** Parked vehicle spawns: [ref, x, y, dir, owned]. */
  parked?: [string, number, number, number, boolean?][];
  /** Keep the test world's NPC and object spawns (default: none, so streets are empty). */
  spawns?: boolean;
  /** Traffic and pedestrian tier for every district (default 0: no ambient life). */
  ambient?: number;
}

/** A copy of the city fixture (without the fleshing-out systems) with one vehicle of every kind (mount, cart, hover added) and no rules. */
export function cityVehicleSpec(mut?: (s: GameSpec) => void): GameSpec {
  return openSpec("open_saltmarrow", true, (s) => {
    plain(s);
    s.vehicles!.push(
      { id: "test_horse", name: "Horse", kind: "mount", look: { tags: "brown horse" }, speed: 3, handling: 3, toughness: 2, seats: 1, weapon: "", siren: false, traffic: 0, regions: [], price: 0 },
      { id: "test_cart", name: "Cart", kind: "cart", look: { tags: "wooden cart" }, speed: 3, handling: 3, toughness: 3, seats: 2, weapon: "", siren: false, traffic: 0, regions: [], price: 0 },
      { id: "test_hover", name: "Skimmer", kind: "hover", look: { tags: "hover bike" }, speed: 3, handling: 3, toughness: 2, seats: 1, weapon: "", siren: false, traffic: 0, regions: [], price: 0 },
    );
    for (const r of s.regions) r.enemies = [];
    mut?.(s);
  });
}

export function vehicleWorld(spec: GameSpec, seed = 1, o: VehicleWorldOptions = {}): BuiltWorld {
  const w = openTestWorld(spec, seed, { camps: 0 });
  const a = w.areas.open!;
  const N = a.w;
  if (!o.spawns) {
    a.spawns = [];
    for (const l of a.open!.chunkSpawns) l.length = 0;
  }
  for (const d of a.open!.districts) d.traffic = d.peds = o.ambient ?? 0;
  const set = (x: number, y: number, t: number) => (a.tiles[y * N + x] = t);
  // The lake.
  for (let y = LAKE.y; y < LAKE.y + LAKE.h; y++) for (let x = LAKE.x; x < LAKE.x + LAKE.w; x++) set(x, y, Tile.Water);
  // The hedge lot: cleared, with a line of Low tiles across it.
  for (let y = HEDGE_LOT.y; y < HEDGE_LOT.y + HEDGE_LOT.h; y++) for (let x = HEDGE_LOT.x; x < HEDGE_LOT.x + HEDGE_LOT.w; x++) set(x, y, x === HEDGE_X ? Tile.Low : Tile.Empty);
  // Water lanes across the lake.
  const roads = a.open!.roads;
  const n0 = roads.nodes.length;
  roads.nodes.push({ x: LAKE.x + 3, y: LAKE.y + 12 }, { x: LAKE.x + 21, y: LAKE.y + 12 }, { x: LAKE.x + 12, y: LAKE.y + 3 }, { x: LAKE.x + 12, y: LAKE.y + 21 }, { x: LAKE.x + 12, y: LAKE.y + 12 });
  for (const k of [0, 1, 2, 3]) roads.edges.push({ a: n0 + k, b: n0 + 4, kind: "water", w: 6 });
  // Parked spawns.
  for (const [ref, x, y, dir, owned] of o.parked ?? []) {
    const sp: Spawn = { uid: `pv_${a.spawns.length}`, kind: "vehicle", ref, x, y, props: { dir, owned: !!owned } };
    a.spawns.push(sp);
    const cols = Math.ceil(N / OPEN.chunk);
    a.open!.chunkSpawns[Math.floor(y / OPEN.chunk) * cols + Math.floor(x / OPEN.chunk)]!.push(a.spawns.length - 1);
  }
  return w;
}

export function vehicleGame(spec: GameSpec, o: VehicleWorldOptions & { god?: boolean } = {}, seed = 1): Game {
  const g = new Game({ spec, world: vehicleWorld(spec, seed, o), seed, autostart: true });
  if (o.god !== false) g.inject({ godMode: true });
  g.drainEvents();
  return g;
}

/** Remove every ambient entity so a test controls what is around. */
export function clearAmbient(g: Game): void {
  for (const e of g.state.entities as Entity[]) if (e.ai.amb) g.remove(e);
  g.compact();
}

/** Spawn vehicle `ref` at (x, y) heading `dir` and put the player in it at once. */
export function rideAt(g: Game, ref: string, x: number, y: number, dir = 0): Entity {
  const v = spawnVehicle(g, ref, x, y, { dir })!;
  g.player.x = v.x;
  g.player.y = v.y;
  enterVehicle(g, v, true);
  return v;
}

/** Step `seconds` of play with a fixed stick and buttons. */
export function hold(g: Game, seconds: number, moveX: number, moveY: number, buttons = 0, each?: (i: number) => void): void {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) {
    g.step({ ...NO_INPUT, moveX, moveY, buttons });
    each?.(i);
  }
}

/** One step pressing buttons (a press needs a frame without them before). */
export function press(g: Game, buttons: number): void {
  g.step({ ...NO_INPUT, buttons });
  g.step(NO_INPUT);
}

export const vehicles = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "vehicle" && !e.gone);
export const peds = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "ped" && !e.gone);
