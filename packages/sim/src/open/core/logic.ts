/**
 * The core's ids in the existing logic tables: triggers time_of_day, night_began,
 * day_began; conditions hour, night; actions set_time, mark, unmark.
 */
import type { Action, Cond } from "@gen/spec";
import type { Game } from "../../game";
import { compare, type TriggerImpl } from "../../logic";
import { advanceClock } from "./clock";
import { core } from "./data";
import { markPoint } from "./map";

export const CORE_TRIGGERS: Record<string, TriggerImpl> = {
  /** n is the hour 0-23, matched exactly (0 is midnight, not "any"). */
  time_of_day: { match: (r, _ref, n) => r.n === n },
  night_began: { match: (r, _ref, n) => !r.n || r.n === n },
  day_began: { match: (r, _ref, n) => !r.n || r.n === n },
};

const ops: Record<string, string> = { is: "eq", not: "ne" };

/** Games without an open world have no clock: it is always noon there, and the actions do nothing. */
const hourOf = (g: Game) => (g.spec.open ? core(g).hour : 12);

export const CORE_CONDS: Record<string, (g: Game, c: Cond) => boolean> = {
  hour: (g, c) => compare(Math.floor(hourOf(g)), ops[c.op] ?? c.op, c.n),
  night: (g, c) => {
    const night = !!g.spec.open && core(g).phase === "night";
    return c.op === "not" ? !night : night;
  },
};

export const CORE_ACTIONS: Record<string, (g: Game, a: Action) => void> = {
  /** Time only moves forward: an hour already past today means that hour tomorrow. */
  set_time: (g, a) => {
    if (!g.spec.open) return;
    const h = Math.max(0, Math.min(23, Math.round(a.n)));
    const now = core(g).hour;
    const ahead = (h - now + 24) % 24;
    if (ahead > 0) advanceClock(g, ahead);
  },
  mark: (g, a) => {
    if (!g.spec.open) return;
    const key = a.at || a.ref;
    const pt = key ? markPoint(g, key) : null;
    if (!pt) {
      g.warnOnce(`mark:${key}`, `mark: nothing called "${key}" in the world`);
      return;
    }
    core(g).marks[key] = { label: a.text || placeName(g, key), area: pt.area, x: pt.x, y: pt.y };
  },
  unmark: (g, a) => {
    if (!g.spec.open) return;
    delete core(g).marks[a.at || a.ref];
  },
};

function placeName(g: Game, key: string): string {
  for (const r of g.spec.regions) for (const l of r.landmarks) if (l.id === key) return l.name;
  return g.spec.objects.find((o) => o.id === key)?.name || g.spec.npcs.find((n) => n.id === key)?.name || "";
}
