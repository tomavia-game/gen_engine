/**
 * Easier means easier (round ruling on revisions, study 2026-12-14-b issue #206): when a request asks for a named
 * boss or enemy to be easier or harder, none of that thing's numbers may end up moved the other way against the
 * stored game. A request for the whole game holds every boss and enemy to the same rule. Its numbers are the tiers in the spec (toughness, power, aggression, speed, each attack's power and
 * speed, the fight's phases) and the bundle's effective multipliers `<id>.hp` and `<id>.damage` (they already
 * carry any revision bias). Version 3 of Tick Tock Climb lowered the owl's tiers and raised its damage multiplier
 * from x0.1 to x0.18, and the list said "easier".
 *
 * A multiplier that moved the wrong way is put back to its stored value (safe: it only takes the fight further the
 * way the creator asked). A tier that moved the wrong way cannot be put back without a rebuild, so the edit is not
 * published and the reason names the thing.
 */
import { bossInSentence, type GameSpec } from "@gen/spec";
import { resolveOps, type BalanceOp } from "./balance";
import { changesOf, type Balance } from "./cover";

export interface DirectionMiss {
  /** `bosses:<id>` or `enemies:<id>`. */
  thing: string;
  name: string;
  direction: "easier" | "harder";
  /** The paths that moved the wrong way (`balance.<id>.damage` for a multiplier). */
  paths: string[];
}

/** The numbers of each named boss or enemy that moved against the direction asked. */
export function wrongWay(before: GameSpec, after: GameSpec, ops: readonly BalanceOp[], balanceBefore: Balance, balanceAfter: Balance): DirectionMiss[] {
  const resolved = resolveOps(before, ops);
  const named: { target: "boss" | "enemy"; ref: string; direction: "easier" | "harder" }[] = resolved
    .filter((o) => (o.target === "boss" || o.target === "enemy") && o.ref && o.aspect !== "speed")
    .map((o) => ({ target: o.target as "boss" | "enemy", ref: o.ref, direction: o.direction }));
  // The whole game made easier or harder (the commonest request) runs the balance again for everything: the same
  // rule then holds for every boss and enemy, none of which may end the other way against the stored game.
  for (const g of resolved.filter((o) => o.target === "game" && o.aspect !== "speed")) {
    for (const b of before.bosses) if (!named.some((n) => n.target === "boss" && n.ref === b.id)) named.push({ target: "boss", ref: b.id, direction: g.direction });
    for (const e of before.enemies) if (!named.some((n) => n.target === "enemy" && n.ref === e.id)) named.push({ target: "enemy", ref: e.id, direction: g.direction });
  }
  if (!named.length) return [];
  const changes = changesOf(before, after, { balanceBefore, balanceAfter });
  const out: DirectionMiss[] = [];
  for (const op of named) {
    const thing = `${op.target === "boss" ? "bosses" : "enemies"}:${op.ref}`;
    const wrong = op.direction === "easier" ? "up" : "down";
    const paths = changes.filter((c) => c.thing === thing && c.kind.startsWith("balance:") && c.dir === wrong).map((c) => c.path);
    // More phases make a fight longer and harder; fewer make it easier.
    const b0 = before.bosses.find((b) => b.id === op.ref);
    const b1 = after.bosses.find((b) => b.id === op.ref);
    if (b0 && b1 && (op.direction === "easier" ? b1.phases.length > b0.phases.length : b1.phases.length < b0.phases.length)) paths.push(`bosses{${op.ref}}.phases`);
    if (!paths.length) continue;
    const e = (op.target === "boss" ? after.bosses : after.enemies).find((x) => x.id === op.ref);
    out.push({ thing, name: e?.name ?? op.ref, direction: op.direction, paths });
  }
  return out;
}

export interface Held {
  /** The balance to ship: wrong-way multipliers put back to their stored values. */
  balance: Balance;
  /** Multiplier keys put back. */
  restored: string[];
  /** Set when a tier moved the wrong way: the plain reason the edit is not published. */
  reason?: string;
}

/**
 * Holds the direction asked: wrong-way multipliers go back to the stored ones; a wrong-way tier stops the publish.
 * Called on both revision paths before publishing (run.ts).
 */
export function holdDirection(before: GameSpec, after: GameSpec, ops: readonly BalanceOp[], balanceBefore: Balance, balanceAfter: Balance): Held {
  const miss = wrongWay(before, after, ops, balanceBefore, balanceAfter);
  const balance = { ...balanceAfter };
  const restored: string[] = [];
  for (const m of miss) {
    for (const p of m.paths) {
      const k = /^balance\.(.+)$/.exec(p)?.[1];
      if (!k) continue;
      if (balanceBefore[k] === undefined) delete balance[k];
      else balance[k] = balanceBefore[k]!;
      restored.push(k);
    }
  }
  const left = wrongWay(before, after, ops, balanceBefore, balance);
  if (!left.length) return { balance, restored };
  const m = left[0]!;
  const who = bossInSentence(m.name, { person: after.npcs.some((n) => n.name.trim() === m.name.trim()) });
  const reason = `We could not make ${who} ${m.direction} without making part of the fight ${m.direction === "easier" ? "harder" : "easier"}, so we did not publish it. Your game is unchanged.`;
  return { balance, restored, reason };
}
