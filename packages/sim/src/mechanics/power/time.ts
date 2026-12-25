import { Flag } from "@gen/spec";
import { HIT_VETOES } from "../../combat/damage";
import { setFlag, Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { powerData } from "./core";
import { hasPower } from "./foes";
import { registerPower } from "./registry";
import type { PowerContext, PowerData } from "./types";

const BOSS_HOLD = 1.5;
const STANDS = 0.4;

const MOVES = new Set(["saw", "flame_jet", "crusher", "laser_gate", "moving_platform", "falling_platform"]);

const isStopped = (g: Game, d: PowerData, e: Entity): boolean => {
  if (!d.on) return false;
  switch (e.kind) {
    case "boss":
      return d.t < BOSS_HOLD;
    case "enemy":
      return !hasPower(g, e);
    case "projectile":
    case "zone":
      return true;
    case "object":
      return MOVES.has(e.variant) || !!e.obj?.clock;
    default:
      return false;
  }
};

const isStep = (g: Game, e: Entity): boolean => g.side && e.kind === "projectile" && e.team === Team.Hostile && e.w >= STANDS;

function hold(g: Game, on: boolean): void {
  g.platforms = g.platforms.filter((p) => p.kind !== "projectile");
  for (const e of g.d.state.entities as Entity[]) {
    if (!on) setFlag(e, Flag.Stopped, false);
    else if (isStep(g, e)) {
      e.ai.dy = 0;
      g.platforms.push(e);
    }
  }
  if (!on && g.player.groundRef && !g.platforms.some((p) => p.id === g.player.groundRef)) g.player.groundRef = 0;
}

registerPower({
  id: "time_stop",
  mode: "switch",
  lasts: true,
  on: (c: PowerContext) => hold(c.g, true),
  off: (c: PowerContext) => hold(c.g, false),
  settle: (c) => hold(c.g, c.d.on),
  load: (c) => hold(c.g, c.d.on),
  tick(c) {
    if (c.d.on) c.g.d.still = (c.g.d.still ?? 0) + c.g.dt;
  },
  frozen(g, d, e) {
    const stopped = isStopped(g, d, e);
    if (stopped !== ((e.flags & Flag.Stopped) !== 0)) setFlag(e, Flag.Stopped, stopped);
    if (stopped && e.kind === "projectile" && isStep(g, e) && !g.platforms.includes(e)) {
      e.ai.dy = 0;
      g.platforms.push(e);
    }
    return stopped;
  },
});

export const timeStopped = (g: Game): boolean => !!g.spec.signature && powerData(g).power === "time_stop" && powerData(g).on;

HIT_VETOES.push((g, target, o) => {
  if (target !== g.player || !timeStopped(g) || !o.source) return false;
  const src = g.get(o.source);
  return !!src && (src.flags & Flag.Stopped) !== 0;
});
