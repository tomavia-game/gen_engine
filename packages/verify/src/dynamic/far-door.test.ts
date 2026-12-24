import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { parseSpec, Tile, type BuiltWorld, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { fixture } from "../testkit";
import { Bot } from "./bot";
import { playthrough } from "./playtest";
import { planHints } from "./shared";

const SIM_REACH = 18;

function hollowOrbit(seed: 2 | 3): { spec: GameSpec; world: BuiltWorld; hints: ReturnType<typeof planHints> } {
  const file = new URL(`../../../../docs/study/2026-12-23/data/derelict-nine/repro/specs/base-s${seed}.json`, import.meta.url);
  const st = runStatic(parseSpec(JSON.parse(readFileSync(file, "utf8")).spec), {});
  const world = buildWorld(st.spec, seed);
  const hub = world.areas.docking_ring!;
  for (let i = 0; i < hub.tiles.length; i++) if (hub.tiles[i] === Tile.Breakable) hub.tiles[i] = Tile.Empty;
  for (const a of Object.values(world.areas)) {
    for (const s of a.spawns) {
      if (s.objectType === "switch" && a.spawns.some((c) => c.objectType === "chest" && Math.abs(c.x - s.x) < 1 && c.y === s.y)) s.x += 3;
    }
  }
  return { spec: st.spec, world, hints: planHints({ static: st }) };
}

function farDoor(name: "side_emberwake" | "top_lanternfox", door: string, area: string, from: string) {
  const spec = fixture(name);
  const def = spec.objects.find((o) => o.id === door)!;
  const key = def.gate!.ref;
  def.gate = { kind: "flag", ref: "far_switch", n: 1 };
  const world = buildWorld(spec, spec.meta.seed);
  const sim = createSim({ spec, world, seed: 1, autostart: true });
  const pos = world.areas[area]!.anchors[from]!;
  sim.inject({ area, pos, items: { [key]: 1 }, godMode: true, clearEnemies: true });
  const bot = new Bot(sim, spec, { seed: 1 });
  (bot as unknown as { enterArea(): void }).enterArea();
  const spawn = world.areas[area]!.spawns.find((s) => s.ref === door)!;
  expect(Math.abs(spawn.x - pos.x) > SIM_REACH || Math.abs(spawn.y - pos.y) > SIM_REACH).toBe(true);
  const settle = (n: number) => {
    for (let i = 0; i < n; i++) sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
  };
  settle(60);
  const shut = () => [...bot.doorCells()].some(([c, d]) => d.ref === door && sim.solidAt((c % bot.area.w) + 0.5, Math.floor(c / bot.area.w) + 0.5));
  return { sim, bot, settle, shut, area: world.areas[area]! };
}

describe("a door whose switch is far away (#312)", () => {
  for (const seed of [2, 3] as const) {
    it(`Hollow Orbit rebuilt, world seed ${seed}: the mid bot goes on to Hydro Bay`, () => {
      const { spec, world, hints } = hollowOrbit(seed);
      const { run } = playthrough(spec, world, { seed, skill: "mid", hints });
      expect(run.result.regionsVisited).toContain("hydro_bay");
      expect(run.result.stuck?.note ?? "").not.toContain("double_jump");
    }, 120_000);
  }

  it("a map that is out of date is drawn again, not blamed on a missing ability", () => {
    const spy = vi.spyOn(Bot.prototype, "gateSignature").mockReturnValue("");
    try {
      const { spec, world, hints } = hollowOrbit(3);
      const { run } = playthrough(spec, world, { seed: 3, skill: "mid", hints });
      expect(run.result.regionsVisited).toContain("hydro_bay");
    } finally {
      spy.mockRestore();
    }
  }, 120_000);

  const cases = [
    ["side view", "side_emberwake", "summit_gate", "frozen_stair", "from:pinewood", "to:summit"],
    ["top view", "top_lanternfox", "mill_door", "marsh_road", "from:lowmarsh", "to:mill_cellars"],
  ] as const;
  for (const [view, name, door, area, from, to] of cases) {
    it(`${view}: the route goes through once the switch is on, while the sim still holds the door shut`, () => {
      const t = farDoor(name, door, area, from);
      const goal = t.area.anchors[to]!;
      expect(t.bot.nav!.drive(goal.x, goal.y, 0.6)).toMatchObject({ kind: "unreachable", note: "blocked by flag far_switch" });
      t.sim.state.flags.far_switch = true;
      t.settle(50);
      expect(t.shut()).toBe(true);
      expect(t.bot.nav!.drive(goal.x, goal.y, 0.6).kind).not.toBe("unreachable");
    });
  }
});
