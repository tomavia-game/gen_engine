/**
 * spikes: ground erupts where it was marked.
 *
 * Side view: the arena floor is cut into two-tile strips; every other strip
 * is marked with a rect telegraph and erupts for a moment (jump them or stand
 * on an unmarked strip). Power 3+ follows with the other strips, told only
 * once the first spikes have gone down, so stepping across is always safe.
 *
 * Top view: lines of spikes from the boss to the arena edge, one aimed at the
 * player and the others evenly around; power 3+ adds a rotated second set,
 * power 4+ also erupts a patch under the player. Each line or patch is
 * marked first.
 */
import { Team, type Entity } from "../../entity";
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, halt, sense, tellReady } from "../../ai/helpers";
import { mainTell } from "../../ai/kit";
import { spawnZone } from "../../combat/zones";
import { MASK } from "../../world/grid";
import { atkDamage } from "../helpers";
import { arenaFloor, arenaOf, endAll, tellMany } from "../kit";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

const STRIP = 2;
export const SPIKE_HOLD = 0.6;
const SPIKE_R = 0.55;
const PATCH_R = 1.3;

type Piece = { kind: "strip" | "line" | "patch"; x: number; y: number; len: number; dir: number };

function plan(b: Entity, g: Game, atk: BossAttack, wave: number): Piece[] {
  const a = arenaOf(b, g);
  const out: Piece[] = [];
  if (g.side) {
    const first = b.boss!.pat.parity as number;
    for (let x = a.x, i = 0; x < a.x + a.w - 0.5; x += STRIP, i++) {
      if ((i + first + wave) % 2) continue;
      const len = Math.min(STRIP, a.x + a.w - x);
      out.push({ kind: "strip", x, y: arenaFloor(b, g, x + len / 2), len, dir: 0 });
    }
    return out;
  }
  sense(b, g);
  const n = 3 + (atk.power >= 4 ? 1 : 0);
  const base = aimAtPlayer(b) + (wave ? Math.PI / n : 0);
  for (let k = 0; k < n; k++) {
    const dir = base + (k * Math.PI * 2) / n;
    const start = b.w * 0.5 + 0.4;
    const len = Math.max(1, g.grid.castDist(b.x, b.y, dir, Math.hypot(a.w, a.h), MASK.walker) - start);
    out.push({ kind: "line", x: b.x + Math.cos(dir) * start, y: b.y + Math.sin(dir) * start, len, dir });
  }
  if (atk.power >= 4) out.push({ kind: "patch", x: g.player.x, y: g.player.y, len: PATCH_R, dir: 0 });
  return out;
}

function tell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  const p = b.boss!.pat;
  const pieces = plan(b, g, atk, p.wave);
  p.pieces = pieces;
  tellMany(g, b, atk, pieces.map((s) => {
    if (s.kind === "strip") return ["rect", s.x, s.y - 0.5, s.len, 1.0, 0] as ["rect", number, number, number, number, number];
    if (s.kind === "patch") return ["circle", s.x, s.y, s.len, 0, 0] as ["circle", number, number, number, number, number];
    return ["rect", s.x, s.y, s.len, 1.1, s.dir] as ["rect", number, number, number, number, number];
  }), mul);
}

function erupt(b: Entity, g: Game, atk: BossAttack): void {
  const dmg = atkDamage(g, b, atk);
  const o = { team: Team.Hostile, dmg, element: atk.element, life: SPIKE_HOLD, period: 0.2, source: b.id };
  for (const s of b.boss!.pat.pieces as Piece[]) {
    if (s.kind === "patch") {
      spawnZone(g, "spikes", s.x, s.y, s.len, o);
      continue;
    }
    const step = s.kind === "strip" ? 1 : 0.8;
    for (let d = step / 2; d < s.len; d += step) {
      const x = s.x + Math.cos(s.dir) * d;
      const y = s.kind === "strip" ? s.y - SPIKE_R : s.y + Math.sin(s.dir) * d;
      spawnZone(g, "spikes", x, y, SPIKE_R, o);
    }
  }
  g.shake(0.2);
  g.emit({ t: "attack", id: b.id, weapon: b.ref, kind: "spikes", x: b.x, y: b.y, dir: 0, combo: 0 });
}

export const spikes: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    b.boss!.pat = { wave: 0, waves: atk.power >= 3 ? 2 : 1, parity: g.rand() < 0.5 ? 0 : 1, pieces: [], wait: 0 };
    tell(b, g, atk, 1);
    b.anim = "cast";
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const tg = mainTell(b);
    if (tg) {
      if (!tellReady(tg)) return false;
      endAll(b, 0.1);
      erupt(b, g, atk);
      p.wave++;
      p.wait = SPIKE_HOLD;
      b.anim = "attack";
      return false;
    }
    p.wait -= g.dt;
    if (p.wait > 0) return false;
    if (p.wave >= p.waves) return true;
    tell(b, g, atk, 0.75);
    return false;
  },
};
