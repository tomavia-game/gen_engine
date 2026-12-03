/**
 * V1 survival depth: animals, crop growth stages, the fishing line (docs/FLESHOUT.md).
 *
 * The 3D open-world renderer builds this layer once per world and calls it every frame.
 * The work package owns this file and any others it adds beside it; it does not edit
 * OpenWorld3D.ts. Return null when the game does not use the system.
 *
 * - Animals (entities of kind "creature") are claimed from the generic sprite path and
 *   drawn as upright cards: the library's art when it has a `creature:<id>` image, else a
 *   code-drawn animal in the colour its look tags name (fish never show; they live in
 *   the water). A tame animal carries a small heart.
 * - Crops near the player (`needs.crops`) are cards whose stalks grow with the stage.
 * - The fishing line: a line from the player to a bobber that dips and turns red on a bite.
 */
import * as THREE from "three";
import { Flag, type Creature, type EntityView, type SimEvent, type SimState } from "@gen/spec";
import type { OpenExtra, OpenExtraCtx } from "../extras";
import { drawAnimal, drawCrop, drawHeart, lookColor } from "./wildArt";

interface Card {
  sprite: THREE.Sprite;
  heart: THREE.Sprite | null;
  seen: boolean;
  /** Smoothed position: the sim moves animals a tile at a time between frames at low rates. */
  x: number;
  y: number;
}

export function wildExtra(ctx: OpenExtraCtx): OpenExtra | null {
  const spec = ctx.init.spec;
  const defs = new Map<string, Creature>((spec.creatures ?? []).map((c) => [c.id, c]));
  const hasCrops = (spec.blocks ?? []).some((b) => b.kind === "crop");
  const hasRod = spec.items.some((i) => i.kind === "tool" && i.ref === "rod");
  if (!defs.size && !hasCrops && !hasRod) return null;

  const root = new THREE.Group();
  root.name = "wild";
  ctx.group.add(root);
  const tex = ctx.init.tex;
  const mats = new Map<string, THREE.SpriteMaterial>();
  const mat = (key: string, make: () => HTMLCanvasElement | THREE.Texture): THREE.SpriteMaterial => {
    let m = mats.get(key);
    if (!m) {
      const t = make();
      m = new THREE.SpriteMaterial({ map: t instanceof THREE.Texture ? t : tex.canvas(`wild:${key}`, () => t), transparent: true, alphaTest: 0.2, depthWrite: true });
      mats.set(key, m);
    }
    return m;
  };
  const animalMat = (c: Creature): THREE.SpriteMaterial => {
    const lib = ctx.init.lib.texture(`creature:${c.id}`);
    const art = lib ? tex.three(lib.tex) : null;
    // Library art arrives late: key by whether it is in, so the code-drawn card gives way to it.
    return mat(`animal:${c.id}:${art ? "lib" : "ph"}`, () => art ?? drawAnimal(c.kind, lookColor(c.look?.tags ?? c.name)));
  };
  const heartMat = () => mat("heart", () => drawHeart());

  const animals = new Map<number, Card>();
  const crops = new Map<string, THREE.Sprite>();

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

  const size = (c: Creature | undefined, e: EntityView): number => {
    const base = Math.max(0.7, Math.max(e.w, e.h) * 1.6);
    return c?.kind === "steed" ? base * 1.5 : c?.kind === "pet" ? base * 0.8 : base;
  };

  return {
    claims: (e) => e.kind === "creature",

    prepare(state: SimState, _events: readonly SimEvent[], _alpha: number, dt: number) {
      t += dt;
      for (const c of animals.values()) c.seen = false;
      for (const e of state.entities) {
        if (e.kind !== "creature") continue;
        const c = defs.get(e.ref);
        if (c?.kind === "fish") continue;
        let card = animals.get(e.id);
        if (!card) {
          const sprite = new THREE.Sprite(c ? animalMat(c) : heartMat());
          sprite.center.set(0.5, 0);
          root.add(sprite);
          card = { sprite, heart: null, seen: true, x: e.x, y: e.y };
          animals.set(e.id, card);
        }
        card.seen = true;
        const k = Math.min(1, dt * 14);
        card.x += (e.x - card.x) * k;
        card.y += (e.y - card.y) * k;
        if (Math.hypot(e.x - card.x, e.y - card.y) > 4) (card.x = e.x), (card.y = e.y);
        if (c) {
          const m = animalMat(c);
          if (card.sprite.material !== m) card.sprite.material = m;
        }
        const s = size(c, e);
        // Facing: mirror the card when the animal heads left on screen (code-drawn art faces right).
        const left = Math.cos(e.dir) < -0.2;
        card.sprite.scale.set(left ? -s : s, s * 0.8, 1);
        const gy = ctx.stand(card.x, card.y) + e.z;
        card.sprite.position.set(card.x, gy, card.y);
        const tame = (e.flags & Flag.Tame) !== 0;
        if (tame && !card.heart) {
          card.heart = new THREE.Sprite(heartMat());
          card.heart.scale.set(0.35, 0.35, 1);
          root.add(card.heart);
        }
        if (card.heart) {
          card.heart.visible = tame;
          card.heart.position.set(card.x, gy + s * 0.8 + 0.25 + Math.sin(t * 3) * 0.05, card.y);
        }
      }
      for (const [id, c] of animals) if (!c.seen) {
        root.remove(c.sprite);
        if (c.heart) root.remove(c.heart);
        animals.delete(id);
      }

      // Crops: one card per planted tile in view, drawn for its stage.
      const flat = state.open?.needs?.crops ?? [];
      const live = new Set<string>();
      for (let i = 0; i + 3 < flat.length; i += 4) {
        const x = flat[i]!, y = flat[i + 1]!, stage = flat[i + 2]!, stages = flat[i + 3]!;
        const key = `${x},${y}`;
        live.add(key);
        const m = mat(`crop:${stage}:${stages}`, () => drawCrop(stage, stages));
        let s = crops.get(key);
        if (!s) {
          s = new THREE.Sprite(m);
          s.center.set(0.5, 0);
          root.add(s);
          crops.set(key, s);
        }
        s.material = m;
        s.scale.set(0.9, 0.9, 1);
        s.position.set(x + 0.5, ctx.ground(x + 0.5, y + 0.5), y + 0.5);
      }
      for (const [k, s] of crops) if (!live.has(k)) {
        root.remove(s);
        crops.delete(k);
      }
    },

    finish(state: SimState, _dt: number, px: number, py: number) {
      const f = state.open?.needs?.fishing;
      if (!f) {
        line.visible = bobber.visible = false;
        return;
      }
      const bite = f.state === "bite";
      const water = ctx.ground(f.x, f.y);
      const dip = bite ? -0.08 + Math.sin(t * 22) * 0.06 : Math.sin(t * 2.5) * 0.03;
      bobber.position.set(f.x, water + 0.06 + dip, f.y);
      bobberMat.color.setHex(bite ? 0xe03020 : 0xffffff);
      const a = lineGeo.getAttribute("position") as THREE.BufferAttribute;
      a.setXYZ(0, px, ctx.stand(px, py) + 1.3, py);
      a.setXYZ(1, f.x, water + 0.1 + dip, f.y);
      a.needsUpdate = true;
      line.visible = bobber.visible = true;
    },

    dispose() {
      ctx.group.remove(root);
      for (const m of mats.values()) m.dispose();
      lineGeo.dispose();
      (line.material as THREE.Material).dispose();
      bobber.geometry.dispose();
      bobberMat.dispose();
    },
  };
}
