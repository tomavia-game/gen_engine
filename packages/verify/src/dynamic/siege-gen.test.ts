/**
 * Wave attackers go for a defended pylon only from generator version 2 (#69 c): a stored game with a defend
 * stage plays as the bots verified it. Played on the stored reliability-b twin-stick shooter at its defend stage.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_SIEGE, parseSpec, type GameSpec } from "@gen/spec";
import { Game } from "@gen/sim/game";
import type { Entity } from "@gen/sim/entity";
import { siegeTarget } from "@gen/sim/logic/defend";
import { buildWorld } from "@gen/worldgen";

function stored(): GameSpec {
  const file = path.join(__dirname, "../../../pipeline/smoke-results/reliability-b/a_twin_stick_shooter_where_a_tiny_robot_defends.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

/** The game at its defend stage, with an attacker beside the pylon and the player far away: does it go for the pylon? */
function attackerGoesForPylon(spec: GameSpec): boolean {
  const qi = spec.quests.findIndex((q) => q.stages.some((st) => st.objective.type === "defend"));
  const si = spec.quests[qi]!.stages.findIndex((st) => st.objective.type === "defend");
  const g = new Game({ spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, autostart: true });
  const ref0 = spec.quests[qi]!.stages[si]!.objective.ref;
  const area = Object.entries(buildWorld(spec, spec.meta.seed).areas).find(([, a]) => a.spawns.some((sp) => sp.kind === "object" && sp.ref === ref0))![0];
  g.inject({ godMode: true, area, quests: { [spec.quests[qi]!.id]: si } });
  g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
  const ref = spec.quests[qi]!.stages[si]!.objective.ref;
  const pylon = (g.d.state.entities as Entity[]).find((e) => e.kind === "object" && e.ref === ref);
  expect(pylon, `pylon ${ref} is spawned`).toBeDefined();
  g.player.x = pylon!.x + 40;
  g.player.y = pylon!.y + 40;
  const foe = { x: pylon!.x + 1, y: pylon!.y, ai: { wave: true } } as unknown as Entity;
  return siegeTarget(g, foe) === pylon;
}

describe("the siege needs generator version 2 (#69 c)", () => {
  it("the stored reliability-b twin-stick game (no meta.gen): no attacker goes for the pylon during its defend stage", () => {
    const spec = stored();
    expect(spec.meta.gen).toBeUndefined();
    expect(attackerGoesForPylon(spec)).toBe(false);
  });

  it("the same game at generator version 2: the attacker goes for the pylon", () => {
    const spec = stored();
    spec.meta.gen = GEN_SIEGE;
    expect(attackerGoesForPylon(spec)).toBe(true);
  });
});
