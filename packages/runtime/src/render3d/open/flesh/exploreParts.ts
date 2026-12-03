/**
 * The solid parts of the exploration layer as plain boxes (no three.js here, so it is
 * testable headless): ladders (two rails and rungs), drainpipes (a pipe with brackets),
 * vines (a green mat with leaf clumps), zip lines (two posts and the cable between),
 * roof clutter on walkable roofs, and door frames with a dark door on enterable
 * buildings. World units are tiles; `z` is up; each box is centred on (x, y, z), sized
 * (sx, sy, sz) before `yaw` (about up) and `pitch` (tilt of its x axis up or down).
 */
import type { Building, Climb } from "@gen/spec";

export interface Part {
  x: number; y: number; z: number;
  sx: number; sy: number; sz: number;
  yaw: number;
  pitch: number;
  color: number;
}

const LADDER = 0x8a8f96, PIPE = 0x5d6670, VINE = 0x3f7a35, LEAF = 0x5a9a45, POST = 0x4b4f55, CABLE = 0x22252a;
const VENT = 0x9aa1a8, TANK = 0x7a6a58, FRAME = 0xc9b48a, DOOR = 0x2a2420;

/**
 * Every part, in a fixed order. `top(b)` is the height of building b's roof surface less
 * its deck; `stand(x, y)` the ground under a point.
 */
export function buildExploreParts(buildings: readonly Building[], climbs: readonly Climb[], top: (b: Building) => number, stand: (x: number, y: number) => number): Part[] {
  const out: Part[] = [];
  const add = (p: Omit<Part, "pitch"> & { pitch?: number }) => out.push({ pitch: 0, ...p });
  for (const c of climbs) {
    const b = buildings[c.building];
    if (!b) continue;
    if (c.kind === "zipline") {
      const from = buildings.find((v) => v.walkRoof && c.x >= v.rect.x && c.x < v.rect.x + v.rect.w && c.y >= v.rect.y && c.y < v.rect.y + v.rect.h);
      if (!from) continue;
      const z0 = top(from) + 0.12, z1 = top(b) + 0.12;
      const h0 = 1.7, h1 = 1.1;
      // The start post stands a little behind the start, so a player waiting there (and the
      // first-person eye) is beside the cable, not inside the post.
      const d0 = Math.hypot(c.to.x - c.x, c.to.y - c.y) || 1;
      const sx = c.x - ((c.to.x - c.x) / d0) * 0.45, sy = c.y - ((c.to.y - c.y) / d0) * 0.45;
      add({ x: sx, y: sy, z: z0 + h0 / 2, sx: 0.12, sy: 0.12, sz: h0, yaw: 0, color: POST });
      add({ x: c.to.x, y: c.to.y, z: z1 + h1 / 2, sx: 0.12, sy: 0.12, sz: h1, yaw: 0, color: POST });
      const dx = c.to.x - sx, dy = c.to.y - sy, dz = z1 + h1 - (z0 + h0);
      const flat = Math.hypot(dx, dy);
      const len = Math.hypot(flat, dz);
      // three.js yaw turns +x toward -z (our -y); the cable runs along its x axis.
      add({ x: (sx + c.to.x) / 2, y: (sy + c.to.y) / 2, z: (z0 + h0 + z1 + h1) / 2, sx: len, sy: 0.05, sz: 0.05, yaw: Math.atan2(-dy, dx), pitch: Math.atan2(dz, flat), color: CABLE });
      continue;
    }
    // The wall between the foot (outside) and the top (inside): the ladder stands on it, facing out.
    const nx = Math.sign(Math.round(c.x - c.to.x)), ny = Math.sign(Math.round(c.y - c.to.y));
    const wx = nx > 0 ? b.rect.x + b.rect.w : nx < 0 ? b.rect.x : c.x;
    const wy = ny > 0 ? b.rect.y + b.rect.h : ny < 0 ? b.rect.y : c.y;
    const g = stand(c.x, c.y);
    const t = top(b) + 0.45;
    const h = Math.max(0.5, t - g);
    const off = 0.06;
    const px = wx + nx * off, py = wy + ny * off;
    const yaw = nx !== 0 ? Math.PI / 2 : 0; // across the wall
    if (c.kind === "ladder") {
      for (const side of [-0.28, 0.28]) add({ x: px + (ny !== 0 ? side : 0), y: py + (nx !== 0 ? side : 0), z: g + h / 2, sx: 0.07, sy: 0.07, sz: h, yaw: 0, color: LADDER });
      for (let z = g + 0.3; z < t; z += 0.35) add({ x: px, y: py, z, sx: 0.6, sy: 0.05, sz: 0.05, yaw, color: LADDER });
    } else if (c.kind === "pipe") {
      add({ x: px, y: py, z: g + h / 2, sx: 0.16, sy: 0.16, sz: h, yaw: 0, color: PIPE });
      for (let z = g + 0.8; z < t; z += 1.2) add({ x: px, y: py, z, sx: 0.3, sy: 0.3, sz: 0.06, yaw: 0, color: PIPE });
    } else {
      add({ x: px, y: py, z: g + h / 2, sx: nx !== 0 ? 0.05 : 0.9, sy: ny !== 0 ? 0.05 : 0.9, sz: h, yaw: 0, color: VINE });
      for (let z = g + 0.4, k = 0; z < t; z += 0.55, k++) {
        const s = (k % 2 ? 0.3 : -0.3);
        add({ x: px + nx * 0.06 + (ny !== 0 ? s : 0), y: py + ny * 0.06 + (nx !== 0 ? s : 0), z, sx: 0.3, sy: 0.3, sz: 0.25, yaw: k * 0.7, color: LEAF });
      }
    }
  }
  buildings.forEach((b, k) => {
    if (b.walkRoof) {
      const z = top(b) + 0.12;
      const r = b.rect;
      const n = r.w * r.h >= 20 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        // Deterministic spots in from the parapet.
        const fx = ((k * 37 + i * 53) % 100) / 100, fy = ((k * 61 + i * 29) % 100) / 100;
        const x = r.x + 1 + fx * Math.max(0, r.w - 2), y = r.y + 1 + fy * Math.max(0, r.h - 2);
        if ((k + i) % 3 === 0) add({ x, y, z: z + 0.45, sx: 0.8, sy: 0.8, sz: 0.9, yaw: 0, color: TANK });
        else add({ x, y, z: z + 0.25, sx: 0.9, sy: 0.6, sz: 0.5, yaw: (k % 2) * Math.PI / 2, color: VENT });
      }
    }
    if (b.door && b.interior) {
      // The door cell is the building tile just inside the front point.
      const r = b.rect;
      const fx = b.door.x, fy = b.door.y;
      const nx = fx >= r.x + r.w ? 1 : fx < r.x ? -1 : 0, ny = fy >= r.y + r.h ? 1 : fy < r.y ? -1 : 0;
      const wx = nx > 0 ? r.x + r.w : nx < 0 ? r.x : fx;
      const wy = ny > 0 ? r.y + r.h : ny < 0 ? r.y : fy;
      const g = stand(fx, fy);
      const px = wx + nx * 0.04, py = wy + ny * 0.04;
      const along = (d: number) => ({ x: px + (ny !== 0 ? d : 0), y: py + (nx !== 0 ? d : 0) });
      const thin = (w: number) => ({ sx: nx !== 0 ? 0.08 : w, sy: ny !== 0 ? 0.08 : w });
      add({ ...along(0), z: g + 0.85, ...thin(0.9), sz: 1.7, yaw: 0, color: DOOR });
      for (const d of [-0.5, 0.5]) add({ ...along(d), z: g + 0.9, ...thin(0.12), sz: 1.8, yaw: 0, color: FRAME });
      add({ ...along(0), z: g + 1.84, ...thin(1.12), sz: 0.12, yaw: 0, color: FRAME });
    }
  });
  return out;
}
