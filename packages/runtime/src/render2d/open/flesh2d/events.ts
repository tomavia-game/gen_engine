/**
 * One-shot effects of the fleshed-out open-world events in the 2D fallback (docs/FLESHOUT.md):
 * mining chips and debris, climbing dust, a zip line's streak, a door flash, a race gate's
 * ring, a found secret's glint, a grown crop's sparkle, a tamed animal's hearts, a companion
 * joining or going down, a street event starting, and the fishing splash and catch.
 *
 * Runs on the shared effect emitters of render2d/fx.ts through the narrow `FleshFx` sink, so
 * the presentation probes can record what it does. Events without a place (tame, fish,
 * companion) are placed from the state: the animal, the bobber, the companion.
 */
import { Flag, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import { darken, lighten, mix } from "../../../assets/color";
import { blockColor, oreColor } from "../paint";

/** The emitters of render2d/fx.ts this module uses (Fx satisfies it). */
export interface FleshFx {
  dust(x: number, y: number, n: number, spread: number, up: number, dirX?: number, size?: number): void;
  sparks(x: number, y: number, color: number, n: number, speed?: number, dir?: number, cone?: number): void;
  ring(x: number, y: number, color: number, r0: number, r1: number, life?: number, add?: boolean, alpha?: number): void;
  glow(x: number, y: number, color: number, r: number, life: number, alpha?: number): void;
  stars(x: number, y: number, color: number, n: number, spread?: number, up?: number): void;
  debris(x: number, y: number, color: number, n: number): void;
  droplets(x: number, y: number, color: number, n: number): void;
  readonly lights: { x: number; y: number; r: number; color: number; life: number; max: number }[];
  handle(ev: SimEvent): void;
}

export interface FleshWorld {
  state: SimState;
  spec: GameSpec;
  /** Water colour of the scene, for splashes. */
  water: number;
  /** Where the bobber last floated, for a catch or a miss after the line is gone. */
  bobber: { x: number; y: number } | null;
  /** Open sky between islands (assets/skyFloor.ts skyTest): no splash there. */
  sky?: ((x: number, y: number) => boolean) | null;
}

export const COL = {
  ally: 0x5fe08f,
  down: 0xff5a4a,
  tame: 0xff6f91,
  event: 0x5cc8ff,
  gate: 0xffd84a,
  secret: 0xfff0a0,
  door: 0xffd58a,
  zip: 0xcfe8ff,
  grown: 0xf4d35e,
} as const;

/** The colour of a block's chips and dust: its ore fleck for ore, else its surface tone. */
export function blockTone(spec: Pick<GameSpec, "blocks">, id: string): number {
  const b = spec.blocks?.find((s) => s.id === id);
  const words = `${b?.name ?? ""} ${b?.look.tags ?? ""}`.toLowerCase();
  const kind = b?.kind ?? "";
  if (kind === "tree") return 0x8a5a32;
  if (kind === "plant" || kind === "crop") return /gold|wheat|ripe/.test(words) ? 0xd8b040 : 0x5f9a3a;
  const base = blockColor(kind, words, id);
  return kind === "ore" ? mix(base, oreColor(words, id), 0.5) : base;
}

function nearestEntity(state: SimState, test: (flags: number, ref: string, kind: string) => boolean): { x: number; y: number } | null {
  const me = state.entities.find((e) => e.id === state.player.entity);
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (const e of state.entities) {
    if (!test(e.flags, e.ref, e.kind)) continue;
    const d = me ? (e.x - me.x) ** 2 + (e.y - me.y) ** 2 : 0;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function playerAt(state: SimState): { x: number; y: number } | null {
  return state.entities.find((e) => e.id === state.player.entity) ?? null;
}

/** Fire the effects of one event. Returns how many effect calls it made (0: not one of these events). */
export function fleshEvent(fx: FleshFx, ev: SimEvent, w: FleshWorld): number {
  let n = 0;
  const call = (f: () => void) => {
    f();
    n++;
  };
  switch (ev.t) {
    case "block": {
      const cx = ev.x + 0.5, cy = ev.y + 0.5;
      const col = blockTone(w.spec, ev.block);
      if (ev.state === "hit") {
        // Chips fly and the tile flashes where it cracks; more chips as it nears breaking.
        call(() => fx.debris(cx, cy, col, 3 + Math.round(4 * Math.max(0, Math.min(1, ev.progress)))));
        call(() => fx.sparks(cx, cy - 0.2, lighten(col, 0.5), 4, 6));
        call(() => fx.glow(cx, cy, 0xffffff, 0.5, 0.1, 0.55));
      } else if (ev.state === "mined") {
        call(() => fx.debris(cx, cy, col, 14));
        call(() => fx.debris(cx, cy, darken(col, 0.3), 6));
        call(() => fx.dust(cx, cy + 0.3, 10, 1.4, 1, 0, 0.45));
        call(() => fx.ring(cx, cy, lighten(col, 0.4), 0.2, 1.1, 0.3, false, 0.6));
        call(() => fx.handle({ t: "shake", amount: 0.4 }));
      } else {
        // Placed: a puff where it lands.
        call(() => fx.dust(cx, cy + 0.35, 7, 1.2, 0.6, 0, 0.35));
        call(() => fx.ring(cx, cy, lighten(col, 0.5), 0.3, 0.9, 0.25, false, 0.55));
      }
      break;
    }
    case "climb":
      if (ev.state === "zip") {
        call(() => fx.sparks(ev.x, ev.y - 0.6, COL.zip, 10, 7));
        call(() => fx.ring(ev.x, ev.y - 0.6, COL.zip, 0.2, 1, 0.3, true, 0.7));
      } else if (ev.state === "vault") {
        call(() => fx.dust(ev.x, ev.y, 6, 1, 0.6, 0, 0.32));
      } else {
        // A scuff of dust at the wall foot (up) or the landing (down), and a pale ring: a level changed.
        call(() => fx.dust(ev.x, ev.y, ev.state === "down" ? 9 : 6, 1.2, 0.5, 0, 0.36));
        call(() => fx.ring(ev.x, ev.y - 0.3, 0xffffff, 0.2, 1, 0.3, true, 0.5));
      }
      break;
    case "race":
      call(() => fx.ring(ev.x, ev.y, COL.gate, 0.4, 2.6, 0.5, true, 0.95));
      call(() => fx.ring(ev.x, ev.y, 0xffffff, 0.3, 1.6, 0.3, true, 0.8));
      call(() => fx.stars(ev.x, ev.y, COL.gate, 12, 1.4, 1.5));
      call(() => fx.lights.push({ x: ev.x, y: ev.y, r: 5, color: COL.gate, life: 0, max: 0.5 }));
      break;
    case "secret":
      call(() => fx.glow(ev.x + 0.5, ev.y + 0.5, COL.secret, 1.1, 0.6, 1));
      call(() => fx.stars(ev.x + 0.5, ev.y + 0.3, COL.secret, 16, 1, 2.5));
      call(() => fx.ring(ev.x + 0.5, ev.y + 0.5, COL.secret, 0.2, 1.6, 0.45, true, 0.9));
      call(() => fx.lights.push({ x: ev.x + 0.5, y: ev.y + 0.5, r: 4.5, color: COL.secret, life: 0, max: 0.9 }));
      break;
    case "building":
      // A warm flash at the door, as light spills out of (or after) the opened door.
      call(() => fx.glow(ev.x, ev.y, COL.door, 1, 0.35, 0.9));
      call(() => fx.ring(ev.x, ev.y, COL.door, 0.3, 1.3, 0.3, true, 0.7));
      call(() => fx.dust(ev.x, ev.y + 0.2, 4, 0.8, 0.3, 0, 0.3));
      call(() => fx.lights.push({ x: ev.x, y: ev.y, r: 3.5, color: COL.door, life: 0, max: 0.45 }));
      break;
    case "grown":
      call(() => fx.stars(ev.x + 0.5, ev.y + 0.2, COL.grown, 8, 0.7, 1.6));
      call(() => fx.glow(ev.x + 0.5, ev.y + 0.3, COL.grown, 0.7, 0.4, 0.7));
      break;
    case "world_event":
      if (ev.state === "start") {
        call(() => fx.ring(ev.x, ev.y, COL.event, 0.4, 3, 0.6, true, 0.9));
        call(() => fx.lights.push({ x: ev.x, y: ev.y, r: 5, color: COL.event, life: 0, max: 0.8 }));
      }
      break;
    case "tame": {
      const a = nearestEntity(w.state, (f, ref) => ref === ev.creature && (f & Flag.Tame) !== 0)
        ?? nearestEntity(w.state, (_f, ref) => ref === ev.creature);
      if (!a) break;
      call(() => fx.stars(a.x, a.y - 0.8, COL.tame, 14, 0.8, 2.2));
      call(() => fx.ring(a.x, a.y - 0.4, COL.tame, 0.2, 1.4, 0.4, true, 0.85));
      break;
    }
    case "companion": {
      const c = w.state.open?.companions?.find((x) => x.npc === ev.npc);
      const e = (c?.entity ? w.state.entities.find((x) => x.id === c.entity) : undefined)
        ?? w.state.entities.find((x) => x.kind === "npc" && x.ref === ev.npc)
        ?? (ev.state === "left" ? null : playerAt(w.state));
      if (!e) break;
      if (ev.state === "down") {
        call(() => fx.ring(e.x, e.y - 0.4, COL.down, 0.2, 1.4, 0.4, true, 0.9));
        call(() => fx.sparks(e.x, e.y - 0.6, COL.down, 8, 6));
      } else if (ev.state === "left") {
        call(() => fx.dust(e.x, e.y, 6, 1, 0.5));
      } else {
        call(() => fx.ring(e.x, e.y - 0.4, COL.ally, 0.2, 1.5, 0.4, true, 0.9));
        call(() => fx.stars(e.x, e.y - 1, COL.ally, 8, 0.7, 1.5));
      }
      break;
    }
    case "fish": {
      const f = w.state.open?.needs?.fishing;
      const b = f ? { x: f.x, y: f.y } : w.bobber ?? playerAt(w.state);
      if (!b) break;
      const water = lighten(w.water, 0.45);
      // Over open sky there is no water to splash: only the catch's stars at the player.
      if (w.sky?.(b.x, b.y)) {
        const p = playerAt(w.state);
        if (ev.state === "catch" && p) call(() => fx.stars(p.x, p.y - 1.4, 0x9fdcff, 10, 0.6, 1.8));
        break;
      }
      if (ev.state === "cast") call(() => fx.ring(b.x, b.y, 0xffffff, 0.1, 0.8, 0.45, false, 0.7));
      else if (ev.state === "bite") {
        call(() => fx.droplets(b.x, b.y, water, 8));
        call(() => fx.ring(b.x, b.y, 0xffffff, 0.15, 1, 0.35, false, 0.85));
      } else if (ev.state === "miss") call(() => fx.ring(b.x, b.y, water, 0.1, 0.7, 0.5, false, 0.5));
      else {
        call(() => fx.droplets(b.x, b.y, water, 14));
        call(() => fx.ring(b.x, b.y, 0xffffff, 0.2, 1.3, 0.4, false, 0.9));
        const p = playerAt(w.state);
        if (p) call(() => fx.stars(p.x, p.y - 1.4, 0x9fdcff, 10, 0.6, 1.8));
      }
      break;
    }
  }
  return n;
}
