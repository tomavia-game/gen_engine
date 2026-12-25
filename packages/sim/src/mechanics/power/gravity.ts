import { Flag, GRAVITY_TUNING, SIDE, type InputFrame } from "@gen/spec";
import { setAnim, setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { walkSide } from "../../ai/helpers";
import { HIT_D, moveBody, supported } from "../../world/collide";
import { blocks, MASK } from "../../world/grid";
import { registerPower } from "./registry";
import type { PowerContext } from "./types";
import { turnedGrid } from "./turned";

export function ceilingOver(g: Game, x: number, top: number, w: number): number {
  let best = Infinity;
  const c0 = Math.floor(x - w / 2 + 1e-3);
  const c1 = Math.floor(x + w / 2 - 1e-3);
  for (let c = c0; c <= c1; c++)
    for (let r = Math.floor(top - 1e-3), n = 0; n <= GRAVITY_TUNING.ceiling && r >= 0; r--, n++)
      if (blocks(g.grid.at(c, r), MASK.player)) {
        best = Math.min(best, top - r - 1);
        break;
      }
  return best;
}

const hasCeiling = (g: Game): boolean => ceilingOver(g, g.player.x, g.player.y - g.player.h, g.player.w) < Infinity;

function letGo(g: Game, on: boolean): void {
  const p = g.player;
  const P = g.d.pl;
  g.flipped = on;
  setFlag(p, Flag.Flipped, on);
  p.grounded = false;
  p.groundRef = 0;
  p.vy = 0;
  P.coyote = 0;
  P.jumping = false;
  P.climbing = false;
  P.pound = 0;
  P.dashT = 0;
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "enemy") {
    const over = on && turns(g, e);
    if (over !== !!e.ai.turned) {
      e.ai.turned = over;
      e.vy = 0;
      e.grounded = false;
      e.telegraphs.length = 0;
      setFlag(e, Flag.Flipped, over);
    }
  }
}

const turns = (g: Game, e: Entity): boolean =>
  e.gravity && e.alive && !(e.flags & Flag.Flying) && Math.abs(e.x - g.player.x) < GRAVITY_TUNING.foeRange && ceilingOver(g, e.x, e.y - e.h, e.w) < Infinity;

function mirrored<T>(g: Game, moved: Entity[], run: () => T): T {
  const H = g.grid.h;
  const real = g.grid;
  const plats = g.platforms;
  const from = g.events.length;
  g.grid = turnedGrid(real);
  g.platforms = plats.map((p) => ({ ...p, y: H - (p.y - p.h), ai: { ...p.ai, dy: -(p.ai.dy ?? 0) } }));
  for (const e of moved) turnOver(e, H);
  try {
    return run();
  } finally {
    g.grid = real;
    g.platforms = plats;
    for (const e of moved) turnOver(e, H);
    for (let i = from; i < g.events.length; i++) {
      const ev = g.events[i] as { y?: number };
      if (typeof ev.y === "number") ev.y = H - ev.y;
    }
  }
}

function turnOver(e: Entity, H: number): void {
  e.y = H - (e.y - e.h);
  e.vy = -e.vy;
}

export function turnedPlayer(g: Game, update: (g: Game) => void): void {
  const p = g.player;
  const P = g.d.pl;
  const H = g.grid.h;
  const input = g.input;
  const safe = { x: P.safeX, y: P.safeY };
  const slam = g.has("ground_pound") && !p.grounded && input.moveY < -0.5 && g.d.slots[0]!.buf > 0;
  const turned: InputFrame = { ...input, moveY: slam ? 0 : -input.moveY };
  P.safeY = H - (safe.y - p.h);
  g.input = turned;
  try {
    mirrored(g, [p], () => update(g));
  } finally {
    g.input = input;
    P.safeX = safe.x;
    P.safeY = safe.y;
  }
}

function turnedEnemy(g: Game, e: Entity): void {
  const dt = g.dt;
  e.t += dt;
  e.animT++;
  e.hurtT++;
  mirrored(g, [e], () => {
    if (e.stunT > 0 || e.staggerT > 0) {
      e.staggerT -= dt;
      e.stunT -= dt;
      e.vx *= 0.9;
    } else if (e.grounded) {
      const dir = e.ai.turnDir ?? (g.player.x >= e.x ? 1 : -1);
      e.ai.turnDir = walkSide(e, g, dir, (e.ai.speed ?? 2) * 0.7) === 0 ? dir : -dir;
      setAnim(e, "move");
    } else e.vx = 0;
    const acc = e.vy < 0 ? g.env.gravity : g.env.gravity * SIDE.fallGravityMul;
    e.vy = Math.min(SIDE.maxFallSpeed, e.vy + acc * dt);
    e.hits = moveBody(g.grid, null, e, e.vx * dt, e.vy * dt, 0);
    e.grounded = (e.hits & HIT_D) !== 0 || (e.vy >= 0 && supported(g.grid, null, e));
  });
}

registerPower({
  id: "gravity_flip",
  mode: "switch",
  can: (c: PowerContext) => c.auto || c.d.on || hasCeiling(c.g),
  on: (c) => letGo(c.g, true),
  off: (c) => letGo(c.g, false),
  settle: (c) => letGo(c.g, c.d.on),
  load(c) {
    c.g.flipped = c.d.on;
    setFlag(c.g.player, Flag.Flipped, c.d.on);
  },
  tick(c) {
    const { g, d } = c;
    const p = g.player;
    if (!d.on) return;
    if (p.y - p.h < 0.1 || (!p.grounded && !hasCeiling(g))) d.bag.lost = ((d.bag.lost as number) ?? 0) + g.dt;
    else d.bag.lost = 0;
    if ((d.bag.lost as number) > 0.15) {
      d.on = false;
      d.bag.lost = 0;
      letGo(g, false);
      g.emit({ t: "power", power: d.power, state: "off", x: p.x, y: p.y - p.h / 2 });
    }
    const plat = p.groundRef ? g.get(p.groundRef) : undefined;
    if (plat) p.y = plat.y + p.h;
  },
  frozen(g, d, e) {
    if (e.kind !== "enemy" || !e.ai.turned) return false;
    if (!d.on) {
      e.ai.turned = false;
      setFlag(e, Flag.Flipped, false);
      return false;
    }
    turnedEnemy(g, e);
    return true;
  },
});
