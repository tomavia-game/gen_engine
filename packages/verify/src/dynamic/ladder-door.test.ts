import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, Tile } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { Bot } from "./bot";
import { playthrough } from "./playtest";
import { planHints } from "./shared";

const spec = parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/data/derelict-nine/bundle.json", import.meta.url), "utf8")).spec);
const world = buildWorld(spec, spec.meta.seed);
const hub = world.areas.docking_ring!;
const exit = hub.exits.find((e) => e.id === "to_cargo_shaft")!.rect;

function climb(items: Record<string, number>, x: number) {
  const sim = createSim({ spec, world, seed: 1, autostart: true });
  sim.inject({ items, noTutorial: true, godMode: true, clearEnemies: true });
  sim.inject({ area: hub.id, pos: { x, y: 39 } });
  const bot = new Bot(sim, spec, { seed: 1 });
  (bot as unknown as { enterArea(): void }).enterArea();
  const notes = new Set<string>();
  let hops = 0;
  for (let t = 0; t < 1800 && sim.state.areaId === hub.id; t++) {
    const d = bot.nav!.drive(94.5, 0.5, 0.6, true);
    if (d.kind === "unreachable") notes.add(d.note);
    if (d.kind === "acted") hops++;
    else bot.step(d.kind === "move" ? d.input : { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
  }
  return { area: sim.state.areaId, notes: [...notes], hops, y: bot.me().y };
}

describe("a ladder with a key door across it (#335)", () => {
  it("is the case: the way out is one ladder and the door lies on it", () => {
    const door = hub.spawns.find((s) => s.ref === "blue_door")!;
    const col = Math.floor(door.x);
    for (let y = exit.y; y < 39; y++) expect(hub.tiles[y * hub.w + col], `row ${y}`).toBe(Tile.Ladder);
    expect(door.y).toBeLessThan(39);
  });

  for (const x of [91.8, 99]) {
    it(`from x ${x}: with the card the bot climbs through, without a jump`, () => {
      expect(climb({ blue_access_card: 1 }, x)).toMatchObject({ area: "cargo_shaft", notes: [], hops: 0 });
    });

    it(`from x ${x}: without the card it reports the door and stays on the floor`, () => {
      expect(climb({}, x)).toEqual({ area: "docking_ring", notes: ["blocked by key blue_access_card"], hops: 0, y: 39 });
    });
  }

  it("Hollow Orbit with the test player's boss numbers: the mid bot gets into the Cargo Shaft", () => {
    const st = runStatic(structuredClone(spec), {});
    const balance = { "crawler.damage": 1.25, "drifter.damage": 1.25, "shellback.damage": 0.5, "lurker.damage": 0.5, "husk.damage": 0.5, "guard_turret.damage": 0.5, "vine_warden.damage": 0.15, "hive_heart.hp": 0.4, "hive_heart.damage": 0.7 };
    const { run } = playthrough(st.spec, buildWorld(st.spec, 9153), { seed: 9153, skill: "mid", balance, hints: planHints({ static: st }), maxSeconds: 300 });
    expect(run.result.regionsVisited, JSON.stringify(run.result.stuck)).toContain("cargo_shaft");
  }, 120_000);
});
