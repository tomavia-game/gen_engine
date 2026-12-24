import type { GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { openGame, openSpec, place, plain } from "../core/test-helpers";
import { crime } from "./data";
import { classify } from "./factions";

export function city(mut?: (s: GameSpec) => void, seed = 1): Game {
  const g = openGame(openSpec("open_saltmarrow", true, (s) => {
    plain(s);
    mut?.(s);
  }), { camps: 0 }, seed);
  noSpawns(g);
  return g;
}

export function noSpawns(g: Game): void {
  crime(g).spawnT = 1e9;
}

export const ROAD_Y = 33.5;

export function onRoad(g: Game, x: number): void {
  place(g, x, ROAD_Y);
}

export function put(g: Game, ref: string, x: number, y: number = ROAD_Y): Entity {
  const e = spawnEnemy(g, ref, x, y, false)!;
  classify(g, e);
  return e;
}

export const enemies = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive && !e.gone);
