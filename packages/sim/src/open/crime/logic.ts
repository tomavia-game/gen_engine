import type { Action, Cond, Rule } from "@gen/spec";
import type { Game } from "../../game";
import { compare, type TriggerImpl } from "../../logic";
import type { GateImpl } from "../../logic/gates";
import { addRep, faction, repOf } from "./factions";
import { rewardMoney } from "./economy";
import { addWanted, clearWanted, stars } from "./wanted";
import { startRep } from "./data";

const ops: Record<string, string> = { is: "eq", not: "ne" };

function repReached(g: Game, rule: Rule): boolean {
  const f = faction(g, rule.ref);
  if (!f || !g.spec.open) return false;
  const start = startRep(f);
  const now = repOf(g, f.id);
  return rule.n >= start ? now >= rule.n : now <= rule.n;
}

export const CRIME_TRIGGERS: Record<string, TriggerImpl> = {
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
