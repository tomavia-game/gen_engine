/** Shared helpers for the crime system's tests (not part of the public API). */
import type { GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { openGame, openSpec, place, plain } from "../core/test-helpers";
import { crime } from "./data";
import { classify } from "./factions";

/**
 * The city fixture without rules, quests or intro and without the fleshing-out systems (no arrests, barks or
 * bystander nerve to disturb the crime tests), on the hand-built test world, no enemy camps.
 */
export function city(mut?: (s: GameSpec) => void, seed = 1): Game {
  const g = openGame(openSpec("open_saltmarrow", true, (s) => {
    plain(s);
    mut?.(s);
  }), { camps: 0 }, seed);
  noSpawns(g);
  return g;
}

/** Stop pursuers and patrols from spawning (tests place law members themselves). */
export function noSpawns(g: Game): void {
  crime(g).spawnT = 1e9;
}

/** The horizontal road through the start (y 32..35 on the test world): open sight lines along x. */
export const ROAD_Y = 33.5;

/** Put the player on the start road at x. */
export function onRoad(g: Game, x: number): void {
  place(g, x, ROAD_Y);
}

/** An enemy of `ref` at (x, y), out of its spawn animation and classified by faction. */
export function put(g: Game, ref: string, x: number, y: number = ROAD_Y): Entity {
  const e = spawnEnemy(g, ref, x, y, false)!;
  classify(g, e);
  return e;
}

export const enemies = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive && !e.gone);
