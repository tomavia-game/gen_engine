/** Shared helpers for the open core's tests (not part of the public API). */
import { Quest, Rule, type BuiltWorld, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Game } from "../../game";
import type { Entity } from "../../entity";
import { openTestWorld, type TestWorldOptions } from "./testworld";

export const OPEN_IDS = Object.keys(OPEN_FIXTURES);

/** A copy of an open fixture, optionally without its rules, quests and intro. */
export function openSpec(id: string, bare = false, mut?: (s: GameSpec) => void): GameSpec {
  const s = structuredClone(OPEN_FIXTURES[id]!);
  if (bare) {
    s.rules = [];
    s.quests = [];
    s.text.intro = [];
    s.win = { kind: "flag", ref: "never", n: 0, text: "won" };
  }
  mut?.(s);
  return s;
}

export function openGame(spec: GameSpec, opts: TestWorldOptions = {}, seed = 1, world?: BuiltWorld): Game {
  return new Game({ spec, world: world ?? openTestWorld(spec, seed, opts), seed, autostart: true });
}

/** Deterministic pseudo-random inputs for long runs. */
export function inputs(seed: number): (tick: number) => { moveX: number; moveY: number; buttons: number } {
  let s = seed | 0 || 1;
  let cur = { moveX: 0, moveY: 0, buttons: 0 };
  return (tick) => {
    if (tick % 45 === 0) {
      s = (Math.imul(s, 1103515245) + 12345) | 0;
      const a = ((s >>> 8) & 1023) / 1023;
      s = (Math.imul(s, 1103515245) + 12345) | 0;
      const b = ((s >>> 8) & 1023) / 1023;
      s = (Math.imul(s, 1103515245) + 12345) | 0;
      cur = { moveX: a * 2 - 1, moveY: b * 2 - 1, buttons: (s >>> 20) & 1 ? 2 : 0 };
    }
    return cur;
  };
}

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Move the player to a point directly (as driving would), keeping velocities at zero. */
export function place(g: Game, x: number, y: number): void {
  g.player.x = x;
  g.player.y = y;
  g.player.vx = g.player.vy = 0;
}

export const live = (g: Game) => g.state.entities as Entity[];

/** A rule or quest with every default filled in. */
export const rule = (r: Record<string, unknown>): Rule => Rule.parse(r);
export const quest = (q: Record<string, unknown>): Quest => Quest.parse(q);
