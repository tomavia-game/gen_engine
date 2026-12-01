/** Test-only helpers for archetype tests (not part of the public API). */
import type { GameSpec, SimEvent } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { run } from "../testing";
import { bareSpec, game, world } from "../test-utils";

export type EnemyDef = GameSpec["enemies"][number];

export const def = (id: string, archetype: string, extra: Partial<EnemyDef> = {}): EnemyDef => ({
  id, name: id, archetype, look: { tags: "x" }, toughness: 2, speed: 3, power: 2, aggression: 3, element: "none",
  flying: false, minion: "", drops: [], behavior: "", ...extra,
}) as EnemyDef;

/** A walled room with the player at P and enemies by legend character. God mode on. */
export function arena(view: "side" | "top", map: string, enemies: EnemyDef[], legend: Record<string, string> = {}, mut?: (s: GameSpec) => void): Game {
  const spec = bareSpec(view, (s) => {
    s.enemies.push(...enemies);
    s.player.primary = "";
    s.player.secondary = "";
    mut?.(s);
  });
  const lg: Record<string, { spawn: { kind: "enemy"; ref: string } }> = {};
  for (const [ch, ref] of Object.entries(legend)) lg[ch] = { spawn: { kind: "enemy", ref } };
  const g = game(spec, world({ map, legend: lg }, view));
  g.d.pl.godMode = true;
  return g;
}

export const enemies = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive);
export const byRef = (g: Game, ref: string) => enemies(g).filter((e) => e.ref === ref);

/** Mortal player with a huge health pool, so hits are counted but never kill. */
export function mortal(g: Game): void {
  g.d.pl.godMode = false;
  g.player.hp = 1e6;
  g.d.state.player.hp = 1e6;
  g.d.state.player.maxHp = 1e6;
  g.player.maxHp = 1e6;
}

/** Step tick by tick, calling `each` with the tick index and that tick's events. */
export function steps(g: Game, n: number, each: (i: number, ev: SimEvent[]) => void | boolean, frame = {}): void {
  for (let i = 0; i < n; i++) if (each(i, run(g, 1, frame)) === true) return;
}

export const SIDE_ROOM = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #P...........................#
  ##############################`;

export const TOP_ROOM = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #P...........................#
  #............................#
  #............................#
  #............................#
  #............................#
  ##############################`;

export const room = (view: "side" | "top") => (view === "side" ? SIDE_ROOM : TOP_ROOM);
