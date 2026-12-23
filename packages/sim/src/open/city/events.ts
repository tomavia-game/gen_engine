import type { SimEvent } from "@gen/spec";
import { Team } from "../../entity";
import type { Game } from "../../game";
import { playerVehicle } from "../vehicles";
import { city } from "./data";

export interface Seen {
  attacked: boolean;
  felled: { id: number; ref: string }[];
}

interface Reader {
  list: SimEvent[];
  i: number;
  hits: Set<number>;
  cur: Seen;
  tick: number;
}

const readers = new WeakMap<Game, Reader>();
const fresh = (): Seen => ({ attacked: false, felled: [] });

function reader(g: Game): Reader {
  let r = readers.get(g);
  if (!r) {
    r = { list: g.events, i: 0, hits: new Set(), cur: fresh(), tick: -1 };
    readers.set(g, r);
  }
  return r;
}

export function collect(g: Game): void {
  const r = reader(g);
  if (r.list !== g.events) {
    r.list = g.events;
    r.i = 0;
  }
  const pending = city(g).seen;
  const pv = playerVehicle(g);
  for (; r.i < g.events.length; r.i++) {
    const ev = g.events[r.i]!;
    if (ev.t === "attack" && ev.id === g.player.id) pending.attacked = true;
    else if (ev.t === "hit" && ev.killed) {
      const src = g.byId.get(ev.source);
      if (ev.source === g.player.id || (pv && ev.source === pv.id) || (src && src.team === Team.Player)) r.hits.add(ev.target);
    } else if (ev.t === "death" && ev.kind === "enemy" && r.hits.has(ev.id)) {
      r.hits.delete(ev.id);
      pending.felled.push({ id: ev.id, ref: ev.ref });
    }
  }
}

export function seen(g: Game): Seen {
  const r = reader(g);
  const tick = g.d.state.tick;
  if (r.tick !== tick) {
    collect(g);
    r.tick = tick;
    const d = city(g);
    r.cur = d.seen;
    d.seen = fresh();
  }
  return r.cur;
}

export const factionOfRef = (g: Game, ref: string): string => g.spec.enemies.find((e) => e.id === ref)?.faction ?? "";
