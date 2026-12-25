import type { SimEvent, SimState } from "@gen/spec";
import type { HudStore } from "../contracts";

const HUD_EVENTS = new Set<SimEvent["t"]>([
  "toast", "banner", "hint", "quest", "dialogue", "boss", "wave", "ability", "levelup", "upgrade",
  "remember", "scar", "shape", "pickup", "end", "checkpoint", "area", "respawn", "player_hurt", "ambience",
]);

const MAX_BUFFER = 128;

export function snapshot(state: SimState): SimState {
  const { entities, ...rest } = state;
  const snap = structuredClone(rest) as SimState;
  (snap as { entities: SimState["entities"] }).entities = entities.slice();
  return snap;
}

export class HudStoreImpl implements HudStore {
  private snap: SimState;
  private events: SimEvent[] = [];
  private subs = new Set<() => void>();
  private lastPublish = -Infinity;

  constructor(initial: SimState, private intervalMs = 120, readonly ask: () => void = () => {}) {
    this.snap = snapshot(initial);
  }

  getState = (): SimState => this.snap;

  drainEvents = (): SimEvent[] => {
    const e = this.events;
    this.events = [];
    return e;
  };

  subscribe = (fn: () => void): (() => void) => {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  };

  publish(state: SimState, events: readonly SimEvent[], force: boolean, now = typeof performance !== "undefined" ? performance.now() : 0): void {
    let urgent = false;
    for (const e of events) {
      if (!HUD_EVENTS.has(e.t)) continue;
      urgent = true;
      this.events.push(e);
    }
    if (this.events.length > MAX_BUFFER) this.events.splice(0, this.events.length - MAX_BUFFER);
    if (!force && !urgent && now - this.lastPublish < this.intervalMs) return;
    this.lastPublish = now;
    this.snap = snapshot(state);
    for (const fn of this.subs) fn();
  }
}
