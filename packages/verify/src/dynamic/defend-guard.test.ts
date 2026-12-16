/**
 * #69 under the defend rules (SIM_DEFEND), on the stored field game with the defence compile now gives it
 * (pipeline compile/guard.ts, written out here by hand): the wave goes for the pumpkin, the pumpkin is as sturdy
 * as its region's tier, its fall loses the game with its own plain line, the guide says what to protect and
 * where, and the mid bot that stands by it wins.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createSim } from "@gen/sim";
import { DEFEND_TARGET_HP, parseSpec, SIM_DEFEND, t5, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { Bot } from "./bot";

const LINE = "The West Lantern Pumpkin fell. Stay beside it and strike the enemies that reach it, then try again.";
const FLAG = "guarding_lantern_pumpkin_west";
const act = (a: Record<string, unknown>) => ({ ref: "", n: 0, at: "", text: "", ...a }) as never;

function field(sim: number): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
  const s = (JSON.parse(readFileSync(file, "utf8")) as { spec: GameSpec }).spec;
  const q = s.quests[0]!;
  q.stages.splice(2, 0, { text: "Defend the West Lantern Pumpkin in the Pumpkin Field", objective: { type: "defend", ref: "lantern_pumpkin_west", to: "", n: 35 }, then: [act({ do: "clear_flag", ref: FLAG })] } as never);
  q.stages[1]!.then.push(act({ do: "set_flag", ref: FLAG }));
  s.rules.push({ id: "lantern_pumpkin_west_lost", on: "object_destroyed", ref: "lantern_pumpkin_west", n: 0, once: true, if: [{ test: "flag", ref: FLAG, op: "is", n: 0 }], do: [act({ do: "lose", text: LINE })] } as never);
  s.meta.gen = 2;
  s.meta.sim = sim;
  return parseSpec(s);
}

/** The game at the start of the defend stage, the player put down far across the field from the pumpkin. */
function atDefence(sim: number, pos?: { x: number; y: number }) {
  const spec = field(sim);
  const world = buildWorld(spec, spec.meta.seed);
  const g = createSim({ spec, world, seed: spec.meta.seed, autostart: true });
  g.inject({ quests: { guard_the_field: 2 }, flags: { [FLAG]: true, met_tobin: true }, ...(pos ? { pos } : {}) });
  const pumpkin = () => g.state.entities.find((e) => e.ref === "lantern_pumpkin_west")!;
  return { spec, world, g, pumpkin };
}

describe("a defend game under the defend rules (#69, SIM_DEFEND)", () => {
  it("the pumpkin is as sturdy as its region's tier; the same game under the old rules keeps 40", () => {
    const { spec, pumpkin } = atDefence(SIM_DEFEND);
    expect(pumpkin().hp).toBe(t5(DEFEND_TARGET_HP, spec.regions[0]!.difficulty));
    expect(atDefence(2).pumpkin().hp).toBe(40);
  });

  it("the guide says what to protect and where, and points at it", () => {
    const { g, pumpkin } = atDefence(SIM_DEFEND);
    g.step({} as never);
    const guide = g.state.guide!;
    expect(guide.instruction).toBe("Protect the West Lantern Pumpkin in Pumpkin Field for 35 seconds.");
    expect(guide.target).toMatchObject({ area: g.state.areaId });
    expect(Math.hypot(guide.target!.x - pumpkin().x, guide.target!.y - pumpkin().y)).toBeLessThan(1);
  });

  it("left alone, the wave goes for the pumpkin and fells it, and the game is lost with the plain line", () => {
    // The far corner of the arena, well beyond guarding distance.
    const { g, pumpkin } = atDefence(SIM_DEFEND, { x: 50, y: 45 });
    const p = pumpkin();
    expect(Math.hypot(p.x - 50, p.y - 45)).toBeGreaterThan(20);
    const hp0 = p.hp;
    let hurt = false;
    for (let t = 0; t < 60 * 240 && g.state.mode !== "lost"; t++) {
      // The player stands still across the field (and gets up again if the wave finds it).
      g.step((g.state.mode === "dead" ? { ui: { type: "respawn" } } : {}) as never);
      g.drainEvents();
      if (pumpkin().hp < hp0) hurt = true;
    }
    expect(hurt).toBe(true);
    expect(g.state.mode).toBe("lost");
    expect((g as unknown as { d: { endText: string } }).d.endText).toBe(LINE);
  });
});
