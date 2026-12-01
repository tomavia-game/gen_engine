import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, type InputFrame } from "@gen/spec";
import { Game } from "../../game";
import { hash } from "../core/test-helpers";
import { enterVehicle, isDriving, spawnVehicle, vdata } from "./index";
import { ROAD_Y, cityVehicleSpec, vehicleWorld } from "./testkit";

/** A scripted session: walk to a car, take it, drive around town with turns, drifts and horn, with traffic and pedestrians. */
function script(tick: number): InputFrame {
  const phase = Math.floor(tick / 240) % 6;
  const dirs = [[1, 0], [0, 1], [-1, 0.2], [0, -1], [0.7, 0.7], [-1, -1]] as const;
  const [mx, my] = tick < 40 ? [0, 0] : dirs[phase]!;
  let buttons = 0;
  if (tick === 30 || tick === 2000) buttons |= Button.Interact;
  if (tick % 240 > 200) buttons |= Button.Dash;
  if (tick % 500 === 0) buttons |= Button.Jump;
  return { ...NO_INPUT, moveX: mx, moveY: my, buttons };
}

function setup(): Game {
  const spec = cityVehicleSpec();
  const g = new Game({ spec, world: vehicleWorld(spec, 3, { ambient: 3 }), seed: 3, autostart: true });
  g.inject({ godMode: true });
  g.player.x = 130;
  g.player.y = ROAD_Y - 0.5;
  spawnVehicle(g, "sedan", 130, ROAD_Y + 1, { dir: 0, owned: true });
  return g;
}

const stateHash = (g: Game) => hash(JSON.stringify(g.state.entities) + JSON.stringify(g.d.ow));

describe("determinism and saves", () => {
  it("the same inputs give the same world, tick for tick, with traffic and driving", () => {
    const a = setup();
    const b = setup();
    for (let t = 0; t < 3000; t++) {
      a.step(script(t));
      b.step(script(t));
      a.drainEvents();
      b.drainEvents();
      if (t % 500 === 0) expect(stateHash(a)).toBe(stateHash(b));
    }
    expect(stateHash(a)).toBe(stateHash(b));
    expect(a.state.entities.some((e) => e.kind === "vehicle" && (e as { ai?: { amb?: string } }).ai?.amb === "traffic")).toBe(true);
  });

  it("save while driving, load into a fresh game, and both continue identically", () => {
    const a = setup();
    for (let t = 0; t < 900; t++) a.step(script(t)), a.drainEvents();
    expect(isDriving(a)).toBe(true);
    const saved = a.save();
    const b = setup();
    b.load(saved);
    expect(isDriving(b)).toBe(true);
    for (let t = 900; t < 2400; t++) {
      a.step(script(t));
      b.step(script(t));
      a.drainEvents();
      b.drainEvents();
    }
    expect(stateHash(b)).toBe(stateHash(a));
  });

  it("a car left behind keeps its place out of sight and comes back", () => {
    const spec = cityVehicleSpec();
    const g = new Game({ spec, world: vehicleWorld(spec, 1), seed: 1, autostart: true });
    g.inject({ godMode: true });
    const v = spawnVehicle(g, "sedan", 70, ROAD_Y + 1, { dir: 0 })!;
    g.player.x = 70;
    g.player.y = ROAD_Y - 0.5;
    enterVehicle(g, v, true);
    for (let i = 0; i < 60; i++) g.step({ ...NO_INPUT, moveX: 1 });
    g.step({ ...NO_INPUT, buttons: Button.Interact });
    for (let i = 0; i < 60; i++) g.step(NO_INPUT);
    const rec = vdata(g).dyn.find((r) => r.ref === "sedan" && r.live)!;
    expect(rec).toBeDefined();
    const x = rec.x;
    // Walk (teleport) far away and back.
    g.player.x = 230;
    g.player.y = 230;
    for (let i = 0; i < 40; i++) g.step(NO_INPUT);
    expect(rec.live).toBe(false);
    expect(g.state.entities.some((e) => e.id === v.id)).toBe(false);
    g.player.x = x;
    g.player.y = ROAD_Y - 3;
    for (let i = 0; i < 40; i++) g.step(NO_INPUT);
    expect(rec.live).toBe(true);
    const back = g.state.entities.find((e) => e.kind === "vehicle" && (e as { ai?: { dv?: string } }).ai?.dv === rec.id)!;
    expect(back.x).toBeCloseTo(x, 3);
  });
});
