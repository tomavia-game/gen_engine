/**
 * What happened since the city system last looked, read from the event list: did the
 * player attack (an arrest needs a player who gave up), and which enemies the player
 * brought down (hunt and rampage pay for those).
 *
 * The list is read at every view sync as well as in the world tick, because a consumer
 * may drain events after any step and the world tick does not run during hit-stop (which
 * a kill starts). What is read accumulates in the saved city data until the next world
 * tick takes it; only the read position is kept per Game (a loaded game starts a new
 * event list).
 */
import type { SimEvent } from "@gen/spec";
import { Team } from "../../entity";
import type { Game } from "../../game";
import { playerVehicle } from "../vehicles";
import { city } from "./data";

export interface Seen {
  attacked: boolean;
  /** Enemies the player (or the vehicle they drive, or an ally) felled: entity id and spec ref. */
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

/** Read events not read yet into the pending summary. */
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

/** This world tick's summary (the first call in a tick takes everything read since the last). */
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

/** The spec faction of an enemy ref. */
export const factionOfRef = (g: Game, ref: string): string => g.spec.enemies.find((e) => e.id === ref)?.faction ?? "";
