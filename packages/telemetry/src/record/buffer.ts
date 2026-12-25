import type { TelemetryEvent } from "@gen/spec";
import { RECORD } from "./constants";

export const PRIORITY = {
  stuckAgain: 0,
  againArea: 1,
  help: 2,
  stuck: 3,
  again: 3,
  fall: 4,
  boss: 5,
  mission: 5,
  stage: 6,
  session: 7,
} as const;

export function priorityOf(ev: TelemetryEvent): number {
  switch (ev.e) {
    case "stuck": return PRIORITY.stuck;
    case "again": return ev.what === "area" ? PRIORITY.againArea : PRIORITY.again;
    case "help": return PRIORITY.help;
    case "fall": return PRIORITY.fall;
    case "boss": return PRIORITY.boss;
    case "mission": return PRIORITY.mission;
    case "stage": case "stage_done": case "quest_done": return PRIORITY.stage;
    default: return PRIORITY.session;
  }
}

export class EventBuffer {
  readonly events: TelemetryEvent[] = [];
  private readonly prio: number[] = [];
  dropped = 0;

  constructor(readonly cap: number = RECORD.pendingEvents) {}

  get length(): number {
    return this.events.length;
  }

  push(ev: TelemetryEvent, priority: number = priorityOf(ev)): void {
    if (this.events.length >= this.cap) {
      let lo = -1;
      let lp = priority;
      for (let i = 0; i < this.prio.length; i++) if (this.prio[i]! < lp) (lp = this.prio[i]!), (lo = i);
      this.dropped++;
      if (lo < 0) return;
      this.events.splice(lo, 1);
      this.prio.splice(lo, 1);
    }
    this.events.push(ev);
    this.prio.push(priority);
  }

  shift(n: number): TelemetryEvent[] {
    this.prio.splice(0, n);
    return this.events.splice(0, n);
  }

  dropCheapest(): boolean {
    if (!this.events.length) return false;
    let lo = 0;
    for (let i = 1; i < this.prio.length; i++) if (this.prio[i]! < this.prio[lo]!) lo = i;
    this.events.splice(lo, 1);
    this.prio.splice(lo, 1);
    this.dropped++;
    return true;
  }
}
