/**
 * The open-world HUD against the real simulation core (S1) on its hand-built test
 * world: the state it fills is what the HUD reads, every marker it emits has a look,
 * menus and waypoints round-trip through UI commands, and a save continues.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createSim } from "@gen/sim";
import { openTestWorld } from "@gen/sim/open/core/testworld";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { NO_INPUT, type BuiltWorld, type GameSpec, type Sim, type SimEvent, type UiCommand } from "@gen/spec";
import { HudContext, type HudCtx } from "../context";
import { Notices } from "../notices";
import type { InputSource } from "../../contracts";
import { createSaves, type SaveStorage } from "../../player/saves";
import { decodeExplored, chunkGrid, mapView, markerPoint, routeGoal } from "./geo";
import { MARKER_STYLES } from "./markers";
import { OpenHud } from "./OpenHud";
import { MapScreen } from "./MapScreen";
import { handleOpenEvents } from "./status";

function run(sim: Sim, ticks: number, ui?: UiCommand): SimEvent[] {
  const ev: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.step(i === 0 && ui ? { ...NO_INPUT, ui } : NO_INPUT);
    ev.push(...sim.drainEvents());
  }
  return ev;
}

function ctx(spec: GameSpec, sim: Sim, world: BuiltWorld): HudCtx {
  const input = { kind: "keyboard", read: () => NO_INPUT, onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: sim.state, input, game: null, kind: "keyboard", view: spec.meta.view,
    notices: new Notices(() => 0), relevant: 0, paused: false, send: () => {}, openHelp: () => {}, sound: () => {}, world,
    store: { getState: () => sim.state, drainEvents: () => [], subscribe: () => () => {} },
  };
}

for (const [name, spec] of Object.entries(OPEN_FIXTURES)) {
  describe(`open-world HUD on the live core: ${name}`, () => {
    const world = openTestWorld(spec, 3);
    const fresh = () => createSim({ spec, world, seed: 3, autostart: true });

    it("reads the state the core fills", () => {
      const sim = fresh();
      const ev = run(sim, 240);
      const o = sim.state.open!;
      expect(o).toBeDefined();
      expect(spec.regions.some((r) => r.id === o.region)).toBe(true);
      const mv = mapView(world, sim.state)!;
      expect(mv.player).not.toBeNull();
      // The explored bitset decodes and covers the chunk the player stands in.
      const { size, cols } = chunkGrid(mv.area);
      const here = Math.floor(mv.player!.y / size) * cols + Math.floor(mv.player!.x / size);
      const bits = decodeExplored(o.explored);
      expect((bits[here >> 3]! >> (here & 7)) & 1).toBe(1);
      for (const m of o.markers) {
        expect(MARKER_STYLES[m.icon], `${m.icon} has a look`).toBeDefined();
        expect(markerPoint(mv.area, m, sim.state.entities)).not.toBeNull();
      }
      const notices = new Notices(() => 0);
      expect(() => handleOpenEvents(notices, ev, spec, 0)).not.toThrow();
      const html = renderToStaticMarkup(createElement(HudContext.Provider, { value: ctx(spec, sim, world) }, createElement(OpenHud, { quiet: false })));
      expect(html).toContain("gx-ow-panel");
      expect(html).toContain("gx-ow-clock");
    });

    it("opens the map, sets and clears a waypoint, and closes it", () => {
      const sim = fresh();
      run(sim, 30);
      run(sim, 2, { type: "menu", menu: "map" });
      expect(sim.state.mode).toBe("menu");
      expect(sim.state.open!.menu).toBe("map");
      const html = renderToStaticMarkup(createElement(HudContext.Provider, { value: ctx(spec, sim, world) }, createElement(MapScreen, { active: true })));
      expect(html).toContain("gx-ow-mapcanvas");
      run(sim, 2, { type: "waypoint", x: 40, y: 40 });
      expect(sim.state.open!.waypoint).toEqual({ x: 40, y: 40 });
      expect(routeGoal(sim.state, mapView(world, sim.state)!.area)?.own).toBe(true);
      run(sim, 2, { type: "waypoint", x: 0, y: 0, clear: true });
      expect(sim.state.open!.waypoint).toBeNull();
      run(sim, 2, { type: "menu", menu: "" });
      expect(sim.state.mode).toBe("playing");
    });

    it("saves on the core's save event and continues from it", () => {
      const map = new Map<string, string>();
      const storage: SaveStorage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
      const sim = fresh();
      run(sim, 120);
      const saves = createSaves({ spec, seed: 3, gameId: name, storage, sim: () => sim, loaded: () => {} })!;
      const events: SimEvent[] = [{ t: "save", label: "" }];
      saves.handle(events);
      expect(events.at(-1)).toEqual({ t: "toast", text: "Saved" });
      const label = saves.peek()!.label;
      expect(label).toMatch(/^Day \d/);
      const tick = sim.state.tick, hour = sim.state.open!.clock.hour;
      const next = fresh();
      const again = createSaves({ spec, seed: 3, gameId: name, storage, sim: () => next, loaded: () => {} })!;
      expect(again.continueGame()).toBe(true);
      expect(next.state.tick).toBe(tick);
      expect(next.state.open!.clock.hour).toBeCloseTo(hour, 5);
    });
  });
}
