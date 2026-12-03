/**
 * G2: what the 2D fallback marks in the world for the systems of docs/FLESHOUT.md, so a
 * player without WebGL still sees where to go: a door mat in front of every building that
 * can be entered (X1), a glint on every secret not yet found (X1, hidden once found, as
 * the 3D layer does), and a sign at each side job's place (C1, from the sim's map markers).
 * Creatures (V1) are drawn by the entity layer like any other entity (render2d/entities.ts).
 *
 * Plain vector shapes, no textures: cheap enough to keep every door of a city resident.
 */
import { Container, Graphics } from "pixi.js";
import type { Area, SimState } from "@gen/spec";
import { T } from "../context";

/** Ground decals sit under every upright prop and entity of the y-sorted layer. */
const GROUND_Z = -1e7;

export class MarkLayer {
  private readonly doors = new Graphics();
  private readonly glints = new Map<string, Graphics>();
  private readonly jobs = new Graphics();
  private jobKey = "";

  constructor(private readonly area: Area, layer: Container) {
    const open = area.open;
    this.doors.zIndex = GROUND_Z;
    this.jobs.zIndex = GROUND_Z + 1;
    layer.addChild(this.doors, this.jobs);
    if (!open) return;
    for (const b of open.buildings) {
      if (!b.door || !b.interior) continue;
      const x = b.door.x * T, y = b.door.y * T;
      this.doors.roundRect(x + T * 0.18, y + T * 0.3, T * 0.64, T * 0.4, T * 0.08).fill({ color: 0x6b4426, alpha: 0.9 }).stroke({ width: 3, color: 0xffd58a, alpha: 0.9 });
    }
    for (const s of open.secrets ?? []) {
      if (s.area !== area.id) continue;
      const g = new Graphics();
      // A four-point glint.
      const r = T * 0.32, w = T * 0.08;
      g.poly([0, -r, w, -w, r, 0, w, w, 0, r, -w, w, -r, 0, -w, -w]).fill({ color: 0xfff3b0 });
      g.circle(0, 0, T * 0.12).fill({ color: 0xffffff, alpha: 0.9 });
      g.position.set((s.x + 0.5) * T, (s.y + 0.5) * T);
      g.zIndex = (s.y + 0.5) * T;
      layer.addChild(g);
      this.glints.set(s.id, g);
    }
  }

  get count(): number {
    return this.glints.size;
  }

  sync(state: SimState, t: number): void {
    const o = state.open;
    const found = new Set(o?.explore?.foundIds ?? []);
    let i = 0;
    for (const [id, g] of this.glints) {
      g.visible = !found.has(id);
      if (!g.visible) continue;
      const k = 0.5 + 0.5 * Math.sin(t * 3 + i++ * 1.7);
      g.alpha = 0.45 + 0.55 * k;
      g.scale.set(0.8 + 0.3 * k);
    }
    const jobs = (o?.markers ?? []).filter((m) => m.icon === "job" && m.area === this.area.id);
    const key = jobs.map((m) => `${m.x},${m.y}`).join("|");
    if (key === this.jobKey) return;
    this.jobKey = key;
    this.jobs.clear();
    for (const m of jobs) {
      const x = (m.x + 0.5) * T, y = (m.y + 0.5) * T;
      this.jobs.circle(x, y, T * 0.42).fill({ color: 0xea580c, alpha: 0.35 });
      this.jobs.rect(x - T * 0.04, y - T * 0.1, T * 0.08, T * 0.5).fill({ color: 0x3b2a1a });
      this.jobs.roundRect(x - T * 0.3, y - T * 0.42, T * 0.6, T * 0.34, T * 0.06).fill({ color: 0xea580c }).stroke({ width: 3, color: 0xffffff });
    }
  }

  destroy(): void {
    for (const g of this.glints.values()) g.destroy();
    this.glints.clear();
    this.doors.destroy();
    this.jobs.destroy();
  }
}
