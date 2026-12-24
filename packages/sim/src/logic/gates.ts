/** Gate kinds, keyed by GATE_KINDS id: whether a gate is open and what opening costs. */
import type { Entity } from "../entity";
import { Team } from "../entity";
import type { Game } from "../game";
import { SIM_PICKUP_GATE, type GameSpec } from "@gen/spec";
import { lockedText, takeText } from "../guide/hints";

export interface GateSpec {
  kind: string;
  ref: string;
  n: number;
}

export interface GateImpl {
  open(g: Game, gate: GateSpec, at?: Entity): boolean;
  /** Pay for passing (keys are consumed). */
  consume?(g: Game, gate: GateSpec): void;
}

const count = (g: Game, item: string) => g.d.state.player.inventory[item] ?? 0;

export const GATE_IMPLS: Record<string, GateImpl> = {
  key: {
    open: (g, gate) => count(g, gate.ref) >= 1,
    consume: (g, gate) => {
      const inv = g.d.state.player.inventory;
      inv[gate.ref] = Math.max(0, (inv[gate.ref] ?? 0) - 1);
      if (!inv[gate.ref]) delete inv[gate.ref];
    },
  },
  ability: { open: (g, gate) => g.has(gate.ref) },
  flag: { open: (g, gate) => !!g.d.state.flags[gate.ref] },
  quest: { open: (g, gate) => g.d.quests.find((q) => q.id === gate.ref)?.state === "done" },
  boss: { open: (g, gate) => g.d.bossesDown.includes(gate.ref) },
  items: { open: (g, gate) => count(g, gate.ref) >= Math.max(1, gate.n) },
  clear: {
    open: (g, _gate, at) => {
      const room = at ? g.roomOf(at.x, g.side ? at.y - 0.1 : at.y) : g.d.state.roomId;
      for (const e of g.d.state.entities as Entity[]) {
        if (!e.alive || e.team !== Team.Hostile || (e.kind !== "enemy" && e.kind !== "boss") || e.ai.sentBy) continue;
        if (room ? e.room === room : at && Math.abs(e.x - at.x) < 12 && Math.abs(e.y - at.y) < 9) return false;
      }
      return true;
    },
  },
};

export function gateOpen(g: Game, gate: GateSpec | undefined | null, at?: Entity): boolean {
  if (!gate) return true;
  const impl = GATE_IMPLS[gate.kind];
  if (!impl) {
    g.warnOnce(`gate:${gate.kind}`, `unknown gate kind "${gate.kind}" treated as open`);
    return true;
  }
  return impl.open(g, gate, at);
}

export function gateConsume(g: Game, gate: GateSpec | undefined | null): void {
  if (gate) GATE_IMPLS[gate.kind]?.consume?.(g, gate);
}

export const pickupsGated = (spec: GameSpec): boolean => (spec.meta.sim ?? 1) >= SIM_PICKUP_GATE;

export function pickupNeed(g: Game, gate: GateSpec, item: string): string {
  return takeText(g, gate, item);
}

/** Short player-facing reason a gate is shut: "This door needs the Beacon Key." */
export function gateNeed(g: Game, gate: GateSpec, subject = "This way"): string {
  return lockedText(g, gate, subject);
}
