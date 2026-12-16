/** Test-only boss fight builder and runners for the dodge tests. */
import type { BossAttack, BossPhase, GameSpec, SimEvent } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { run } from "../testing";
import { kill } from "../combat/damage";
import { bareSpec, game, world } from "../test-utils";
import { Oracle } from "./oracle";

export const SIDE_ARENA = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #..........P.....B...........#
  ##############################`;

export const TOP_ARENA = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #..........P.....B...........#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  ##############################`;

export const atk = (pattern: string, extra: Partial<BossAttack> = {}): BossAttack =>
  ({ pattern, power: 3, speed: 5, element: "none", minion: "", ...extra }) as BossAttack;

export interface FightOpts {
  movement?: string;
  flying?: boolean;
  mut?: (s: GameSpec) => void;
  /** Auto-balance multipliers for the game (SimOptions.balance). */
  balance?: Record<string, number>;
  /** The game's simulation version (spec.meta.sim; 2 plays the boss body rule). Absent: version 1. */
  sim?: number;
}

/** A boss arena with the given phases; the player has dash (and double jump in side view), no weapons. */
export function bossFight(view: "side" | "top", phases: BossPhase[], o: FightOpts = {}) {
  const spec = bareSpec(view, (s) => {
    const b = s.bosses[0]!;
    b.phases = phases;
    b.movement = (o.movement ?? "stationary") as typeof b.movement;
    b.flying = o.flying ?? false;
    s.player.primary = "";
    s.player.secondary = "";
    s.player.abilities = view === "side" ? ["dash", "double_jump"] : ["dash"];
    s.enemies.push({
      id: "minion", name: "Minion", archetype: "chaser", look: { tags: "x" }, toughness: 1, speed: 2, power: 1, aggression: 3,
      element: "none", flying: false, minion: "", drops: [], behavior: "",
    } as GameSpec["enemies"][number]);
    if (o.sim !== undefined) s.meta.sim = o.sim;
    o.mut?.(s);
  });
  const ref = spec.bosses[0]!.id;
  const map = view === "side" ? SIDE_ARENA : TOP_ARENA;
  const h = map.trim().split("\n").length;
  const g = game(spec, world({
    map,
    legend: { B: { spawn: { kind: "boss", ref } } },
    rooms: [{ id: "arena", rect: { x: 1, y: 1, w: 28, h: h - 2 }, beat: "boss", lock: true, seal: false }],
  }, view), 1, o.balance);
  const boss = (g.state.entities as Entity[]).find((e) => e.kind === "boss")!;
  // Mortal, but with health to spare, so every hit is counted.
  g.d.pl.godMode = false;
  g.player.hp = g.player.maxHp = g.d.state.player.hp = g.d.state.player.maxHp = 1e6;
  return { g, boss, ref };
}

export interface DodgeResult {
  hurts: number;
  /** A digest of the player's path (oracle runs), to tell whether two runs moved the same. */
  trace?: number;
  attacks: number;
  firstHurt: number;
  events: SimEvent[];
}

/** Count attacks the boss starts (idle -> attack transitions). */
function counter(boss: Entity) {
  let last = boss.boss!.st;
  let n = 0;
  return () => {
    const st = boss.boss!.st;
    if (st === "attack" && last !== "attack") n++;
    last = st;
    return n;
  };
}

/**
 * Stand-in for the player's weapon: every few seconds, destroy the boss's
 * minions and pylons, so summon and shield_phase keep cycling.
 */
export function clearAdds(g: Game, boss: Entity): void {
  for (const e of g.state.entities as Entity[]) {
    if (!e.alive || e.gone) continue;
    if ((e.kind === "enemy" && e.ai.boss === boss.id) || (e.kind === "object" && e.variant === "pylon")) kill(g, e, g.player.id);
  }
}

/** Run with the oracle bot in control for `ticks`. */
export function runOracle(g: Game, boss: Entity, ticks: number, keep?: number, tieBreak?: boolean): DodgeResult {
  const bot = new Oracle(g, { keep, tieBreak });
  const count = counter(boss);
  let hurts = 0;
  let firstHurt = -1;
  let attacks = 0;
  const events: SimEvent[] = [];
  let trace = 0;
  for (let i = 0; i < ticks; i++) {
    if (i % 150 === 149) clearAdds(g, boss);
    bot.observe();
    g.step(bot.decide());
    trace = (trace * 31 + Math.round(g.player.x * 1000) * 7 + Math.round(g.player.y * 1000)) % 1_000_000_007;
    for (const e of g.drainEvents()) {
      if (e.t === "player_hurt") {
        hurts++;
        if (firstHurt < 0) firstHurt = i;
      }
      events.push(e);
    }
    attacks = count();
  }
  return { hurts, attacks, firstHurt, events, trace };
}

/** Run with the player standing still, three tiles in front of the boss. */
export function runStill(g: Game, boss: Entity, ticks: number): DodgeResult {
  g.player.x = boss.x - 3;
  const count = counter(boss);
  let hurts = 0;
  let firstHurt = -1;
  let attacks = 0;
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    if (i % 150 === 149) clearAdds(g, boss);
    for (const e of run(g, 1)) {
      if (e.t === "player_hurt") {
        hurts++;
        if (firstHurt < 0) firstHurt = i;
      }
      events.push(e);
    }
    attacks = count();
  }
  return { hurts, attacks, firstHurt, events };
}
