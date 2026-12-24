import { Flag, type EntityView, type GameSpec, type Sim, type SimEvent, type Telegraph } from "@gen/spec";
import type { Human } from "./human";

export interface PlainTell {
  key: string;
  tg: Telegraph;
  left: number;
  body?: EntityView;
  fam: number;
}

export interface PlainView {
  side: boolean;
  px: number;
  py: number;
  me: EntityView;
  tick: number;
  tells: PlainTell[];
  shots: EntityView[];
  entities: readonly EntityView[];
  jumpHeight: number;
  speed: number;
  inside(tg: Telegraph, x: number, y: number, pad: number): boolean;
  solidAt(x: number, y: number): boolean;
  bodyY(e: EntityView): number;
}

export interface PlainMove {
  move: { x: number; y: number };
  jump: boolean;
}

const PAD = 1.2;
const FLEE = 0.6;
const FLEE_SPREAD = 0.3;
const LOOK = 10;
const RUN_OUT = 0.55;
const BAND_JUMP = 0.3;
const CHARGE_AT = 2;
const CHARGE_SPREAD = 2;
const SHOT_NEAR = 4;
const TOUCH = 0.3;

const READ = 0.5;
function covers(v: PlainView, d: PlainTell, x: number, y: number): boolean {
  if (d.fam >= READ || d.tg.shape === "circle" || d.tg.shape === "ring") return v.inside(d.tg, x, y, PAD);
  return Math.hypot(x - d.tg.x, y - d.tg.y) <= d.tg.r + PAD;
}

const DIRS8: readonly [number, number][] = Array.from({ length: 8 }, (_, k) => [Math.round(Math.cos((k * Math.PI) / 4) * 100) / 100, Math.round(Math.sin((k * Math.PI) / 4) * 100) / 100] as [number, number]);

export class PlainDodge {
  private way = new Map<string, PlainMove & { band?: boolean }>();
  private charge = new Map<number, { at: number; jumped: boolean }>();
  private shotWay = new Map<number, { x: number; y: number }>();
  private flee: { move: { x: number; y: number }; until: number } | null = null;
  decisions = 0;
  wrongWays = 0;

  constructor(private readonly human: Human) {}

  decide(v: PlainView): PlainMove | null {
    const live = new Set(v.tells.map((d) => d.key));
    for (const k of this.way.keys()) if (!live.has(k)) this.way.delete(k);
    const grounded = (v.me.flags & Flag.Grounded) !== 0;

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
        return { move: { x: 0, y: 0 }, jump: false };
      }
      for (const id of this.charge.keys()) if (!seen.has(id)) this.charge.delete(id);
    }

    for (const d of v.tells) {
      const charge = v.side && d.body && (d.tg.shape === "line" || d.tg.shape === "rect");
      if (!covers(v, d, v.px, v.py)) {
        continue;
      }
      if (charge) return { move: { x: 0, y: 0 }, jump: false };
      let w = this.way.get(d.key);
      if (!w) {
        w = this.choose(v, d);
        this.way.set(d.key, w);
        this.decisions++;
        if (!w.band) this.flee = { move: w.move, until: v.tick + Math.round((FLEE + FLEE_SPREAD * this.human.rng.next()) * 60) };
      }
      if (w.band) {
        const jump = d.left <= BAND_JUMP && grounded;
        return { move: { x: 0, y: 0 }, jump };
      }
      return { move: { x: w.move.x, y: w.move.y }, jump: false };
    }

    if (this.flee && v.tick < this.flee.until) return { move: { ...this.flee.move }, jump: false };
    this.flee = null;

    const liveShots = new Set<number>();
    for (const s of v.shots) {
      liveShots.add(s.id);
      const rx = v.px - s.x;
      const ry = v.py - s.y;
      if (Math.hypot(rx, ry) > SHOT_NEAR) continue;
      const sp = Math.hypot(s.vx, s.vy);
      if (sp < 0.5 || (rx * s.vx + ry * s.vy) / sp < 0) continue;
      if (v.side) {
        if (Math.abs(ry) < v.me.h / 2 + 0.4 && grounded) return { move: { x: 0, y: 0 }, jump: true };
        continue;
      }
      let w = this.shotWay.get(s.id);
      if (!w) {
        const cross = (s.vx * ry - s.vy * rx) >= 0 ? 1 : -1;
        w = { x: (-s.vy / sp) * cross, y: (s.vx / sp) * cross };
        if (this.human.rng.next() < this.human.wrongWayChance(0)) w = { x: -w.x, y: -w.y };
        this.shotWay.set(s.id, w);
      }
      return { move: w, jump: false };
    }
    for (const id of this.shotWay.keys()) if (!liveShots.has(id)) this.shotWay.delete(id);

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
        if (v.solidAt(x, y) || (v.side && v.solidAt(x, y + v.me.h / 2 - 0.1))) break;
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
    if (v.side && (d.tg.shape === "rect" || d.tg.shape === "line") && Math.abs(Math.sin(d.tg.dir)) < 0.2) {
      const top = d.tg.y - d.tg.w / 2;
      const feet = v.py + v.me.h / 2;
      const runnable = bd / Math.max(0.1, v.speed) <= Math.max(RUN_OUT, d.left);
      if (!runnable && feet - top < v.jumpHeight * 0.8) return { move: { x: 0, y: 0 }, jump: false, band: true };
    }
    if (!best) {
      const dx = v.px - d.tg.x;
      const dy = v.side ? 0 : v.py - d.tg.y;
      const n = Math.hypot(dx, dy) || 1;
      return { move: { x: dx / n || 1, y: dy / n }, jump: false };
    }
    let pick = best;
    if (this.human.rng.next() < this.human.wrongWayChance(d.fam)) {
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

type BossBag = { st?: string; phase?: number; atk?: number };
type LiveEnt = { kind: string; ref: string; boss?: BossBag | null; ai?: { source?: unknown } } | undefined;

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
