/**
 * Building and mining feedback: the ghost block at the build cursor (green
 * where it can go, red where it cannot, from `BuildView.ok`), and a crack
 * shell over blocks being mined that deepens with each hit, a shake on each
 * hit and a progress ring above the block that fills toward the break, both
 * fading when the player stops. The ring never hides behind the block or the
 * see-through hole that keeps the player visible.
 */
import * as THREE from "three";
import type { BuildView, GameSpec } from "@gen/spec";
import { makeCanvas } from "../../assets/procedural";
import { rng } from "../../assets/hash";
import { blockHeight } from "./chunk";

interface Crack {
  x: number;
  y: number;
  progress: number;
  t: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  ring: THREE.Sprite;
  ringMat: THREE.SpriteMaterial;
}

/** Steps of the progress ring (one texture each). */
const RING_STEPS = 12;

function ringCanvas(step: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(96, 96);
  const f = step / RING_STEPS;
  g.lineCap = "round";
  g.lineWidth = 16;
  g.strokeStyle = "rgba(10,10,14,0.65)";
  g.beginPath();
  g.arc(48, 48, 34, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 10;
  g.strokeStyle = f >= 1 ? "#ffe27a" : "#ffffff";
  g.beginPath();
  g.arc(48, 48, 34, -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, f) * Math.PI * 2);
  g.stroke();
  return c;
}

function crackCanvas(stage: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(128, 128);
  const r = rng(31 + stage);
  g.strokeStyle = "rgba(20,14,10,0.95)";
  g.lineCap = "round";
  for (let k = 0; k < 3 + stage * 3; k++) {
    g.lineWidth = 2 + r() * 3;
    g.beginPath();
    let x = 64 + (r() - 0.5) * 40, y = 64 + (r() - 0.5) * 40;
    g.moveTo(x, y);
    for (let j = 0; j < 5; j++) g.lineTo((x += (r() - 0.5) * 50), (y += (r() - 0.5) * 50));
    g.stroke();
  }
  return c;
}

export class BuildFx {
  readonly group = new THREE.Group();
  private ghost: THREE.Mesh;
  private ghostMat: THREE.MeshBasicMaterial;
  private edges: THREE.LineSegments;
  private edgeMat: THREE.LineBasicMaterial;
  private cracks = new Map<string, Crack>();
  private crackTex: THREE.Texture[] = [];
  private ringTex: THREE.Texture[] = [];
  private box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  private time = 0;

  constructor(private spec: GameSpec, private ground: (x: number, y: number) => number) {
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x6aff8a, transparent: true, opacity: 0.35, depthWrite: false, fog: false });
    this.ghost = new THREE.Mesh(this.box, this.ghostMat);
    this.ghost.renderOrder = 8;
    this.edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
    this.edges = new THREE.LineSegments(new THREE.EdgesGeometry(this.box), this.edgeMat);
    this.edges.renderOrder = 9;
    this.group.add(this.ghost, this.edges);
    this.ghost.visible = this.edges.visible = false;
    for (let s = 0; s < 3; s++) {
      const t = new THREE.CanvasTexture(crackCanvas(s));
      t.colorSpace = THREE.SRGBColorSpace;
      this.crackTex.push(t);
    }
    for (let s = 0; s <= RING_STEPS; s++) {
      const t = new THREE.CanvasTexture(ringCanvas(s));
      t.colorSpace = THREE.SRGBColorSpace;
      this.ringTex.push(t);
    }
  }

  /** A hit on a block: x, y are tile coordinates, progress 0..1. */
  hit(x: number, y: number, block: string, progress: number): void {
    const k = `${x},${y}`;
    let c = this.cracks.get(k);
    if (!c) {
      const mat = new THREE.MeshBasicMaterial({ map: this.crackTex[0]!, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const mesh = new THREE.Mesh(this.box, mat);
      mesh.renderOrder = 7;
      const ringMat = new THREE.SpriteMaterial({ map: this.ringTex[0]!, transparent: true, depthTest: false, depthWrite: false, fog: false });
      const ring = new THREE.Sprite(ringMat);
      ring.renderOrder = 12;
      ring.scale.set(0.9, 0.9, 1);
      this.group.add(mesh, ring);
      c = { x, y, progress, t: 0, mesh, mat, ring, ringMat };
      this.cracks.set(k, c);
    }
    c.progress = progress;
    c.t = 0;
    const def = this.spec.blocks?.find((b) => b.id === block);
    const tall = def && (def.kind === "tree" || def.kind === "plant" || def.kind === "light") ? (def.kind === "tree" ? 2.2 : 0.8) : def ? blockHeight(def) : 1;
    const wide = def?.kind === "tree" ? 0.6 : 1.04;
    c.mesh.scale.set(wide, tall + 0.04, wide);
    c.mesh.position.set(x + 0.5, this.ground(x + 0.5, y + 0.5) - 0.02, y + 0.5);
    c.mat.map = this.crackTex[Math.min(2, Math.floor(progress * 3))]!;
    c.ringMat.map = this.ringTex[Math.max(1, Math.min(RING_STEPS, Math.round(progress * RING_STEPS)))]!;
    c.ring.position.set(x + 0.5, this.ground(x + 0.5, y + 0.5) + Math.min(tall, 1.6) + 0.7, y + 0.5);
  }

  /** A block is gone or placed: drop its cracks. */
  clearAt(x: number, y: number): void {
    const k = `${x},${y}`;
    const c = this.cracks.get(k);
    if (!c) return;
    c.mesh.removeFromParent();
    c.ring.removeFromParent();
    c.mat.dispose();
    c.ringMat.dispose();
    this.cracks.delete(k);
  }

  update(dt: number, build: BuildView | null): void {
    this.time += dt;
    if (build && build.item) {
      const def = this.spec.blocks?.find((b) => b.id === build.block);
      const h = def ? blockHeight(def) : 1;
      const z = this.ground(build.x + 0.5, build.y + 0.5);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
      // Red must read as "no" over any ground (orange on grass was ambiguous): stronger and edged in red.
      this.ghostMat.color.set(build.ok ? 0x6aff8a : 0xff2a2a);
      this.ghostMat.opacity = build.ok ? 0.22 + 0.16 * pulse : 0.42 + 0.18 * pulse;
      this.edgeMat.color.set(build.ok ? 0xd8ffe0 : 0xff4a3a);
      for (const o of [this.ghost, this.edges]) {
        o.visible = true;
        o.position.set(build.x + 0.5, z + 0.01, build.y + 0.5);
        o.scale.set(1, h, 1);
      }
    } else this.ghost.visible = this.edges.visible = false;
    for (const [k, c] of this.cracks) {
      c.t += dt;
      const fade = c.t < 1.2 ? 1 : Math.max(0, 1 - (c.t - 1.2) / 0.5);
      c.mat.opacity = (0.45 + 0.55 * c.progress) * fade;
      c.ringMat.opacity = fade;
      // Each hit shakes the block and pops the ring.
      const shake = c.t < 0.15 ? Math.sin(c.t * 120) * 0.06 : 0;
      c.mesh.position.x = c.x + 0.5 + shake;
      const pop = c.t < 0.15 ? 1 + (0.15 - c.t) * 1.6 : 1;
      c.ring.scale.set(0.9 * pop, 0.9 * pop, 1);
      if (fade <= 0) {
        c.mesh.removeFromParent();
        c.ring.removeFromParent();
        c.mat.dispose();
        c.ringMat.dispose();
        this.cracks.delete(k);
      }
    }
  }

  dispose(): void {
    for (const c of this.cracks.values()) (c.mat.dispose(), c.ringMat.dispose());
    this.cracks.clear();
    this.ghostMat.dispose();
    this.edgeMat.dispose();
    this.edges.geometry.dispose();
    this.box.dispose();
    for (const t of [...this.crackTex, ...this.ringTex]) t.dispose();
    this.group.removeFromParent();
  }
}
