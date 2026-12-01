import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LIGHTING } from "@gen/spec";
import { PALETTES } from "@gen/design";
import { Cam3 } from "./camera";
import { Lighting, preset3 } from "./lighting";

describe("3D camera", () => {
  it("keeps a fixed heading: always due south of the focus, looking north", () => {
    const c = new Cam3();
    c.resize(1280, 720);
    const b = { x: 0, y: 0, w: 200, h: 200 };
    c.snap(100, 100, b, false);
    for (let i = 0; i < 120; i++) c.update(1 / 60, 100 + i * 0.1, 100 - i * 0.05, 6, -3, b, false);
    expect(c.cam.position.x).toBeCloseTo(c.fx, 5);
    expect(c.cam.position.z).toBeGreaterThan(c.fy);
    const fwd = new THREE.Vector3();
    c.cam.getWorldDirection(fwd);
    expect(Math.abs(fwd.x)).toBeLessThan(1e-6);
    expect(fwd.z).toBeLessThan(0);
  });

  it("looks ahead in the movement direction", () => {
    const c = new Cam3();
    c.resize(1280, 720);
    const b = { x: 0, y: 0, w: 200, h: 200 };
    c.snap(100, 100, b, false);
    for (let i = 0; i < 240; i++) c.update(1 / 60, 100, 100, 7, 0, b, false);
    expect(c.fx).toBeGreaterThan(100.8);
  });

  it("stays inside a locked room and centres on rooms smaller than the view", () => {
    const c = new Cam3();
    c.resize(1280, 720);
    const room = { x: 10, y: 10, w: 60, h: 40 };
    for (const [px, py] of [[10, 10], [70, 50], [12, 48]] as const) {
      c.snap(px, py, room, true);
      expect(c.fx).toBeGreaterThanOrEqual(room.x);
      expect(c.fx).toBeLessThanOrEqual(room.x + room.w);
      expect(c.fy).toBeGreaterThanOrEqual(room.y);
      expect(c.fy).toBeLessThanOrEqual(room.y + room.h);
    }
    const small = { x: 0, y: 0, w: 8, h: 6 };
    c.snap(1, 1, small, true);
    expect(c.fx).toBeCloseTo(4);
    expect(c.fy).toBeCloseTo(3);
  });
});

describe("3D lighting", () => {
  it("has a preset for every LIGHTING id, darkest for dark", () => {
    for (const id of Object.keys(LIGHTING)) expect(preset3(id).ambient).toBeGreaterThan(0);
    expect(preset3("dark").ambient).toBeLessThan(preset3("night").ambient);
    expect(preset3("dark").lantern).toBeGreaterThan(0);
    expect(preset3("day").lantern).toBe(0);
  });

  it("keeps a fixed pool of point lights whatever the number of requests", () => {
    const l = new Lighting(PALETTES[0]!, "night", "high");
    const pool = () => l.group.children.filter((o) => (o as THREE.PointLight).isPointLight).length;
    const n = pool();
    l.begin(1 / 60);
    for (let i = 0; i < 40; i++) l.add({ x: i, y: 0, h: 1, r: 4, color: 0xffaa66, i: 1, prio: i === 7 ? 10 : 1 });
    l.end(0, 0);
    expect(pool()).toBe(n);
    // The highest-priority request always gets a slot.
    const lit = l.group.children.filter((o) => (o as THREE.PointLight).isPointLight && o.visible).map((o) => o.position.x);
    expect(lit).toContain(7);
    l.dispose();
  });
});
