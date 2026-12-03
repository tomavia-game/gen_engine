/**
 * K1 clarity: the beacon over the current target, the route on the ground, icons over
 * mission givers (docs/FLESHOUT.md).
 *
 * - The beacon is a tall column of light on the guide's target (state.guide.target) with
 *   a pulsing ring at its foot and a marker on top drawn at a fixed screen size, so it
 *   reads at any distance and from any camera (overhead, chase or first person).
 * - The route is a line of chevrons on the ground from the player along the road path
 *   (the routing the minimap uses, ui/open/geo.ts) toward the same goal as the minimap,
 *   drawn only when the goal is more than a short walk away. The chevrons crawl forward.
 * - Mission givers and places on offer (state.open.markers) carry a badge in their kind's
 *   colour above their heads, above the "!" the renderer draws over anything usable.
 *
 * Nothing is drawn when there is no target. Cheap: one column, one ring, one sprite, one
 * instanced mesh of chevrons and a small pool of icon sprites; the route is recomputed
 * at most a few times a second.
 */
import * as THREE from "three";
import type { SimState } from "@gen/spec";
import type { OpenExtra, OpenExtraCtx } from "../extras";
import { routeTo, type Pt } from "../../../ui/open/geo";
import { CHEVRON_STEP, ICON_MAX, KIND_COLOR, beaconGoal, chevronsAlong, iconSpots, ribbonGoal, type Chevron } from "./clarityPlan";
import { screenSize, withinFar } from "./view3";

/** Column height (tiles): above every roof, so it shows over the skyline from far away. */
const BEAM_H = 48;
const BEAM_R = 0.55;
/** Seconds between route recomputations; the route is also redone when the goal moves. */
const ROUTE_EVERY = 0.4;
/** Chevrons crawl this many steps per second. */
const CRAWL = 0.6;
/** Height of the giver badge above the ground (above a person and the "!" bubble); lower from the street (D2). */
const ICON_H = { overhead: 3.5, horizon: 2.6 };

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** Vertical fade for the column: bright at the foot, gone at the top. */
function beamTexture(): THREE.Texture {
  const [c, g] = canvas(4, 128);
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.18)");
  grad.addColorStop(0.92, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0.95)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A map pin: a dark disc with a gold ring and a downward point, readable on sky and street. */
function pinTexture(color: string): THREE.Texture {
  const [c, g] = canvas(128, 160);
  g.beginPath();
  g.moveTo(64, 156);
  g.lineTo(30, 98);
  g.arc(64, 62, 52, Math.PI * 0.82, Math.PI * 0.18);
  g.closePath();
  g.fillStyle = "#14110d";
  g.fill();
  g.lineWidth = 9;
  g.strokeStyle = color;
  g.stroke();
  g.beginPath();
  g.arc(64, 62, 22, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A mission badge: a disc in the kind's colour with a mark (! for a job, a star for the finale). */
function badgeTexture(kind: string): THREE.Texture {
  const [c, g] = canvas(128, 128);
  const col = `#${(KIND_COLOR[kind] ?? KIND_COLOR.story!).toString(16).padStart(6, "0")}`;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.fillStyle = "#14110d";
  g.fill();
  g.lineWidth = 9;
  g.strokeStyle = col;
  g.stroke();
  g.fillStyle = col;
  if (kind === "finale") {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 16 : 38;
      g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  } else {
    g.font = "bold 84px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(kind === "activity" ? "»" : "!", 64, 70);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A flat chevron lying on the ground, pointing along +x. */
function chevronGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.55, 0);
  s.lineTo(-0.35, 0.55);
  s.lineTo(-0.1, 0);
  s.lineTo(-0.35, -0.55);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  // Shape is in XY; lay it on the ground (XZ) so +x stays the pointing direction and y maps to z.
  geo.rotateX(Math.PI / 2);
  return geo;
}

export function clarityExtra(ctx: OpenExtraCtx): OpenExtra | null {
  const area = ctx.init.area;
  if (!area.open) return null;
  const root = new THREE.Group();
  root.name = "clarity";
  ctx.group.add(root);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => (disposables.push(x), x);

  /* beacon */
  const beamMat = keep(new THREE.MeshBasicMaterial({ map: keep(beamTexture()), color: KIND_COLOR.step, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  const beam = new THREE.Mesh(keep(new THREE.CylinderGeometry(BEAM_R, BEAM_R * 1.6, BEAM_H, 20, 1, true)), beamMat);
  beam.renderOrder = 5;
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: KIND_COLOR.step, transparent: true, depthWrite: false, opacity: 0.8, side: THREE.DoubleSide, fog: false }));
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(0.9, 1.15, 40).rotateX(-Math.PI / 2)), ringMat);
  ring.renderOrder = 5;
  const pin = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(pinTexture("#ffd66b")), depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true, fog: false })));
  pin.center.set(0.5, 0);
  pin.renderOrder = 20;
  const beacon = new THREE.Group();
  beacon.add(beam, ring, pin);
  beacon.visible = false;
  root.add(beacon);

  /* route */
  const MAX_CHEV = Math.ceil(80 / CHEVRON_STEP) + 2;
  const chevMat = keep(new THREE.MeshBasicMaterial({ color: KIND_COLOR.step, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const chevs = new THREE.InstancedMesh(keep(chevronGeometry()), chevMat, MAX_CHEV);
  chevs.count = 0;
  chevs.renderOrder = 4;
  chevs.frustumCulled = false;
  root.add(chevs);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  /* giver icons */
  const badgeTex = new Map<string, THREE.SpriteMaterial>();
  const badge = (kind: string) => {
    let m = badgeTex.get(kind);
    if (!m) {
      m = keep(new THREE.SpriteMaterial({ map: keep(badgeTexture(kind)), depthWrite: false, transparent: true }));
      badgeTex.set(kind, m);
    }
    return m;
  };
  const icons: THREE.Sprite[] = [];
  for (let i = 0; i < ICON_MAX; i++) {
    const s = new THREE.Sprite(badge("story"));
    s.center.set(0.5, 0);
    s.scale.set(1.5, 1.5, 1);
    s.visible = false;
    s.renderOrder = 6;
    root.add(s);
    icons.push(s);
  }

  let time = 0;
  let route: { from: Pt; to: Pt; pts: Pt[]; at: number } | null = null;
  let crawl = 0;
  let latest: SimState | null = null;

  function updateRoute(state: SimState, px: number, py: number): Chevron[] {
    const goal = ribbonGoal(state, area);
    if (!goal) {
      route = null;
      return [];
    }
    const stale = !route || time - route.at > ROUTE_EVERY && (Math.hypot(route.from.x - px, route.from.y - py) > 2 || Math.hypot(route.to.x - goal.x, route.to.y - goal.y) > 1.5);
    if (stale || Math.hypot(route!.to.x - goal.x, route!.to.y - goal.y) > 6) {
      route = { from: { x: px, y: py }, to: { x: goal.x, y: goal.y }, pts: routeTo(area.open!.roads, { x: px, y: py }, goal), at: time };
    }
    // The first leg starts where the player stands now.
    const pts = route!.pts.slice();
    pts[0] = { x: px, y: py };
    return chevronsAlong(pts, crawl);
  }

  return {
    prepare(state) {
      latest = state;
    },
    finish(state, dt, px, py) {
      time += dt;
      crawl = (crawl + dt * CRAWL) % 1;
      const s = latest ?? state;
      const playing = s.mode !== "won" && s.mode !== "lost" && s.mode !== "title";
      const view = ctx.view();
      const horizon = view.mode === "chase" || view.mode === "first";
      const cam = view.camera as THREE.PerspectiveCamera;
      const cp = cam.position;

      // Beacon.
      const goal = playing ? beaconGoal(s, area) : null;
      beacon.visible = !!goal;
      if (goal) {
        const h = ctx.stand(goal.x, goal.y);
        // D2: the chase and first-person cameras end at the fog; a beacon beyond it comes in along
        // the line of sight (same bearing) so the column still shows over the skyline.
        const at = horizon ? withinFar([cp.x, cp.y, cp.z], [goal.x, h, goal.y], cam.far) : [goal.x, h, goal.y];
        beacon.position.set(at[0]!, at[1]!, at[2]!);
        beam.position.y = BEAM_H / 2;
        const pulse = (time * 0.8) % 1;
        ring.scale.setScalar(0.6 + pulse * 1.8);
        ringMat.opacity = 0.85 * (1 - pulse);
        pin.position.y = 4.2 + Math.sin(time * 2.4) * 0.25;
        pin.scale.set(0.045, 0.056, 1);
        // Closer than a few tiles, the column would fill the view in first person: fade it out.
        const d = Math.hypot(goal.x - px, goal.y - py);
        // From the street the camera can stand right by the target too (the chase boom): fade by
        // whichever is nearer, and further, so a giver standing in the column still reads.
        const dc = horizon ? Math.min(d, Math.hypot(goal.x - cp.x, goal.y - cp.z)) : d;
        beamMat.opacity = Math.max(horizon ? 0.06 : 0.15, Math.min(1, (dc - 2) / 10));
      }

      // Route chevrons (not while the player is up on a roof: the guide says how to get down first).
      const onRoof = (view.lift ?? 0) > 1;
      const list = playing && s.areaId === area.id && !onRoof ? updateRoute(s, px, py) : [];
      // From eye height a flat chevron is a sliver: larger from the street.
      const big = horizon ? 1.45 : 1;
      const n = Math.min(list.length, MAX_CHEV);
      for (let i = 0; i < n; i++) {
        const c = list[i]!;
        pos.set(c.x, ctx.ground(c.x, c.y) + 0.07, c.y);
        q.setFromAxisAngle(up, -c.dir);
        const sz = 0.9 * big * (1 - c.t * 0.35);
        scl.set(sz, 1, sz);
        m4.compose(pos, q, scl);
        chevs.setMatrixAt(i, m4);
      }
      chevs.count = n;
      chevs.instanceMatrix.needsUpdate = true;

      // Giver badges (the target giver keeps its badge under the beacon's pin).
      const spots = playing ? iconSpots(s, area, px, py) : [];
      for (let i = 0; i < icons.length; i++) {
        const sp = spots[i];
        const icon = icons[i]!;
        if (!sp) {
          icon.visible = false;
          continue;
        }
        icon.visible = true;
        icon.material = badge(sp.icon);
        const ih = ctx.stand(sp.x, sp.y) + (horizon ? ICON_H.horizon : ICON_H.overhead) + Math.sin(time * 2 + i) * 0.12;
        icon.position.set(sp.x, ih, sp.y);
        const isz = horizon ? screenSize(Math.hypot(sp.x - cp.x, ih - cp.y, sp.y - cp.z), cam.fov, 40, 0.7, 4) : 1.5;
        icon.scale.set(isz, isz, 1);
      }
    },
    dispose() {
      ctx.group.remove(root);
      chevs.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
