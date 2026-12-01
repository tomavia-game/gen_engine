import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Tile, VEHICLE_KINDS, type Area, type BuiltWorld } from "@gen/spec";
import { mockOpenWorld } from "../../../dev/openMock";
import { buildChunk, CUBE_KINDS, roadDecals, type ChunkEnv } from "./chunk";
import { dayLight } from "./daynight";
import { OpenHeights, TC } from "./heights";
import { OrbitCam, angleTo } from "./orbitCam";
import { ChunkStreamer } from "./streamer";
import { dirFrame } from "./vehicles";
import { buildVehicleGeometry } from "./vehicleModel";
import { chooseRenderer, SlowFrameWatch } from "../../player/deps";

const city = mockOpenWorld(OPEN_FIXTURES.open_saltmarrow!, 1);
const vale = mockOpenWorld(OPEN_FIXTURES.open_sundered_vale!, 1);

function env(world: BuiltWorld): ChunkEnv {
  const area = world.areas[world.startArea]!;
  const spec = world === city ? OPEN_FIXTURES.open_saltmarrow! : OPEN_FIXTURES.open_sundered_vale!;
  const defs = (world.blocks ?? []).map((id) => spec.blocks?.find((b) => b.id === id));
  return {
    area,
    heights: new OpenHeights(area, (i) => !!defs[area.open!.block[i]!]?.solid),
    layer: () => 0,
    tileAt: (i) => area.tiles[i]!,
    blockAt: (i) => area.open!.block[i]!,
    blockDef: (b) => defs[b],
    biomeAt: () => area.biome,
    asCube: (d) => CUBE_KINDS.has(d.kind) || d.kind === "station" || d.kind === "built",
  };
}

const finite = (a: Float32Array) => a.every((v) => Number.isFinite(v));

describe("open world heights", () => {
  it("interpolates corners and keeps water below its banks", () => {
    const a: Area = city.areas.open!;
    const h = new OpenHeights(a);
    let checked = 0;
    for (let i = 0; i < a.w * a.h && checked < 50; i++) {
      if (h.cls[i] !== TC.Water) continue;
      const x = i % a.w, y = Math.floor(i / a.w);
      expect(h.waterAt(x, y)).toBeGreaterThan(h.at(x + 0.5, y + 0.5) - 1e-6);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
    // Bilinear between corners.
    expect(h.at(10.5, 10.5)).toBeCloseTo((h.c(10, 10) + h.c(11, 10) + h.c(10, 11) + h.c(11, 11)) / 4, 5);
  });
});

describe("open world chunks", () => {
  it("builds a city chunk with buildings, roads, paint and finite geometry", () => {
    const e = env(city);
    const a = e.area;
    const decals = roadDecals(a.open!.roads);
    expect(decals.some((d) => d.layer === "zebra")).toBe(true);
    const cx = Math.floor(a.anchors.start!.x / 32), cy = Math.floor(a.anchors.start!.y / 32);
    const bs = a.open!.buildings.filter((b) => Math.floor((b.rect.x + b.rect.w / 2) / 32) === cx && Math.floor((b.rect.y + b.rect.h / 2) / 32) === cy);
    const d = buildChunk(e, cx, cy, bs, decals.filter((q) => Math.floor(q.p[0]![0] / 32) === cx && Math.floor(q.p[0]![1] / 32) === cy));
    expect(bs.length).toBeGreaterThan(0);
    expect(d.opaque.count % 3).toBe(0);
    expect(d.opaque.count / 3).toBeGreaterThan(800);
    // Budget: a dense chunk stays well under 20k triangles.
    expect(d.opaque.count / 3).toBeLessThan(20000);
    expect(finite(d.opaque.pos) && finite(d.opaque.nrm) && finite(d.opaque.uv)).toBe(true);
    // Buildings rise above the ground.
    expect(d.box.z1).toBeGreaterThan(d.box.z0 + 4);
  });

  it("builds survival chunks with cube blocks and cards, and reflects edits", () => {
    const e = env(vale);
    const a = e.area;
    let cards = 0, tris = 0;
    for (let cy = 2; cy < 6; cy++) for (let cx = 2; cx < 6; cx++) {
      const d = buildChunk(e, cx, cy, [], []);
      cards += d.cards.length;
      tris += d.opaque.count / 3;
      expect(finite(d.opaque.pos)).toBe(true);
    }
    expect(cards).toBeGreaterThan(20);
    // Mining every block in a chunk removes its cubes and cards.
    const cx = 3, cy = 3;
    const before = buildChunk(e, cx, cy, [], []);
    const mined: ChunkEnv = { ...e, blockAt: () => 0, tileAt: (i) => (a.tiles[i] === Tile.Solid && a.open!.block[i] ? Tile.Empty : a.tiles[i]!) };
    const after = buildChunk(mined, cx, cy, [], []);
    expect(after.cards.length).toBe(0);
    expect(after.opaque.count).toBeLessThanOrEqual(before.opaque.count);
    expect(tris).toBeGreaterThan(0);
  });
});

describe("chunk streaming", () => {
  it("builds nearest first within the budget and drops far chunks", () => {
    const s = new ChunkStreamer(256, 256, 32, 64, 40);
    const p = s.plan(140, 140, 1);
    expect(p.build).toEqual([s.within(140, 140, 0)[0]]);
    for (const i of s.within(140, 140, 64)) s.built(i);
    expect(s.plan(140, 140, 1).build).toEqual([]);
    // Far away: everything held is out of range and released.
    const far = s.plan(10, 10, 0);
    expect(far.drop.length).toBeGreaterThan(0);
    for (const i of far.drop) expect(s.dist(i, 10, 10)).toBeGreaterThan(64 + 32);
  });

  it("rebuilds only dirty chunks", () => {
    const s = new ChunkStreamer(256, 256, 32, 64);
    for (const i of s.within(100, 100, 64)) s.built(i);
    s.markDirty(s.within(100, 100, 0)[0]!);
    expect(s.plan(100, 100, 4).build).toEqual([s.within(100, 100, 0)[0]]);
  });
});

describe("vehicles", () => {
  it("picks directional frames by heading relative to the camera", () => {
    // Camera yaw 0 looks north: heading south comes toward the viewer.
    expect(dirFrame(Math.PI / 2, 0)).toEqual({ i: 0, flip: false });
    expect(dirFrame(0, 0)).toEqual({ i: 2, flip: false });
    expect(dirFrame(Math.PI, 0)).toEqual({ i: 2, flip: true });
    expect(dirFrame(-Math.PI / 2, 0).i).toBe(4);
    expect(dirFrame(Math.PI / 4, 0)).toEqual({ i: 1, flip: false });
    // Turning the camera to look east makes an east-bound car drive away.
    expect(dirFrame(0, Math.PI / 2).i).toBe(4);
  });

  it("has a finite fallback model for every vehicle kind", () => {
    for (const kind of Object.keys(VEHICLE_KINDS)) {
      const g = buildVehicleGeometry(kind, 0x3a6ac8, true, true);
      const p = g.getAttribute("position").array as Float32Array;
      expect(p.length).toBeGreaterThan(0);
      expect(finite(p)).toBe(true);
      g.dispose();
    }
  });
});

describe("day and night", () => {
  it("is bright at noon, dark at night, and the sun rises in the east", () => {
    const noon = dayLight(12, null), night = dayLight(0, null), dawn = dayLight(7, null);
    expect(noon.night).toBe(0);
    expect(night.night).toBe(1);
    expect(noon.keyI).toBeGreaterThan(night.keyI * 3);
    expect(dawn.sun[0]).toBeGreaterThan(0.5);
    expect(dayLight(17.5, null).sun[0]).toBeLessThan(-0.5);
    expect(dayLight(19, null).lamps).toBeGreaterThan(0.5);
    expect(noon.lamps).toBe(0);
  });
});

describe("orbit camera", () => {
  it("reports yaw 0 when north is up and trails a vehicle's heading", () => {
    const c = new OrbitCam();
    c.resize(1280, 720);
    c.snap(50, 50, { x: 0, y: 0, w: 100, h: 100 }, false);
    expect(c.yaw).toBe(0);
    const fwd = new THREE.Vector3();
    c.cam.getWorldDirection(fwd);
    expect(fwd.z).toBeLessThan(0);
    // Driving east: the camera swings round behind the car.
    c.drive = { heading: 0, speed: 14 };
    for (let i = 0; i < 300; i++) c.update(1 / 60, 50 + i * 0.2, 50, 14, 0, { x: 0, y: 0, w: 100, h: 100 }, false);
    expect(Math.abs(angleTo(c.yaw, Math.PI / 2))).toBeLessThan(0.1);
    c.cam.getWorldDirection(fwd);
    expect(fwd.x).toBeGreaterThan(0.5);
    expect(c.pitch).toBeLessThan(45);
  });
});

describe("renderer choice", () => {
  const city3 = OPEN_FIXTURES.open_saltmarrow!;
  it("draws open worlds in 3D on capable devices and 2D otherwise", () => {
    expect(chooseRenderer(city3, { webgl2: true, memoryGB: 8 })).toBe("3d");
    expect(chooseRenderer(city3, { webgl2: false })).toBe("2d");
    expect(chooseRenderer(city3, { webgl2: true, memoryGB: 1 })).toBe("2d");
    const plain = { ...city3, open: undefined, meta: { ...city3.meta, render: "2d" as const } };
    expect(chooseRenderer(plain, { webgl2: true })).toBe("2d");
  });

  it("falls back after 120 slow frames, never on a fast start", () => {
    const slow = new SlowFrameWatch();
    let fired = false;
    for (let i = 0; i < 200; i++) fired = slow.add(40) || fired;
    expect(fired).toBe(true);
    const fast = new SlowFrameWatch();
    let f2 = false;
    for (let i = 0; i < 200; i++) f2 = fast.add(i < 10 ? 500 : 12) || f2;
    expect(f2).toBe(false);
  });
});
