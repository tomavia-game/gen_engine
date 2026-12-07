/**
 * #17: leaving a building with a direction held never walks the player straight back in,
 * whatever way the street camera is turned. Real sim and world, real keyboard input.
 */
import { describe, expect, it } from "vitest";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { InputSource } from "../contracts";
import { InputCore } from "./core";
import { readFrame, type FrameContext } from "./camera";

const spec = OPEN_FIXTURES.open_saltmarrow!;
const world = buildWorld(spec, 1);
const open = Object.values(world.areas).find((a) => a.open)!;
const door = open.exits.find((e) => e.toArea.startsWith("int_") && !e.gate && world.areas[e.toArea]?.anchors["from:open"])!;

/** The yaw that makes the down key walk from the door's front back into the door. */
function backInYaw(): number {
  const back = world.areas[door.toArea]!.exits.find((e) => e.toArea === open.id)!;
  const front = open.anchors[back.toAnchor]!;
  const dx = door.rect.x + door.rect.w / 2 - front.x;
  const dy = door.rect.y + door.rect.h / 2 - front.y;
  // rotateByYaw(0, 1, yaw) = (-sin yaw, cos yaw).
  return Math.atan2(-dx, dy);
}

function walkOut(fix: boolean): { left: boolean; inside: boolean } {
  const sim = createSim({ spec, world, seed: 1, autostart: true });
  sim.inject({ area: door.toArea, anchor: "from:open", godMode: true });
  const c = new InputCore({ view: "top", twinStick: false, profile: "open" });
  const input = c as unknown as InputSource;
  const yaw = backInYaw();
  const ctx = (): FrameContext => ({
    // Interiors are drawn north-up; the street camera is turned so down points at the door.
    renderer: { view: () => ({ yaw: sim.state.areaId === open.id ? yaw : 0 }), screenToWorld: (x, y) => ({ x, y }) },
    state: sim.state,
    spec,
  });
  c.keyDown("KeyS");
  let outAt = -1;
  for (let t = 0; t < 60 * 8; t++) {
    const f = readFrame(input, ctx());
    if (!fix && sim.state.areaId === open.id) {
      // Without the guard: the held key keeps walking by the street camera.
      f.moveX = -Math.sin(yaw);
      f.moveY = Math.cos(yaw);
    }
    sim.step(f);
    sim.drainEvents();
    if (outAt < 0 && sim.state.areaId === open.id) outAt = t;
    if (outAt >= 0 && t - outAt >= 60) break;
  }
  return { left: outAt >= 0, inside: sim.state.areaId !== open.id };
}

describe("walking out of a building with a key held (#17)", () => {
  it("the player is outside and stays outside a second later", () => {
    expect(door).toBeTruthy();
    const r = walkOut(true);
    expect(r.left).toBe(true);
    expect(r.inside).toBe(false);
  });

  it("the case is real: the same key by the street camera walks back in", () => {
    const r = walkOut(false);
    expect(r.left).toBe(true);
    expect(r.inside).toBe(true);
  });

  it("letting go and pressing again moves by the new camera", () => {
    const sim = createSim({ spec, world, seed: 1, autostart: true });
    const c = new InputCore({ view: "top", twinStick: false, profile: "open" });
    const input = c as unknown as InputSource;
    const ctx = (): FrameContext => ({ renderer: { view: () => ({ yaw: 0 }), screenToWorld: (x, y) => ({ x, y }) }, state: sim.state, spec });
    c.keyDown("KeyS");
    expect(readFrame(input, ctx()).moveY).toBeGreaterThan(0);
    sim.inject({ area: door.toArea, anchor: "from:open" });
    expect(readFrame(input, ctx()).moveY).toBe(0);
    c.keyUp("KeyS");
    readFrame(input, ctx());
    c.keyDown("KeyS");
    expect(readFrame(input, ctx()).moveY).toBeGreaterThan(0);
  });
});
