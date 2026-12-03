/** Test helpers for the life system (not part of the public API). */
import { NO_INPUT, type GameSpec, type InputFrame, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { openSpec, plain } from "../core/test-helpers";
import { crime } from "../crime/data";
import { classify } from "../crime/factions";
import { spawnPed } from "../vehicles/peds";
import { clearAmbient, vehicleGame, ROAD_Y } from "../vehicles/testkit";

export { ROAD_Y };

type Life = NonNullable<NonNullable<GameSpec["open"]>["life"]>;

/** The city fixture (no rules, quests or intro) with a life block and bystander lines. */
export function lifeSpec(life: Partial<Life> = {}, mut?: (s: GameSpec) => void): GameSpec {
  return openSpec("open_saltmarrow", true, (s) => {
    plain(s);
    s.open!.life = { talk: true, rob: false, events: 0, eventKinds: [], companions: [], ...life };
    for (const r of s.regions) r.enemies = [];
    const ow = s.peds!.find((p) => p.id === "office_worker")!;
    ow.lines = ["Rents went up again.", "The trams are late."];
    mut?.(s);
  });
}

/** A game on the empty-street vehicle test world: no ambient traffic or pedestrians, no pursuers, god mode off by default. */
export function lifeGame(spec: GameSpec, seed = 1, god = false): Game {
  const g = vehicleGame(spec, { ambient: 0, god }, seed);
  crime(g).spawnT = 1e9;
  clearAmbient(g);
  g.drainEvents();
  return g;
}

/** Put the player at (x, y) facing `dir`, still. */
export function stand(g: Game, x: number, y: number, dir = 0): void {
  const p = g.player;
  p.x = x;
  p.y = y;
  p.vx = p.vy = 0;
  p.dir = dir;
  p.facing = Math.cos(dir) < 0 ? -1 : 1;
}

/** A pedestrian of `ref` standing at (x, y). */
export function ped(g: Game, ref: string, x: number, y: number): Entity {
  const e = spawnPed(g, ref, x, y)!;
  e.x = x;
  e.y = y;
  e.ai.st = "wander";
  e.ai.wt = 1e9;
  e.ai.wx = 0;
  e.ai.wy = 0;
  return e;
}

/** A hostile with no faction at (x, y), out of its spawn animation. */
export function hostile(g: Game, ref: string, x: number, y: number): Entity {
  const e = spawnEnemy(g, ref, x, y, false)!;
  e.ai.owFac = "";
  classify(g, e);
  return e;
}

/** A law member at (x, y), classified. */
export function officer(g: Game, x: number, y: number): Entity {
  const e = spawnEnemy(g, "watch_officer", x, y, false)!;
  classify(g, e);
  return e;
}

export function step(g: Game, n: number, frame: Partial<InputFrame> = {}): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    g.step({ ...NO_INPUT, ...frame });
    out.push(...g.drainEvents());
  }
  return out;
}

export const secs = (s: number) => Math.round(s * 60);

export function act(g: Game, id: string): SimEvent[] {
  return step(g, 1, { ui: { type: "act", act: id } });
}

export const entities = (g: Game) => g.state.entities as Entity[];
