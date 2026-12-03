/**
 * D2: what the player just got, shown in the world (docs/FLESHOUT.md). A picked-up item (a
 * pickup, a found stash or note, a gathered drop) or a caught fish rises from where it was
 * taken as an upright card of its library picture (`item:<id>`, else the code-drawn item),
 * grows, hangs a moment over the player's head and shrinks away. The HUD already says what it
 * was in words; this is the picture, so food, seeds, armour and notes from the library read
 * as themselves in every camera.
 *
 * In first person a pop is lifted to sit in front of the eye rather than at the player's feet,
 * and nothing is drawn closer than an arm's length to the camera.
 */
import * as THREE from "three";
import type { SimEvent, SimState } from "@gen/spec";
import { itemArt } from "../../../assets/placeholders";
import { DynCards } from "../crowd";
import type { OpenExtra, OpenExtraCtx } from "../extras";

/** Seconds a pop lasts. */
export const POP_LIFE = 1.1;
/** At most this many at once (a stash of five things pops five, staggered). */
export const POP_MAX = 6;

/**
 * A pop's rise above where it started (tiles) and its size (0 to 1) at `t` seconds: grows in
 * quickly, rises and slows, holds, and shrinks away at the end. Pure, for tests.
 */
export function popShape(t: number): { rise: number; size: number } {
  if (t < 0 || t >= POP_LIFE) return { rise: 0, size: 0 };
  const k = t / POP_LIFE;
  const rise = 1.1 * (1 - (1 - k) * (1 - k));
  const grow = Math.min(1, t / 0.15);
  const shrink = k > 0.8 ? (1 - k) / 0.2 : 1;
  return { rise, size: grow * shrink };
}

interface Pop {
  item: string;
  x: number;
  y: number;
  z: number;
  t: number;
}

export function itemsExtra(ctx: OpenExtraCtx): OpenExtra | null {
  if (typeof document === "undefined") return null;
  const { lib, tex, shared } = ctx.init;
  const accent = 0xf0c040;
  const cards = new DynCards(shared, { lean: 0, castShadow: false });
  cards.group.renderOrder = 6;
  ctx.group.add(cards.group);
  const pops: Pop[] = [];
  const white = { r: 1, g: 1, b: 1 };
  const fwd = new THREE.Vector3();

  const push = (item: string, x: number, y: number, z: number, delay: number) => {
    if (pops.length >= POP_MAX) pops.shift();
    pops.push({ item, x, y, z, t: -delay });
  };

  return {
    prepare(state: SimState, events: readonly SimEvent[], _alpha: number, dt: number) {
      const me = state.entities.find((e) => e.id === state.player.entity);
      const view = ctx.view();
      const lift = view.lift ?? 0;
      let n = 0;
      for (const ev of events) {
        if (ev.t === "pickup") {
          const z = ctx.stand(ev.x, ev.y) + (Math.hypot(ev.x - (me?.x ?? ev.x), ev.y - (me?.y ?? ev.y)) < 2 ? lift : 0);
          push(ev.item, ev.x, ev.y, z + 0.4, n++ * 0.18);
        } else if (ev.t === "fish" && ev.state === "catch" && me && !events.some((x) => x.t === "pickup" && x.item === ev.item)) {
          // A catch gives its drops as pickups at the float; pop the fish only when it did not.
          push(ev.item, me.x, me.y, ctx.stand(me.x, me.y) + lift + 0.6, 0);
        }
      }
      cards.begin();
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i]!;
        p.t += dt;
        if (p.t >= POP_LIFE) {
          pops.splice(i, 1);
          continue;
        }
        const { rise, size } = popShape(p.t);
        if (size <= 0) continue;
        const key = `item:${p.item}`;
        const v = lib.visual(key, `ph:${key}`, () => itemArt(p.item, accent));
        const f = tex.frames(v, key).idle?.[0];
        if (!f) continue;
        let x = p.x, y = p.y, z = p.z + rise;
        if (view.mode === "first") {
          // At the player's own feet the pop would be under the eye: show it ahead, at eye height.
          const cam = view.camera;
          if (Math.hypot(x - cam.position.x, y - cam.position.z) < 1.5) {
            cam.getWorldDirection(fwd);
            const h = Math.hypot(fwd.x, fwd.z) || 1;
            x = cam.position.x + (fwd.x / h) * 1.4;
            y = cam.position.z + (fwd.z / h) * 1.4;
            z = cam.position.y - 0.25 + rise * 0.3;
          }
        }
        const s = 0.7 * size;
        cards.add(f.tex, { x, y, z, w: (s * f.w) / Math.max(1, f.h), h: s, uv: f.uv, ax: 0.5, ay: 0.5, flip: false, ...white });
      }
      cards.end();
    },

    dispose() {
      ctx.group.remove(cards.group);
      cards.dispose();
    },
  };
}
