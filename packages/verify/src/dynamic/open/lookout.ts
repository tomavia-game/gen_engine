/**
 * Waiting out a patrol (stream C, wave 4, section 3): on a stage that fails when a watcher sees
 * the player (a `spotted` fail, also on an escort), a person who sees a patrol crossing or
 * standing on the next stretch of their way stops short of its sight cone until it has passed,
 * instead of walking into it. The bot did walk its straight line whatever a patrol was doing,
 * and lost "Nell's Way Out" of a stored city game when the chain reached it at a moment a
 * patrol was on that line.
 *
 * Reads only what a player sees: the stealth view's sight cones (where each watcher stands,
 * looks, how far it sees and in how wide a cone, already shortened while sneaking), whether
 * the player sneaks, and the walls between (`solidAt`). The direction looked along is the
 * one the body is about to step in. Deterministic: counts ticks, no clock.
 *
 * Bounded: at most `LOOKOUT.wait` seconds of standing per stage attempt; after that the bot
 * walks on as before, so a guard who never moves does not stall a mission. It never stands
 * still inside a cone (that only fills the meter), and never in a vehicle or a tail (a tail
 * that stops loses its target).
 */
import { STORY, type GameSpec, type InputFrame, type SimState, type WatcherView } from "@gen/spec";

export const LOOKOUT = {
  /** Tiles of the next stretch looked along. */
  ahead: 5,
  /** Spacing of the points checked along it, tiles. */
  stride: 0.5,
  /** Most seconds stood still per stage attempt. */
  wait: 12,
} as const;

/** Is (x, y) inside this watcher's sight as the view draws it (range and cone, or within hearing of a walker)? */
export function inSight(w: WatcherView, x: number, y: number, sneaking: boolean, clear: (ax: number, ay: number, bx: number, by: number) => boolean): boolean {
  const dx = x - w.x;
  const dy = y - w.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > w.range) return false;
  const heard = !sneaking && d <= STORY.hear;
  if (!heard) {
    let gap = (Math.atan2(dy, dx) - w.dir) % (Math.PI * 2);
    if (gap > Math.PI) gap -= Math.PI * 2;
    if (gap < -Math.PI) gap += Math.PI * 2;
    if (Math.abs(gap) > ((w.cone / 2) * Math.PI) / 180) return false;
  }
  return clear(w.x, w.y, x, y);
}

/** A line of sight through the walls the player sees (sampled at quarter tiles, as the sim's own test). */
export function clearLine(solidAt: (x: number, y: number) => boolean) {
  return (ax: number, ay: number, bx: number, by: number): boolean => {
    const dx = bx - ax;
    const dy = by - ay;
    const n = Math.ceil(Math.sqrt(dx * dx + dy * dy) * 4);
    for (let i = 1; i < n; i++) if (solidAt(ax + (dx * i) / n, ay + (dy * i) / n)) return false;
    return true;
  };
}

export class Lookout {
  private key = "";
  private waited = 0;
  /** Ticks stood still in all, for reports and tests. */
  total = 0;

  constructor(private readonly solidAt: (x: number, y: number) => boolean) {}

  /** Should the step about to be taken with `input` stand still instead? Counts the wait when it says yes. */
  hold(spec: GameSpec, st: SimState, quest: string, input: InputFrame): boolean {
    const q = st.quests.find((x) => x.id === quest && x.state === "active");
    const key = q ? `${quest}:${q.stage}` : "";
    if (key !== this.key) {
      this.key = key;
      this.waited = 0;
    }
    if (!q || st.mode !== "playing" || st.open?.vehicle) return false;
    if (this.waited >= LOOKOUT.wait * 60) return false;
    const stage = spec.quests.find((x) => x.id === quest)?.stages[q.stage];
    if (!stage || stage.objective.type === "tail" || !(stage.fail ?? []).some((f) => f.kind === "spotted")) return false;
    const sv = st.open?.stealth;
    const ws = sv?.watchers;
    if (!ws?.length) return false;
    const mag = Math.hypot(input.moveX, input.moveY);
    if (mag < 0.1) return false;
    const me = st.entities.find((e) => e.id === st.player.entity);
    if (!me) return false;
    const sneaking = !!sv?.sneaking;
    const clear = clearLine(this.solidAt);
    // Already in sight: standing still only fills the meter; walk on as before.
    if (ws.some((w) => inSight(w, me.x, me.y, sneaking, clear))) return false;
    const ux = input.moveX / mag;
    const uy = input.moveY / mag;
    for (let s = LOOKOUT.stride; s <= LOOKOUT.ahead + 1e-9; s += LOOKOUT.stride) {
      const x = me.x + ux * s;
      const y = me.y + uy * s;
      if (ws.some((w) => inSight(w, x, y, sneaking, clear))) {
        this.waited++;
        this.total++;
        return true;
      }
    }
    return false;
  }
}
