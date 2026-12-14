/**
 * A player who cannot plan (stream G; docs/feedback/streams/g-difficulty.md, "A player who cannot plan").
 *
 * The human model's usual dodge (dodge.ts, and the quick planner in combat.ts) tries candidate inputs on a copy
 * of the game, or against the predicted shapes of every warning, and picks one that works. A person does neither:
 * they see a warning, and after their reaction time they get out of it the shortest way they can see. A scripted
 * player in the real browser that can only do that lost the Bit Bounce boss 46 times out of 46 while the planning
 * profile won it at the first try. `Human` with `plain: true` fights like that script:
 *
 * - a noticed warning (combat.ts's `notice`: the profile's chance to notice it and its reaction time) is left by
 *   the shorter way along the axis (side view) or of eight directions (top view), measured from where the player
 *   stands, never through a wall; the choice is made once per warning and kept (a person commits), and now and then
 *   it is the wrong way (the profile's wrong-press rate for a warning that well known);
 * - in side view, a band on the floor too wide to run out of in time is jumped from where the player stands, when
 *   its fill says it is about to land; a charging body coming along the floor is jumped when it is two to four
 *   tiles away, pressing towards it (as the scripted player does);
 * - a shot coming at the player is jumped (side view) or stepped away from across its path (top view);
 * - a hostile body on top of the player is walked away from.
 *
 * Nothing here looks ahead: no copy of the game, no scoring of options against predicted hits, no platform or wall
 * jumps, no dash dodges (all things a person learns only by seeing them work; leaving that learning out is the
 * stricter choice). The hands (`Human.filter`) still add movement latency, timing error and wrong presses, and the
 * fight's own spacing and attack offers (combat.ts) still apply, so the person attacks when in reach at the
 * profile's press gap and uptime. Every random number comes from the person's own seeded generator.
 */
import { Flag, type EntityView, type GameSpec, type Sim, type SimEvent, type Telegraph } from "@gen/spec";
import type { Human } from "./human";

/** One noticed warning, as combat.ts collects it. */
export interface PlainTell {
  /** Stable key of the warning while it shows (the notice key). */
  key: string;
  tg: Telegraph;
  /** Seconds until it lands, estimated from its fill rate. */
  left: number;
  /** The hostile whose own body the warning starts at (a charge). */
  body?: EntityView;
  /** How well the person knew this kind of warning when it appeared (0..1). */
  fam: number;
}

export interface PlainView {
  side: boolean;
  /** The player's body centre (side view: y is the middle of the body, as combat.ts measures). */
  px: number;
  py: number;
  me: EntityView;
  tick: number;
  tells: PlainTell[];
  /** Hostile shots the person has noticed. */
  shots: EntityView[];
  /** Every entity in the area (for bodies and charges the person can see). */
  entities: readonly EntityView[];
  /** Side view: how high a jump from the floor goes, in tiles. */
  jumpHeight: number;
  /** Run (side) or walk (top) speed, tiles per second. */
  speed: number;
  inside(tg: Telegraph, x: number, y: number, pad: number): boolean;
  solidAt(x: number, y: number): boolean;
  bodyY(e: EntityView): number;
}

export interface PlainMove {
  move: { x: number; y: number };
  jump: boolean;
}

/** A person cannot judge where a drawn shape ends: they treat this much (tiles) around it as inside, and leave by that margin. */
const PAD = 1.2;
/** Seconds a person keeps running from a warning once they set off (the scripted player's 0.6 to 0.9 s). */
const FLEE = 0.6;
const FLEE_SPREAD = 0.3;
/** Farthest a way out is looked for (tiles). */
const LOOK = 10;
/** A band on the floor wider than this many seconds of running is jumped instead of run out of. */
const RUN_OUT = 0.55;
/** The jump for a band is pressed when this many seconds are left (the person times it by the fill). */
const BAND_JUMP = 0.3;
/** A charging body is jumped when its near edge is this many tiles away, plus up to `CHARGE_SPREAD` more. */
const CHARGE_AT = 2;
const CHARGE_SPREAD = 2;
/** A shot is jumped (side) or side-stepped (top) when it is this close and coming. */
const SHOT_NEAR = 4;
/** A hostile body this close (gap between bodies, tiles) is walked away from. */
const TOUCH = 0.3;

/**
 * Does a warning, as this person reads it, cover a point? One they know (familiarity at least `READ`) by its drawn
 * shape with the margin; one they do not yet know by its whole reach around where it starts, whatever its
 * direction: a person who has not seen a cone or a line land does not yet trust that it hits only where it points.
 */
const READ = 0.5;
function covers(v: PlainView, d: PlainTell, x: number, y: number): boolean {
  if (d.fam >= READ || d.tg.shape === "circle" || d.tg.shape === "ring") return v.inside(d.tg, x, y, PAD);
  return Math.hypot(x - d.tg.x, y - d.tg.y) <= d.tg.r + PAD;
}

const DIRS8: readonly [number, number][] = Array.from({ length: 8 }, (_, k) => [Math.round(Math.cos((k * Math.PI) / 4) * 100) / 100, Math.round(Math.sin((k * Math.PI) / 4) * 100) / 100] as [number, number]);

/** What one person has decided about the warnings showing now; one per Combat. */
export class PlainDodge {
  /** Warning key -> the way out chosen when it was first acted on (kept while it shows). */
  private way = new Map<string, PlainMove & { band?: boolean }>();
  /** Charging body id -> the gap (tiles) at which this person jumps it, and whether they have. */
  private charge = new Map<number, { at: number; jumped: boolean }>();
  private shotWay = new Map<number, { x: number; y: number }>();
  private flee: { move: { x: number; y: number }; until: number } | null = null;
  /** Decisions made (for tests and tables). */
  decisions = 0;
  wrongWays = 0;

  constructor(private readonly human: Human) {}

  /** The move a person makes this tick, or null when nothing they have noticed calls for one. */
  decide(v: PlainView): PlainMove | null {
    const live = new Set(v.tells.map((d) => d.key));
    for (const k of this.way.keys()) if (!live.has(k)) this.way.delete(k);
    const grounded = (v.me.flags & Flag.Grounded) !== 0;

    // A charging body coming along the floor at the player (side view): jump it when it is close, pressing towards it.
    if (v.side) {
      const seen = new Set<number>();
      for (const e of v.entities) {
        if ((e.kind !== "boss" && e.kind !== "enemy") || e.hp <= 0 || e.anim !== "dash" || !(e.flags & Flag.Hostile)) continue;
        seen.add(e.id);
        const dx = e.x - v.px;
        const coming = Math.sign(e.vx) === Math.sign(dx) * -1 && Math.abs(e.vx) > 1;
        const level = Math.abs(v.bodyY(e) - v.py) < e.h / 2 + v.me.h / 2;
        if (!coming || !level) continue;
        let c = this.charge.get(e.id);
        if (!c) {
          c = { at: CHARGE_AT + CHARGE_SPREAD * this.human.rng.next(), jumped: false };
          this.charge.set(e.id, c);
        }
        const gap = Math.abs(dx) - e.w / 2 - v.me.w / 2;
        if (c.jumped || (gap < c.at && grounded)) {
          c.jumped = true;
          return { move: { x: Math.sign(dx), y: 0 }, jump: true };
        }
        // Waiting for it where they stand.
        return { move: { x: 0, y: 0 }, jump: false };
      }
      for (const id of this.charge.keys()) if (!seen.has(id)) this.charge.delete(id);
    }

    // Warnings the player stands in: the way out chosen when first acted on, kept while it shows.
    for (const d of v.tells) {
      const charge = v.side && d.body && (d.tg.shape === "line" || d.tg.shape === "rect");
      if (!covers(v, d, v.px, v.py)) {
        // Out of it: a person stops running from it (the fight's spacing takes over), but a charge's line that
        // does not cover them yet still means waiting for it.
        continue;
      }
      if (charge) return { move: { x: 0, y: 0 }, jump: false };
      let w = this.way.get(d.key);
      if (!w) {
        w = this.choose(v, d);
        this.way.set(d.key, w);
        this.decisions++;
        // Once running, a person keeps going for a beat; they do not stop at the shape's edge.
        if (!w.band) this.flee = { move: w.move, until: v.tick + Math.round((FLEE + FLEE_SPREAD * this.human.rng.next()) * 60) };
      }
      if (w.band) {
        // Stand, and jump as it lands.
        const jump = d.left <= BAND_JUMP && grounded;
        return { move: { x: 0, y: 0 }, jump };
      }
      return { move: { x: w.move.x, y: w.move.y }, jump: false };
    }

    // Still running from a warning they left (or that has landed).
    if (this.flee && v.tick < this.flee.until) return { move: { ...this.flee.move }, jump: false };
    this.flee = null;

    // Shots coming at the player.
    const liveShots = new Set<number>();
    for (const s of v.shots) {
      liveShots.add(s.id);
      const rx = v.px - s.x;
      const ry = v.py - s.y;
      if (Math.hypot(rx, ry) > SHOT_NEAR) continue;
      const sp = Math.hypot(s.vx, s.vy);
      if (sp < 0.5 || (rx * s.vx + ry * s.vy) / sp < 0) continue; // flying away
      if (v.side) {
        if (Math.abs(ry) < v.me.h / 2 + 0.4 && grounded) return { move: { x: 0, y: 0 }, jump: true };
        continue;
      }
      let w = this.shotWay.get(s.id);
      if (!w) {
        // Across its path, on the side the player already is.
        const cross = (s.vx * ry - s.vy * rx) >= 0 ? 1 : -1;
        w = { x: (-s.vy / sp) * cross, y: (s.vx / sp) * cross };
        if (this.human.rng.next() < this.human.wrongWayChance(0)) w = { x: -w.x, y: -w.y };
        this.shotWay.set(s.id, w);
      }
      return { move: w, jump: false };
    }
    for (const id of this.shotWay.keys()) if (!liveShots.has(id)) this.shotWay.delete(id);

    // A hostile body on top of the player: walk away from it.
    for (const e of v.entities) {
      if ((e.kind !== "boss" && e.kind !== "enemy") || e.hp <= 0 || !(e.flags & Flag.Hostile) || e.flags & Flag.Hidden) continue;
      const dx = v.px - e.x;
      const dy = v.py - v.bodyY(e);
      const gap = v.side ? Math.max(Math.abs(dx) - e.w / 2 - v.me.w / 2, Math.abs(dy) - e.h / 2 - v.me.h / 2) : Math.hypot(dx, dy) - Math.max(e.w, e.h) / 2 - 0.3;
      if (gap > TOUCH) continue;
      if (v.side) return { move: { x: Math.sign(dx) || 1, y: 0 }, jump: false };
      const n = Math.hypot(dx, dy) || 1;
      return { move: { x: dx / n, y: dy / n }, jump: false };
    }
    return null;
  }

  /** The way out of one warning: the shortest the person can see from where they stand, sometimes the wrong way. */
  private choose(v: PlainView, d: PlainTell): PlainMove & { band?: boolean } {
    const dirs: readonly [number, number][] = v.side ? [[-1, 0], [1, 0]] : DIRS8;
    let best: [number, number] | null = null;
    let bd = Infinity;
    const far: { dir: [number, number]; d: number }[] = [];
    for (const dir of dirs) {
      let out = Infinity;
      for (let s = 0.25; s <= LOOK; s += 0.25) {
        const x = v.px + dir[0] * s;
        const y = v.py + dir[1] * s;
        if (v.solidAt(x, y) || (v.side && v.solidAt(x, y + v.me.h / 2 - 0.1))) break; // a wall: no way out here
        if (!covers(v, d, x, y)) {
          out = s;
          break;
        }
      }
      far.push({ dir: dir as [number, number], d: out });
      if (out < bd) {
        bd = out;
        best = dir as [number, number];
      }
    }
    // Side view: a band on the floor too wide to run out of before it lands, and low enough to clear, is jumped.
    if (v.side && (d.tg.shape === "rect" || d.tg.shape === "line") && Math.abs(Math.sin(d.tg.dir)) < 0.2) {
      const top = d.tg.y - d.tg.w / 2;
      const feet = v.py + v.me.h / 2;
      const runnable = bd / Math.max(0.1, v.speed) <= Math.max(RUN_OUT, d.left);
      if (!runnable && feet - top < v.jumpHeight * 0.8) return { move: { x: 0, y: 0 }, jump: false, band: true };
    }
    if (!best) {
      // Walled in on every side the person looks: away from the warning's origin.
      const dx = v.px - d.tg.x;
      const dy = v.side ? 0 : v.py - d.tg.y;
      const n = Math.hypot(dx, dy) || 1;
      return { move: { x: dx / n || 1, y: dy / n }, jump: false };
    }
    let pick = best;
    if (this.human.rng.next() < this.human.wrongWayChance(d.fam)) {
      // The wrong way: the opposite (side) or the next shortest of the others (top).
      const others = far.filter((f) => f.dir !== best).sort((a, b) => a.d - b.d);
      const alt = v.side ? others[0] : others[Math.min(others.length - 1, 1 + Math.floor(this.human.rng.next() * 3))];
      if (alt) {
        pick = alt.dir;
        this.wrongWays++;
      }
    }
    return { move: { x: pick[0], y: pick[1] }, jump: false };
  }
}

/** Boss brain fields read for labels (packages/sim/src/boss/machine.ts). */
type BossBag = { st?: string; phase?: number; atk?: number };
type LiveEnt = { kind: string; ref: string; boss?: BossBag | null; ai?: { source?: unknown } } | undefined;

/**
 * Diagnostics for tables (never for decisions): health points the player lost in a boss fight by what took them,
 * the boss's attack pattern under way when its hit (or its shot's) landed, "contact" when the boss hit with no
 * attack under way (its body), "minions" for any other enemy and "world" for the rest. Pass `take` as the bot's
 * `onEvents` (with split.ts's tally if both are wanted).
 */
export function hurtByAttack(sim: Sim, spec: GameSpec): { byAttack: Record<string, number>; take: (ev: readonly SimEvent[]) => void } {
  const byAttack: Record<string, number> = {};
  const get = (id: number): LiveEnt => (sim as unknown as { get?: (id: number) => LiveEnt }).get?.(id);
  const take = (ev: readonly SimEvent[]) => {
    for (const x of ev) {
      if (x.t !== "player_hurt") continue;
      let e = get(x.src ?? 0);
      const src = typeof e?.ai?.source === "number" ? e.ai.source : 0;
      if (e && e.kind !== "boss" && e.kind !== "enemy" && src) e = get(src);
      let label = "world";
      if (e?.kind === "boss") {
        const b = e.boss ?? {};
        const atk = b.st === "attack" && (b.atk ?? -1) >= 0 ? spec.bosses.find((d) => d.id === e!.ref)?.phases[b.phase ?? 0]?.attacks[b.atk!] : undefined;
        label = atk ? atk.pattern : "contact";
      } else if (e?.kind === "enemy") label = "minions";
      byAttack[label] = (byAttack[label] ?? 0) + x.dmg;
    }
  };
  return { byAttack, take };
}
