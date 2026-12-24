import { bossInSentence, type GameSpec } from "@gen/spec";
import { resolveOps, type BalanceOp } from "./balance";
import { changesOf, type Balance } from "./cover";

export interface DirectionMiss {
  thing: string;
  name: string;
  direction: "easier" | "harder";
  paths: string[];
}

export function wrongWay(before: GameSpec, after: GameSpec, ops: readonly BalanceOp[], balanceBefore: Balance, balanceAfter: Balance): DirectionMiss[] {
  const resolved = resolveOps(before, ops);
  const named: { target: "boss" | "enemy"; ref: string; direction: "easier" | "harder" }[] = resolved
    .filter((o) => (o.target === "boss" || o.target === "enemy") && o.ref && o.aspect !== "speed")
    .map((o) => ({ target: o.target as "boss" | "enemy", ref: o.ref, direction: o.direction }));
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
  balance: Balance;
  restored: string[];
  reason?: string;
}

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
