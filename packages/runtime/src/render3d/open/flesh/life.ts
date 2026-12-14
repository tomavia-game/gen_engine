/**
 * L1 life: speech bubbles, companions, street event markers (docs/FLESHOUT.md).
 *
 * The 3D open-world renderer builds this layer once per world and calls it every frame.
 * The work package owns this file and any others it adds beside it; it does not edit
 * OpenWorld3D.ts. Return null when the game does not use the system.
 *
 * - Bubbles: an entity's `say` line on a camera-facing card over its head. The card
 *   keeps a readable size on screen from the overhead camera and from street level
 *   (chase and first-person cameras): its world size grows with distance between a
 *   floor and a cap (bubbleScale), and it is drawn over the scenery within BUBBLE_RANGE.
 * - Companions: a green ring at their feet and a chevron over their head (a red cross
 *   while they are down), so they read apart from the crowd.
 * - Street event: a tall pulsing beacon with a "!" card where the event is.
 */
import * as THREE from "three";
import { Flag, type EntityView, type SimEvent, type SimState } from "@gen/spec";
import type { OpenExtra, OpenExtraCtx } from "../extras";
import { fitWorldLabels, type WorldLabel } from "./labelFit";
import { BUBBLE_RANGE, bubbleScale, wrapBubble } from "./lifeText";
import { fadeAt, hideOwn, screenSize, withinFar } from "./view3";

const HEAD = 2.3;
const MAX_BUBBLES = 12;
const COMP = 0x5fe08f;
const DOWN = 0xff5a4a;
const EVENT = 0x5cc8ff;

/** Uses the layer at all: a life block, or characters with barks. */
export function usesLife(spec: OpenExtraCtx["init"]["spec"]): boolean {
  return !!spec.open && (!!spec.open.life || spec.npcs.some((n) => !!n.barks?.length));
}

function bubbleCanvas(text: string): { canvas: HTMLCanvasElement; aspect: number } {
  const lines = wrapBubble(text);
  const font = "600 30px system-ui, -apple-system, Segoe UI, sans-serif";
  const c = document.createElement("canvas");
  const g0 = c.getContext("2d")!;
  g0.font = font;
  const tw = Math.max(...lines.map((l) => g0.measureText(l).width));
  const W = Math.ceil(tw + 40), H = 38 * lines.length + 34;
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.font = font;
  // Rounded box with a tail at the bottom centre.
  const r = 16, bh = H - 14;
  g.beginPath();
  g.moveTo(r, 0);
  g.arcTo(W, 0, W, bh, r);
  g.arcTo(W, bh, 0, bh, r);
  g.lineTo(W / 2 + 10, bh);
  g.lineTo(W / 2, H - 1);
  g.lineTo(W / 2 - 10, bh);
  g.arcTo(0, bh, 0, 0, r);
  g.arcTo(0, 0, W, 0, r);
  g.closePath();
  g.fillStyle = "rgba(255,255,255,0.94)";
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "rgba(20,24,32,0.85)";
  g.stroke();
  g.fillStyle = "#14181f";
  g.textBaseline = "top";
  lines.forEach((l, i) => g.fillText(l, 20, 14 + i * 38));
  return { canvas: c, aspect: W / H };
}

function iconCanvas(draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  draw(c.getContext("2d")!);
  return c;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

interface Bubble {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  text: string;
  aspect: number;
  /** Unfitted size this frame; `finish` keeps the bubble whole on screen from it (./labelFit.ts). */
  sx: number;
  sy: number;
}

class LifeLayer implements OpenExtra {
  private root = new THREE.Group();
  private bubbles: Bubble[] = [];
  /** Bubbles drawn this frame (the first `shown` of `bubbles`). */
  private shown = 0;
  private compRing: THREE.Mesh;
  private rings: THREE.Mesh[] = [];
  private chevrons: THREE.Sprite[] = [];
  private chevronMat: THREE.SpriteMaterial;
  private downMat: THREE.SpriteMaterial;
  private beacon: THREE.Mesh;
  private beaconCard: THREE.Sprite;
  private t = 0;
  private textures: THREE.Texture[] = [];

  constructor(private ctx: OpenExtraCtx) {
    ctx.group.add(this.root);
    const tex = (c: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.textures.push(t);
      return t;
    };
    const chevron = tex(iconCanvas((g) => {
      g.fillStyle = hex(COMP);
      g.strokeStyle = "#0c1a10";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(10, 14);
      g.lineTo(32, 50);
      g.lineTo(54, 14);
      g.lineTo(32, 28);
      g.closePath();
      g.stroke();
      g.fill();
    }));
    const cross = tex(iconCanvas((g) => {
      g.fillStyle = hex(DOWN);
      g.strokeStyle = "#2a0c0a";
      g.lineWidth = 5;
      g.beginPath();
      g.rect(24, 6, 16, 52);
      g.rect(6, 24, 52, 16);
      g.stroke();
      g.fill();
    }));
    const bang = tex(iconCanvas((g) => {
      g.fillStyle = hex(EVENT);
      g.beginPath();
      g.arc(32, 32, 29, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0b1a24";
      g.fillRect(28, 12, 8, 26);
      g.fillRect(28, 44, 8, 8);
    }));
    const spriteMat = (map: THREE.Texture) => new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false });
    this.chevronMat = spriteMat(chevron);
    this.downMat = spriteMat(cross);
    const ringGeo = new THREE.RingGeometry(0.55, 0.72, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.compRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: COMP, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
    const beamGeo = new THREE.CylinderGeometry(0.35, 0.6, 14, 12, 1, true);
    beamGeo.translate(0, 7, 0);
    this.beacon = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: EVENT, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.beacon.visible = false;
    this.beaconCard = new THREE.Sprite(spriteMat(bang));
    this.beaconCard.visible = false;
    this.beaconCard.renderOrder = 6;
    this.root.add(this.beacon, this.beaconCard);
  }

  prepare(state: SimState, _events: readonly SimEvent[], _alpha: number, dt: number): void {
    this.t += dt;
    const cam = this.ctx.view().camera.position;
    this.syncBubbles(state, cam);
    this.syncCompanions(state, cam);
    this.syncEvent(state, cam);
  }

  /** After the camera moved: a bubble near the screen edge is moved inward, never cut (nearest first, as drawn). */
  finish(): void {
    const labels: WorldLabel[] = [];
    for (const b of this.bubbles.slice(0, this.shown)) {
      const p = b.sprite.position;
      labels.push({ sprite: b.sprite, pos: [p.x, p.y, p.z], sx: b.sx, sy: b.sy, cx: 0.5, cy: 0 });
    }
    if (labels.length) fitWorldLabels(this.ctx.view().camera, labels);
  }

  /** D2: the height an entity's feet are drawn at: the ground plus its own height (a roof, a jump). */
  private foot(e: EntityView): number {
    return this.ctx.stand(e.x, e.y) + Math.max(0, e.z ?? 0);
  }

  private syncBubbles(state: SimState, cam: THREE.Vector3): void {
    const view = this.ctx.view();
    const talking: EntityView[] = [];
    // D2: in first person the player's own line is not drawn over the camera; anything beyond the fade band is not drawn at all.
    for (const e of state.entities) {
      if (!e.say || e.flags & Flag.Hidden) continue;
      if (e.id === state.player.entity && hideOwn(view)) continue;
      if (fadeAt(view, e.x, e.y) <= 0) continue;
      talking.push(e);
    }
    // Nearest first, at most MAX_BUBBLES.
    const d2 = (e: EntityView) => (e.x - cam.x) ** 2 + (e.y - cam.z) ** 2;
    talking.sort((a, b) => d2(a) - d2(b));
    let n = 0;
    for (const e of talking) {
      if (n >= MAX_BUBBLES) break;
      const dist = Math.sqrt(d2(e));
      if (dist > BUBBLE_RANGE) continue;
      const b = this.bubble(n++, e.say!);
      b.mat.opacity = fadeAt(view, e.x, e.y);
      const h = this.foot(e) + HEAD * Math.max(0.8, e.scale || 1);
      const s = bubbleScale(Math.hypot(e.x - cam.x, h - cam.y, e.y - cam.z));
      b.sx = s * b.aspect;
      b.sy = s;
      b.sprite.scale.set(b.sx, b.sy, 1);
      b.sprite.center.set(0.5, 0);
      b.sprite.position.set(e.x, h, e.y);
      b.sprite.visible = true;
    }
    this.shown = n;
    for (let i = n; i < this.bubbles.length; i++) this.bubbles[i]!.sprite.visible = false;
  }

  private bubble(i: number, text: string): Bubble {
    let b = this.bubbles[i];
    if (!b) {
      const mat = new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.renderOrder = 8;
      this.root.add(sprite);
      b = { sprite, mat, text: "", aspect: 1, sx: 1, sy: 1 };
      this.bubbles[i] = b;
    }
    if (b.text !== text) {
      const { canvas, aspect } = bubbleCanvas(text);
      b.mat.map?.dispose();
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      b.mat.map = t;
      b.mat.needsUpdate = true;
      b.text = text;
      b.aspect = aspect;
    }
    return b;
  }

  private syncCompanions(state: SimState, cam: THREE.Vector3): void {
    const view = this.ctx.view();
    const comps = state.open?.companions ?? [];
    let n = 0;
    for (const c of comps) {
      const e = c.entity ? state.entities.find((x) => x.id === c.entity) : undefined;
      if (!e || e.flags & Flag.Hidden) continue;
      const fade = fadeAt(view, e.x, e.y);
      if (fade <= 0) continue;
      let ring = this.rings[n];
      let chev = this.chevrons[n];
      if (!ring || !chev) {
        ring = this.compRing.clone();
        // Its own material: each ring fades with its companion.
        ring.material = (this.compRing.material as THREE.MeshBasicMaterial).clone();
        chev = new THREE.Sprite(this.chevronMat);
        chev.renderOrder = 7;
        this.rings[n] = ring;
        this.chevrons[n] = chev;
        this.root.add(ring, chev);
      }
      n++;
      const g = this.foot(e);
      ring.position.set(e.x, g + 0.06, e.y);
      ring.visible = true;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.8 * fade;
      const down = c.state === "down";
      chev.material = down ? this.downMat : this.chevronMat;
      const bob = down ? 0 : Math.sin(this.t * 3) * 0.08;
      const h = g + HEAD + 0.9 + bob + (e.say ? 1.6 : 0);
      const s = Math.min(1.6, bubbleScale(Math.hypot(e.x - cam.x, h - cam.y, e.y - cam.z)) * 0.9);
      chev.scale.set(s, s, 1);
      chev.position.set(e.x, h, e.y);
      // In first person a companion right at the player's feet (just caught up, or teleported
      // along) would put its marker in the player's face: shown once it is a step away.
      const close = view.mode === "first" && Math.hypot(e.x - cam.x, e.y - cam.z) < 1.6;
      chev.visible = fade > 0.5 && !close;
      ring.visible = !close;
    }
    for (let i = n; i < this.rings.length; i++) {
      this.rings[i]!.visible = false;
      this.chevrons[i]!.visible = false;
    }
  }

  private syncEvent(state: SimState, cam: THREE.Vector3): void {
    const ev = state.open?.event;
    this.beacon.visible = this.beaconCard.visible = !!ev;
    if (!ev) return;
    const view = this.ctx.view();
    const g = this.ctx.ground(ev.x, ev.y);
    const pulse = 0.75 + Math.sin(this.t * 4) * 0.25;
    const camera = view.camera as THREE.PerspectiveCamera;
    const horizon = view.mode === "chase" || view.mode === "first";
    // D2: the chase and first-person cameras end at the fog: a far event's beacon comes in along
    // the line of sight so it still shows; its card sits over heads, not 15 tiles up the column.
    const lift = horizon ? 4.2 : 15;
    const at = horizon ? withinFar([cam.x, cam.y, cam.z], [ev.x, g, ev.y], camera.far ?? 1e4) : [ev.x, g, ev.y];
    const sk = horizon ? Math.min(1, Math.hypot(at[0] - cam.x, at[2] - cam.z) / Math.max(1, Math.hypot(ev.x - cam.x, ev.y - cam.z))) : 1;
    this.beacon.position.set(at[0]!, at[1]!, at[2]!);
    this.beacon.scale.set(1, sk, 1);
    (this.beacon.material as THREE.MeshBasicMaterial).opacity = 0.22 + 0.18 * pulse;
    const d = Math.hypot(at[0]! - cam.x, at[1]! + lift * sk - cam.y, at[2]! - cam.z);
    const s = (horizon ? screenSize(d, camera.fov ?? 60, 54, 0.7, 6) : Math.max(1.6, d * 0.045)) * (0.9 + 0.1 * pulse);
    this.beaconCard.scale.set(s, s, 1);
    this.beaconCard.position.set(at[0]!, at[1]! + lift * sk, at[2]!);
  }

  dispose(): void {
    for (const b of this.bubbles) {
      b.mat.map?.dispose();
      b.mat.dispose();
    }
    for (const t of this.textures) t.dispose();
    this.chevronMat.dispose();
    this.downMat.dispose();
    for (const r of this.rings) (r.material as THREE.Material).dispose();
    (this.beaconCard.material as THREE.SpriteMaterial).dispose();
    this.compRing.geometry.dispose();
    (this.compRing.material as THREE.Material).dispose();
    this.beacon.geometry.dispose();
    (this.beacon.material as THREE.Material).dispose();
    this.root.removeFromParent();
  }
}

export function lifeExtra(ctx: OpenExtraCtx): OpenExtra | null {
  if (!usesLife(ctx.init.spec) || typeof document === "undefined") return null;
  return new LifeLayer(ctx);
}
