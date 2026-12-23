import { STORY, type GameSpec, type InputFrame, type SimState, type WatcherView } from "@gen/spec";

export const LOOKOUT = {
  ahead: 5,
  stride: 0.5,
  wait: 12,
} as const;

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
  total = 0;

  constructor(private readonly solidAt: (x: number, y: number) => boolean) {}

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
