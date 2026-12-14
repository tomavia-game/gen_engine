/**
 * Open sky (world/sky.ts): an airy islands channel is Water for collision, but nothing
 * that needs water treats it as water: the rod does not cast into it, a boat does not
 * drive onto it, walking in makes no splash; a hover vehicle still crosses it.
 */
import { describe, expect, it } from "vitest";
import type { Area, SimEvent } from "@gen/spec";
import { run } from "../testing";
import { place } from "../open/core/test-helpers";
import { face, wildArena } from "../open/wild/test-helpers";
import { waterAhead } from "../open/wild/fishing";
import { statsOf } from "../open/vehicles";
import { boxBlocked } from "../open/vehicles/drive";
import { LAKE, cityVehicleSpec, hold, rideAt, vehicleGame } from "../open/vehicles/testkit";
import { forgetSky, skyAt, skyMask } from "./sky";

/** Give tiles x0..x1, y0..y1 (inclusive) the floor material `terrain:sky_islands:sky`. */
function paintSky(a: Area, x0: number, y0: number, x1: number, y1: number): void {
  a.floor ??= new Array(a.w * a.h).fill(0);
  let k = a.materials.findIndex((m) => m?.key === "terrain:sky_islands:sky");
  if (k < 0) k = a.materials.push({ key: "terrain:sky_islands:sky" }) - 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a.floor[y * a.w + x] = k;
  forgetSky(a);
}

describe("open sky", () => {
  it("an area without sky floor has no mask", () => {
    const { g } = wildArena();
    expect(skyMask(g.area)).toBeNull();
    expect(skyAt(g.area, 10, 10)).toBe(false);
  });

  it("the rod casts into a pond, never into sky", () => {
    const { g, cx, cy } = wildArena({ items: { fishing_rod: 1 }, pond: true });
    place(g, cx + 2.2, cy + 0.5);
    face(g, cx + 4, cy + 0.5);
    run(g, 2);
    expect(waterAhead(g)).not.toBeNull();
    expect(g.state.open!.needs!.prompt?.act).toBe("cast");
    paintSky(g.area, cx + 3, cy - 2, cx + 6, cy + 2);
    expect(waterAhead(g)).toBeNull();
    run(g, 2);
    expect(g.state.open!.needs!.prompt?.act).not.toBe("cast");
  });

  it("a swimmer does not swim in sky: stepping in is a fall, back to safe ground, as into a pit", () => {
    const run2 = (sky: boolean) => {
      const { g, cx, cy } = wildArena({ pond: true });
      g.d.state.player.abilities.push("swim");
      g.recalcPlayer();
      if (sky) paintSky(g.area, cx + 3, cy - 2, cx + 6, cy + 2);
      place(g, cx + 1.5, cy + 0.5);
      run(g, 30);
      const ev: SimEvent[] = [];
      for (let i = 0; i < 90; i++) ev.push(...run(g, 1, { moveX: 1 }));
      return { g, cx, ev };
    };
    const water = run2(false);
    expect(water.g.player.x).toBeGreaterThan(water.cx + 3.5);
    expect(water.ev.some((e) => e.t === "respawn")).toBe(false);
    const sky = run2(true);
    expect(sky.ev.some((e) => e.t === "respawn")).toBe(true);
    expect(sky.g.player.x).toBeLessThan(sky.cx + 3.5);
  });

  it("a boat stops where the sky starts; a hover vehicle crosses it", () => {
    const skyX = LAKE.x + 14;
    const boat = vehicleGame(cityVehicleSpec());
    paintSky(boat.area, skyX, LAKE.y, LAKE.x + LAKE.w - 1, LAKE.y + LAKE.h - 1);
    const b = rideAt(boat, "harbor_skiff", LAKE.x + 6, LAKE.y + 12);
    const st = statsOf(boat, b);
    expect(boxBlocked(boat, st, b.x, b.y)).toBe(false);
    expect(boxBlocked(boat, st, skyX + 3, LAKE.y + 12)).toBe(true);
    hold(boat, 4, 1, 0, 0, () => expect(b.x + st.size / 2).toBeLessThanOrEqual(skyX + 0.01));
    expect(b.x).toBeGreaterThan(LAKE.x + 8);

    const hov = vehicleGame(cityVehicleSpec());
    paintSky(hov.area, skyX, LAKE.y, LAKE.x + LAKE.w - 1, LAKE.y + LAKE.h - 1);
    const h = rideAt(hov, "test_hover", LAKE.x + 6, LAKE.y + 12);
    hold(hov, 4, 1, 0);
    expect(h.x).toBeGreaterThan(skyX + 2);
  });
});
