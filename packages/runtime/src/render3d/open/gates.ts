/**
 * Barriers with one crossing: the gates W1 puts where a sealed district meets
 * its neighbours (packages/worldgen/README.md, "Crossings"). A lifting bridge
 * (a gate door over water) shows its two leaves raised with hazard stripes,
 * open water in the gap and red lamps blinking on its posts; a locked door
 * keeps its card; a seal wall keeps its blocks. Every locked crossing carries
 * a padlock beacon high above it, so it reads from across the district, and a
 * pulsing light on the ground at night. Opened, the leaves come down into a
 * deck, the gap is road again and the beacon goes out.
 *
 * Plain data (`gatePlan.ts`, shared with the HUD's map) is tested in Node; `Gates3` draws it.
 */
import * as THREE from "three";
import type { Area, Block, EntityView } from "@gen/spec";
import { doorOpen, planGates, type GatePlan } from "./gatePlan";
import type { GlowBatch } from "./glows";
import type { OpenHeights } from "./heights";

/** Height of the beacon above the ground, tiles: above two-storey roofs, below the towers. */
const BEACON_H = 4.2;

function lockCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.fillStyle = "#1b1410";
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = "#ffb020";
  g.stroke();
  // Padlock: shackle and body.
  g.lineWidth = 11;
  g.strokeStyle = "#ffd36a";
  g.beginPath();
  g.arc(64, 54, 18, Math.PI, 0);
  g.lineTo(82, 64);
  g.moveTo(46, 54);
  g.lineTo(46, 64);
  g.stroke();
  g.fillStyle = "#ffd36a";
  g.fillRect(36, 62, 56, 38);
  g.fillStyle = "#1b1410";
  g.beginPath();
  g.arc(64, 78, 6, 0, Math.PI * 2);
  g.fill();
  g.fillRect(61, 80, 6, 12);
  return c;
}

function leafCanvas(): HTMLCanvasElement {
  // Steel deck plates with a band of hazard stripes at the free end (u along the leaf, 0 at the hinge).
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#59606a";
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = "#454b54";
  g.lineWidth = 2;
  for (let x = 0; x < 128; x += 16) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 64);
    g.stroke();
  }
  // Stripes across the last quarter.
  g.save();
  g.beginPath();
  g.rect(96, 0, 32, 64);
  g.clip();
  for (let k = 0; k < 12; k++) {
    g.fillStyle = k % 2 ? "#f2efe6" : "#d8342c";
    g.beginPath();
    g.moveTo(96 + k * 12 - 64, 64);
    g.lineTo(96 + k * 12 - 52, 64);
    g.lineTo(96 + k * 12 + 12, 0);
    g.lineTo(96 + k * 12, 0);
    g.closePath();
    g.fill();
  }
  g.restore();
  return c;
}

interface Live {
  plan: GatePlan;
  open: boolean;
  /** Raised amount of bridge leaves, 1 up .. 0 down. */
  lift: number;
  beacon: THREE.Sprite;
  leaves: THREE.Mesh[];
  /** Ground height at the gate. */
  z: number;
}

export class Gates3 {
  readonly group = new THREE.Group();
  readonly plans: GatePlan[];
  private live: Live[] = [];
  private lockTex: THREE.CanvasTexture;
  private leafTex: THREE.CanvasTexture;
  private leafMat: THREE.MeshLambertMaterial;
  private beaconMat: THREE.SpriteMaterial;
  private time = 0;

  constructor(area: Area, blockDef: (b: number) => Block | undefined, private heights: OpenHeights, private glows: GlowBatch) {
    this.plans = planGates(area, blockDef);
    this.lockTex = new THREE.CanvasTexture(lockCanvas());
    this.lockTex.colorSpace = THREE.SRGBColorSpace;
    this.leafTex = new THREE.CanvasTexture(leafCanvas());
    this.leafTex.colorSpace = THREE.SRGBColorSpace;
    this.leafMat = new THREE.MeshLambertMaterial({ map: this.leafTex });
    this.beaconMat = new THREE.SpriteMaterial({ map: this.lockTex, transparent: true, depthTest: false, depthWrite: false, fog: false });
    for (const p of this.plans) {
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      const z = heights.at(cx, cy);
      const beacon = new THREE.Sprite(this.beaconMat);
      beacon.scale.set(1.8, 1.8, 1);
      beacon.position.set(cx, z + BEACON_H, cy);
      beacon.renderOrder = 5;
      this.group.add(beacon);
      const leaves: THREE.Mesh[] = [];
      if (p.kind === "bridge") {
        // Two leaves, each half the depth, hinged at the two ends of the crossing.
        const depth = p.axis === "x" ? p.w : p.h, span = p.axis === "x" ? p.h : p.w;
        const geo = new THREE.BoxGeometry(depth / 2, 0.22, span - 0.1);
        geo.translate(depth / 4, 0, 0);
        for (const side of [0, 1]) {
          const m = new THREE.Mesh(geo, this.leafMat);
          // Hinge at the near end; the leaf points across the gap.
          const hx = p.axis === "x" ? (side ? p.x + p.w : p.x) : cx;
          const hy = p.axis === "x" ? cy : side ? p.y + p.h : p.y;
          m.position.set(hx, z + 0.05, hy);
          // Box length runs along +x; turn it to point into the gap.
          m.rotation.order = "YZX";
          m.rotation.y = p.axis === "x" ? (side ? Math.PI : 0) : side ? Math.PI / 2 : -Math.PI / 2;
          m.castShadow = true;
          leaves.push(m);
          this.group.add(m);
        }
      }
      this.live.push({ plan: p, open: false, lift: 1, beacon, leaves, z });
    }
    // Every bridge starts up; the first update lowers the ones already open (a loaded save).
    this.refreshGaps(area.w);
  }

  /** Tiles of closed bridges: the chunk draws open water there (a raised bridge leaves a gap). */
  gapTiles(): Set<number> {
    return this.gapSet;
  }

  private gapSet = new Set<number>();

  /** Keep the gap tile set for chunk building; returns the tiles whose gap changed. */
  private refreshGaps(W: number): number[] {
    const next = new Set<number>();
    for (const l of this.live) {
      if (l.plan.kind !== "bridge" || l.open) continue;
      const p = l.plan;
      for (let y = Math.floor(p.y); y < Math.ceil(p.y + p.h); y++) for (let x = Math.floor(p.x); x < Math.ceil(p.x + p.w); x++) next.add(y * W + x);
    }
    const changed: number[] = [];
    for (const i of next) if (!this.gapSet.has(i)) changed.push(i);
    for (const i of this.gapSet) if (!next.has(i)) changed.push(i);
    this.gapSet = next;
    return changed;
  }

  /** Door entities drawn by the gates themselves (bridge doors): Entities3 skips them. */
  covers(e: EntityView): boolean {
    if (e.kind !== "object" || e.variant !== "door") return false;
    return this.live.some((l) => l.plan.kind === "bridge" && e.x >= l.plan.x - 0.25 && e.x <= l.plan.x + l.plan.w + 0.25 && e.y >= l.plan.y - 0.25 && e.y <= l.plan.y + l.plan.h + 0.25);
  }

  /**
   * Per frame: open or closed from the live door entities and the seal blocks still standing,
   * leaves and beacons, lamps. Returns tile indexes whose gap changed (their chunks rebuild).
   */
  update(dt: number, entities: readonly EntityView[], flags: Record<string, boolean>, sealStands: (i: number) => boolean, W: number, night: number, first = false): number[] {
    this.time += dt;
    let flip = first;
    for (const l of this.live) {
      const p = l.plan;
      const was = l.open;
      // A seal wall is three thick: three tiles broken is a way through.
      if (p.kind === "seal") l.open = p.cells.filter((c) => !sealStands(c)).length >= Math.min(3, p.cells.length);
      else {
        const o = doorOpen(p, entities, flags);
        if (o !== null) l.open = o;
      }
      if (l.open !== was) flip = true;
      l.lift = Math.max(0, Math.min(1, l.lift + (l.open ? -dt * 0.6 : dt * 0.6)));
      const ang = l.lift * 1.15;
      for (const m of l.leaves) m.rotation.z = ang;
      l.beacon.visible = !l.open;
      if (!l.open) {
        // The beacon bobs a little and its ground light pulses, so it catches the eye.
        const bob = Math.sin(this.time * 2 + p.x) * 0.15;
        const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
        l.beacon.position.y = l.z + BEACON_H + bob;
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 3 + p.y);
        this.glows.add(cx, l.z + BEACON_H + bob, cy, 3.4, 0xffb020, 0.25 + 0.2 * pulse);
        this.glows.pool(cx, l.z + 0.06, cy, Math.max(p.w, p.h) * 0.9 + 1, Math.max(p.w, p.h) * 0.9 + 1, 0, 0xff9020, (0.08 + 0.1 * night) * (0.6 + 0.4 * pulse));
        if (p.kind === "bridge") {
          // Red lamps on the four posts, blinking in turn.
          const on = Math.floor(this.time * 2) % 2;
          const posts: [number, number][] = p.axis === "x"
            ? [[p.x, p.y - 0.4], [p.x, p.y + p.h + 0.4], [p.x + p.w, p.y - 0.4], [p.x + p.w, p.y + p.h + 0.4]]
            : [[p.x - 0.4, p.y], [p.x + p.w + 0.4, p.y], [p.x - 0.4, p.y + p.h], [p.x + p.w + 0.4, p.y + p.h]];
          posts.forEach(([x, y], k) => this.glows.add(x, l.z + 1.4, y, 1.1, 0xff2a1a, (k + on) % 2 ? 0.85 : 0.2));
        }
      }
    }
    return flip ? this.refreshGaps(W) : [];
  }

  dispose(): void {
    for (const l of this.live) for (const m of l.leaves) m.geometry.dispose();
    this.leafMat.dispose();
    this.beaconMat.dispose();
    this.lockTex.dispose();
    this.leafTex.dispose();
    this.group.removeFromParent();
  }
}
