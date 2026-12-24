import { expect } from "vitest";
import type { GameSpec, InputFrame, SimEvent, UiCommand } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { damage } from "../../../sim/src/combat/damage";
import type { Game } from "../../../sim/src/game";
import { createSim } from "../../../sim/src/index";

export const QUEST = "free_the_bridges";
const DEFEAT = 4;
const frame = (ui?: UiCommand): InputFrame => ({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...(ui ? { ui } : {}) });

export function afterTheDuel(spec: GameSpec, stage = DEFEAT) {
  const seed = spec.meta.seed;
  const g = createSim({ spec, world: buildWorld(spec, seed), seed, autostart: true }) as Game;
  g.inject({ godMode: true, area: "kuroda_castle", anchor: "boss", quests: { [QUEST]: stage } });
  const seen: SimEvent[] = [];
  const step = (ui?: UiCommand) => { g.step(frame(ui)); seen.push(...g.drainEvents()); };
  for (let i = 0; i < 40 && !g.d.bossesDown.includes("kuroda"); i++) {
    const boss = (g.d.state.entities as Parameters<typeof damage>[1][]).find((e) => e.kind === "boss" && e.alive);
    if (boss) damage(g, boss, boss.maxHp * 0.5, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "melee" } as Parameters<typeof damage>[3]);
    for (let t = 0; t < 30 && !g.d.bossesDown.includes("kuroda"); t++) step();
  }
  expect(g.d.bossesDown).toContain("kuroda");
  for (let t = 0; t < 600 && g.state.mode !== "dialogue" && g.state.mode !== "won"; t++) step();
  return { g, seen, step, close: () => { for (let t = 0; t < 400 && g.state.mode !== "won"; t++) step(g.state.mode === "dialogue" ? { type: "dialogue_advance" } : undefined); } };
}

export const ending = (seen: SimEvent[]) => { const e = seen.find((x) => x.t === "end"); return e?.t === "end" ? e.text : undefined; };
