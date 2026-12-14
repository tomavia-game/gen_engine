/**
 * V1 survival depth: animals, crop growth stages, the fishing line (docs/FLESHOUT.md).
 *
 * The 3D open-world renderer builds this layer once per world and calls it every frame.
 * Returns null when the game does not use the system.
 *
 * - Animals (entities of kind "creature") are claimed from the generic sprite path and
 *   drawn as upright, lit cards in one instanced batch per look (crowd.ts `DynCards`, as
 *   pedestrians are): the library's art when the `creature:<id>` slot resolves (its walk
 *   frames when it has them), else a code-drawn animal in the colour its look tags name
 *   (D2). Cards stay upright from any camera, turn by the walk across the screen, cast a
 *   soft shadow, and fade in across the chase and first-person fade band like every
 *   moving thing (OPEN_FAIR). Fish never show; they live in the water. A tame animal
 *   carries a small heart.
 * - Crops near the player (`needs.crops`) are upright cards whose stalks grow with the stage.
 * - The fishing line: a line from the rod tip to a bobber that dips and turns red on a
 *   bite. In first person the rod tip is in front of the eye, low and to the right (D2),
 *   not at the hidden body's shoulder.
 */
import * as THREE from "three";
import { skyTest } from "../../../assets/skyFloor";
import { Flag, type Creature, type EntityView, type SimEvent, type SimState } from "@gen/spec";
import type { PlaceholderArt } from "../../../assets/placeholders";
import type { Visual } from "../../../assets/library";
import type { Frame3 } from "../../textures";
import { DynCards } from "../crowd";
import { viewFacing } from "../../facing";
import type { OpenExtra, OpenExtraCtx } from "../extras";
import { drawAnimal, drawCrop, drawHeart, lookColor } from "./wildArt";
import { fadeAt } from "./view3";
import { cardFlash } from "../../../assets/hitFlash";
import { uvLuma } from "../../../assets/spriteLuma";

interface Animal {
  heart: THREE.Sprite | null;
  seen: boolean;
  /** Smoothed position: the sim moves animals a tile at a time between frames at low rates. */
  x: number;
  y: number;
  walk: number;
  visual: Visual | null;
  frames: Partial<Record<string, Frame3[]>>;
  recheck: number;
}

/** Drawn height of a code-drawn animal, tiles, by kind and collider (the card is a little wider than tall). */
export function animalHeight(kind: string | undefined, w: number, h: number): number {
  const base = Math.max(0.7, Math.max(w, h) * 1.6);
  const s = kind === "steed" ? base * 1.5 : kind === "pet" ? base * 0.8 : base;
  return s * 0.8;
}

/** The code-drawn animal as placeholder art (one frame, feet at the bottom centre). */
export function animalArt(c: Creature, w: number, h: number): PlaceholderArt {
  const canvas = drawAnimal(c.kind, lookColor(c.look?.tags ?? c.name));
  return { canvas, frames: { idle: [{ x: 0, y: 0, w: canvas.width, h: canvas.height, px: canvas.width / 2, py: canvas.height - 2 }] }, tiles: animalHeight(c.kind, w, h), facing: "right" };
}

export function wildExtra(ctx: OpenExtraCtx): OpenExtra | null {
  const spec = ctx.init.spec;
  const defs = new Map<string, Creature>((spec.creatures ?? []).map((c) => [c.id, c]));
  const hasCrops = (spec.blocks ?? []).some((b) => b.kind === "crop");
  const hasRod = spec.items.some((i) => i.kind === "tool" && i.ref === "rod");
  if (!defs.size && !hasCrops && !hasRod) return null;
  if (typeof document === "undefined") return null;

  const root = new THREE.Group();
  root.name = "wild";
  ctx.group.add(root);
  const { tex, lib, shared, blobs } = ctx.init;
  const high = ctx.init.quality === "high";
  // Open sky between islands is water to the sim: nothing to fish on, so no line or bobber there.
  const sky = skyTest(ctx.init.area);
  // Moving animals fade across the band; crops stand still and need no fade.
  const animalCards = new DynCards(shared, { lean: 0.35, castShadow: high, seeThru: true, fade: true });
  const cropCards = new DynCards(shared, { lean: 0.35, castShadow: false });
  root.add(animalCards.group, cropCards.group);
  const heartTex = tex.canvas("wild:heart", () => drawHeart());
  const heartMat = new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false });

  const animals = new Map<number, Animal>();
  const white = { r: 1, g: 1, b: 1 };
  const one = new THREE.Vector4(0, 0, 1, 1);

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.85 }));
  line.frustumCulled = false;
  line.visible = false;
  const bobberMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bobber = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bobberMat);
  bobber.visible = false;
  root.add(line, bobber);
  let t = 0;
  const tip = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();

  const look = (a: Animal, c: Creature, e: EntityView): void => {
    const key = `creature:${c.id}`;
    a.visual = lib.visual(key, `ph:creature:${c.id}`, () => animalArt(c, e.w, e.h));
    a.frames = tex.frames(a.visual, key);
    a.recheck = 0.5;
  };

  return {
    claims: (e) => e.kind === "creature",

    prepare(state: SimState, _events: readonly SimEvent[], _alpha: number, dt: number) {
      t += dt;
      const view = ctx.view();
      const horizon = view.mode === "chase" || view.mode === "first";
      for (const a of animals.values()) a.seen = false;
      animalCards.begin();
      for (const e of state.entities) {
        if (e.kind !== "creature") continue;
        const c = defs.get(e.ref);
        if (!c || c.kind === "fish") continue;
        let a = animals.get(e.id);
        if (!a) {
          a = { heart: null, seen: true, x: e.x, y: e.y, walk: (e.id * 0.37) % 1, visual: null, frames: {}, recheck: 0 };
          animals.set(e.id, a);
        }
        a.seen = true;
        const k = Math.min(1, dt * 14);
        a.x += (e.x - a.x) * k;
        a.y += (e.y - a.y) * k;
        if (Math.hypot(e.x - a.x, e.y - a.y) > 4) (a.x = e.x), (a.y = e.y);
        a.recheck -= dt;
        // Library art arrives late: a placeholder is looked at again until the real one is in.
        if (!a.visual || (a.visual.placeholder && a.recheck <= 0)) look(a, c, e);
        if (e.flags & Flag.Hidden) continue;
        const v = a.visual!;
        const speed = Math.hypot(e.vx, e.vy);
        const moving = e.anim === "move" || speed > 0.3;
        if (moving) a.walk += dt * Math.max(2, speed * 1.4);
        const walk = a.frames.walk, idle = a.frames.idle;
        const list = moving && walk?.length ? walk : idle ?? walk;
        const f = list?.[moving && list === walk ? Math.floor(a.walk) % list.length : 0];
        const fade = fadeAt(view, a.x, a.y);
        if (f && fade > 0) {
          const hh = v.placeholder ? v.tiles : v.tiles * v.scale;
          const ww = (hh * f.w) / f.h;
          const bob = moving && !walk?.length ? Math.abs(Math.sin(a.walk * Math.PI)) * 0.05 : 0;
          const gz = ctx.stand(a.x, a.y) + e.z;
          // Facing: art faces right; mirror when the animal heads left on screen.
          // Library animals are side views facing right (an asset without a facing too).
          const right = v.facing === "right" || (!v.placeholder && v.facing === "none");
          const flip = right && (horizon ? viewFacing(e.dir, view.yaw, Math.cos(e.dir) < 0 ? -1 : 1).flip : Math.cos(e.dir) < -0.2);
          // Hurt flash (assets/hitFlash.ts, #142): capped by size, warm on pale art (a white goat).
          const [fr, fg, fb] = cardFlash(e.hurtT, hh * ww, e.hurtT >= 0 ? uvLuma(f.tex.image, f.uv) : null);
          const dead = e.anim === "dead" ? Math.max(0.25, 1 - e.animT / 40) : 1;
          const tint = v.tint;
          animalCards.add(f.tex, {
            x: a.x, y: a.y, z: gz + bob, w: ww, h: hh, uv: f.uv, ax: f.ax, ay: f.ay, flip,
            r: (((tint >> 16) & 255) / 255) * fr * dead, g: (((tint >> 8) & 255) / 255) * fg * dead, b: ((tint & 255) / 255) * fb * dead,
          });
          const bw = Math.max(0.3, ww * 0.38);
          blobs.add(a.x, a.y, bw, bw * 0.5, 0.6 * fade);
        }
        const tame = (e.flags & Flag.Tame) !== 0;
        if (tame && !a.heart) {
          a.heart = new THREE.Sprite(heartMat);
          a.heart.scale.set(0.35, 0.35, 1);
          root.add(a.heart);
        }
        if (a.heart) {
          a.heart.visible = tame && fade > 0.5;
          const top = ctx.stand(a.x, a.y) + e.z + (v.placeholder ? v.tiles : v.tiles * v.scale);
          a.heart.position.set(a.x, top + 0.3 + Math.sin(t * 3) * 0.05, a.y);
        }
      }
      animalCards.end();
      for (const [id, a] of animals) if (!a.seen) {
        if (a.heart) root.remove(a.heart);
        animals.delete(id);
      }

      // Crops: one upright card per planted tile in view, drawn for its stage.
      cropCards.begin();
      const flat = state.open?.needs?.crops ?? [];
      for (let i = 0; i + 3 < flat.length; i += 4) {
        const x = flat[i]!, y = flat[i + 1]!, stage = flat[i + 2]!, stages = flat[i + 3]!;
        const map = tex.canvas(`wild:crop:${stage}:${stages}`, () => drawCrop(stage, stages));
        cropCards.add(map, { x: x + 0.5, y: y + 0.5, z: ctx.ground(x + 0.5, y + 0.5), w: 0.9, h: 0.9, uv: one, ax: 0.5, ay: 1, flip: false, ...white });
      }
      cropCards.end();
    },

    finish(state: SimState, _dt: number, px: number, py: number) {
      const f = state.open?.needs?.fishing;
      if (!f || sky?.(f.x, f.y)) {
        line.visible = bobber.visible = false;
        return;
      }
      const bite = f.state === "bite";
      const water = ctx.ground(f.x, f.y);
      const dip = bite ? -0.08 + Math.sin(t * 22) * 0.06 : Math.sin(t * 2.5) * 0.03;
      bobber.position.set(f.x, water + 0.06 + dip, f.y);
      bobberMat.color.setHex(bite ? 0xe03020 : 0xffffff);
      const view = ctx.view();
      if (view.mode === "first") {
        // The rod's tip, in front of the eye, low and to the right (the hands hold the rod).
        const cam = view.camera;
        cam.getWorldDirection(fwd);
        right.crossVectors(fwd, cam.up).normalize();
        tip.copy(cam.position).addScaledVector(fwd, 1.1).addScaledVector(right, 0.35).y += 0.15;
      } else tip.set(px, ctx.stand(px, py) + (view.lift ?? 0) + 1.3, py);
      const a = lineGeo.getAttribute("position") as THREE.BufferAttribute;
      a.setXYZ(0, tip.x, tip.y, tip.z);
      a.setXYZ(1, f.x, water + 0.1 + dip, f.y);
      a.needsUpdate = true;
      line.visible = bobber.visible = true;
    },

    dispose() {
      ctx.group.remove(root);
      animalCards.dispose();
      cropCards.dispose();
      heartMat.dispose();
      lineGeo.dispose();
      (line.material as THREE.Material).dispose();
      bobber.geometry.dispose();
      bobberMat.dispose();
    },
  };
}
