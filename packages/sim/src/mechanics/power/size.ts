import { SIDE, SIZE_TUNING, TOP } from "@gen/spec";
import type { Game } from "../../game";
import { HIT_SCALES } from "../../combat/damage";
import { fitPlayer } from "./fit";
import { paintPhase } from "./phase";
import { registerPower } from "./registry";
import { powerData } from "./core";
import type { PowerContext } from "./types";

function body(g: Game, small: boolean): void {
  const p = g.player;
  const S = SIZE_TUNING.small;
  p.w = small ? (g.side ? S.w : S.topW) : g.side ? SIDE.bodyW : TOP.bodyW;
  p.h = small ? (g.side ? S.h : S.topH) : g.side ? SIDE.bodyH : TOP.bodyH;
  g.seenWithin = small ? 24 * S.sight * 0.4 : 24;
}

function change(c: PowerContext, small: boolean): boolean {
  const { g } = c;
  body(g, small);
  paintPhase(g, small);
  if (fitPlayer(g, c.auto)) return true;
  body(g, !small);
  paintPhase(g, !small);
  return false;
}

export const isSmall = (g: Game): boolean => !!g.spec.signature && powerData(g).power === "size_shift" && powerData(g).on;

HIT_SCALES.push((g, target, o) => {
  if (!g.spec.signature || powerData(g).power !== "size_shift") return 1;
  const small = powerData(g).on;
  if (target === g.player) return small ? SIZE_TUNING.small.taken : 1;
  if (o.source !== g.player.id) return 1;
  return small ? SIZE_TUNING.small.damage : SIZE_TUNING.full.damage[g.spec.signature.strength - 1]!;
});

registerPower({
  id: "size_shift",
  mode: "switch",
  on: (c) => change(c, true),
  off: (c) => change(c, false),
  settle(c) {
    body(c.g, c.d.on);
    paintPhase(c.g, c.d.on);
    fitPlayer(c.g, true);
  },
  load(c) {
    body(c.g, c.d.on);
    paintPhase(c.g, c.d.on);
  },
});
