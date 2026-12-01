/** Shared helpers for this package's tests (not part of the public API). */
import type { BuiltWorld, GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Game } from "./game";
import { asciiWorld, type AsciiAreaDef } from "./testing";

/** A copy of a fixture with logic (rules, quests, hints, intro) stripped, then `mut` applied. */
export function bareSpec(view: "side" | "top", mut?: (s: GameSpec) => void): GameSpec {
  const s = structuredClone(view === "side" ? FIXTURES.side_emberwake! : FIXTURES.top_lanternfox!);
  s.rules = [];
  s.quests = [];
  s.text.hints = [];
  s.text.intro = [];
  s.win = { kind: "flag", ref: "never", n: 0, text: "won" };
  mut?.(s);
  return s;
}

export function world(def: Omit<AsciiAreaDef, "view"> & { view?: "side" | "top" }, view: "side" | "top" = "side"): BuiltWorld {
  return asciiWorld({ id: "pinewood", region: view === "side" ? "pinewood" : "marsh_road", ...def, view: def.view ?? view } as AsciiAreaDef);
}

export function game(spec: GameSpec, w: BuiltWorld, seed = 1, balance?: Record<string, number>): Game {
  return new Game({ spec, world: w, seed, autostart: true, balance });
}

export const spawnOf = (kind: "enemy" | "boss" | "npc" | "object" | "pickup", ref: string, extra: Record<string, unknown> = {}) => ({
  spawn: { kind, ref, ...extra },
});

/** A flat side-view room, 30 wide. */
export const FLAT_SIDE = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #.P..........................#
  ##############################`;

export const OPEN_TOP = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #.............P..............#
  #............................#
  #............................#
  #............................#
  #............................#
  ##############################`;
