/**
 * The crime system's ids in the core logic tables: triggers wanted_changed, crime,
 * rep_reached; conditions wanted, rep; actions add_wanted, clear_wanted, add_rep,
 * give_money; gate rep. Games without spec.open have no wanted level (0 stars) and no
 * reputation (0); the actions do nothing there.
 */
import type { Action, Cond, Rule } from "@gen/spec";
import type { Game } from "../../game";
import { compare, type TriggerImpl } from "../../logic";
import type { GateImpl } from "../../logic/gates";
import { addRep, faction, repOf } from "./factions";
import { rewardMoney } from "./economy";
import { addWanted, clearWanted, stars } from "./wanted";
import { startRep } from "./data";

const ops: Record<string, string> = { is: "eq", not: "ne" };

/** rep_reached: once reputation has moved from where it started to n or past it. */
function repReached(g: Game, rule: Rule): boolean {
  const f = faction(g, rule.ref);
  if (!f || !g.spec.open) return false;
  const start = startRep(f);
  const now = repOf(g, f.id);
  return rule.n >= start ? now >= rule.n : now <= rule.n;
}

export const CRIME_TRIGGERS: Record<string, TriggerImpl> = {
  /** n is the star count, matched exactly (0 is "cleared", not "any"). */
  wanted_changed: { match: (r, _ref, n) => r.n === n },
  crime: {},
  rep_reached: { poll: repReached },
};

export const CRIME_CONDS: Record<string, (g: Game, c: Cond) => boolean> = {
  wanted: (g, c) => compare(stars(g), ops[c.op] ?? c.op, c.n),
  rep: (g, c) => compare(g.spec.open ? repOf(g, c.ref) : 0, ops[c.op] ?? c.op, c.n),
};

export const CRIME_ACTIONS: Record<string, (g: Game, a: Action) => void> = {
  add_wanted: (g, a) => addWanted(g, Math.round(a.n)),
  clear_wanted: (g) => clearWanted(g),
  add_rep: (g, a) => {
    if (g.spec.open) addRep(g, a.ref, a.n);
  },
  give_money: (g, a) => {
    if (g.spec.open) rewardMoney(g, a.n);
  },
};

export const CRIME_GATES: Record<string, GateImpl> = {
  rep: { open: (g, gate) => !!g.spec.open && repOf(g, gate.ref) >= gate.n },
};
