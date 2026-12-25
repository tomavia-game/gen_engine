import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createSim } from "@gen/sim";
import { openTestWorld } from "@gen/sim/open/core/testworld";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { HUD_KIT_IDS, NO_INPUT, type BuiltWorld, type GameSpec, type HudKitId, type Sim } from "@gen/spec";
import { HudContext, type HudCtx } from "../../context";
import { Notices } from "../../notices";
import type { InputKind, InputSource } from "../../../contracts";
import { KITS } from "../../kits/defs";
import { kitRuntime } from "../../kits/runtime";
import type { KitMapPlan } from "../../kits/types";
import { mapView, routeGoal } from "../geo";
import { MAP_VIEWS, MapScreen } from "../MapScreen";
import { GridMap } from "./GridMap";
import { MAP_INKS } from "./inks";
import { bearingText } from "./model";
import { nearestToward } from "./spatial";

const MARKS: { [K in Exclude<keyof KitMapPlan, "move" | "ink">]: Record<KitMapPlan[K], string> } = {
  frame: { panel: "gx-modal", none: "gm-bleed", console: "gm-scope", cabinet: "gm-stage", handheld: "gm-device", paper: "gm-folded", window: "gm-grid", sheet: "gm-plan" },
  places: { list: "gx-ow-side", pins: "gm-pins", table: 'role="table"', ribbon: "gm-ribbon", pager: "gm-place-body", notes: "gm-margin", cursor: "gm-statusline", schedule: "gm-entries" },
  placesAt: { right: "gx-ow-mapbody", over: "gm-caption", left: "gm-contacts", below: "gm-screen", sheet: "gm-sheet", margins: "is-right", popup: "gm-field", foot: "gm-schedule" },
  zoom: { corner: 'class="gx-ow-zoom"', rail: "gm-rail", stepper: "gm-range", pad: "gm-pad", stack: 'class="gm-zoom"', rose: "gm-rose", menu: "gm-cmd", slider: "gm-scale" },
  key: { side: "gx-ow-legend", fold: "gm-foldbar", strip: "gm-codes", card: "gm-keybtn", tab: "gm-segs", box: "gm-keymark", menu: "gm-cmd", tabs: "gm-leaves" },
};

function ctx(spec: GameSpec, sim: Sim, world: BuiltWorld, kit: HudKitId, kind: InputKind): HudCtx {
  const input = { kind, read: () => NO_INPUT, onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: sim.state, input, game: null, kind, view: spec.meta.view,
    notices: new Notices(() => 0), relevant: 0, paused: false, send: () => {}, openHelp: () => {}, sound: () => {}, world,
    store: { getState: () => sim.state, drainEvents: () => [], subscribe: () => () => {} },
    kit: kitRuntime(spec, { touch: kind === "touch", force: kit }),
  };
}

function opened(spec: GameSpec): { sim: Sim; world: BuiltWorld } {
  const world = openTestWorld(spec, 3);
  const sim = createSim({ spec, world, seed: 3, autostart: true });
  for (let i = 0; i < 30; i++) sim.step(NO_INPUT);
  sim.step({ ...NO_INPUT, ui: { type: "menu", menu: "map" } });
  sim.step({ ...NO_INPUT, ui: { type: "waypoint", x: 40, y: 40 } });
  sim.step(NO_INPUT);
  return { sim, world };
}

function markup(c: HudCtx, kit: HudKitId): string {
  const def = KITS[kit];
  const view = def.screens.map === "grid"
    ? createElement(GridMap, { active: true, ink: MAP_INKS[def.mapScreen.ink], start: "menu" })
    : createElement(MapScreen, { active: true });
  return renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, view));
}

for (const [name, spec] of Object.entries(OPEN_FIXTURES)) {
  describe(`the map screen of every kit: ${name}`, () => {
    const { sim, world } = opened(spec);
    const html = Object.fromEntries(HUD_KIT_IDS.map((id) => [id, markup(ctx(spec, sim, world, id, "keyboard"), id)])) as Record<HudKitId, string>;
    const goal = routeGoal({ ...sim.state, open: { ...sim.state.open!, waypoint: null } }, mapView(world, sim.state)!.area);
    const district = spec.regions.find((r) => r.id === sim.state.open!.region)!.name;
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");

    it("is complete: the map, the next step, where you are, zoom, the key, the tabs, clearing a waypoint and close", () => {
      expect(sim.state.open!.menu).toBe("map");
      expect(goal).not.toBeNull();
      for (const id of HUD_KIT_IDS) {
        const h = html[id];
        for (const part of ["gx-ow-mapcanvas", "gx-ow-close", "gx-ow-tab"]) expect(h.includes(part), `${id}: ${part}`).toBe(true);
        expect(h.includes(esc(goal!.label)), `${id}: the next step`).toBe(true);
        expect(h.includes(esc(district)), `${id}: where you are`).toBe(true);
        expect(h.includes("Zoom in"), `${id}: zoom`).toBe(true);
        expect(h.includes("Zoom out"), `${id}: zoom out`).toBe(true);
        expect(/aria-label="Legend"/.test(h) || />Key</.test(h), `${id}: the key`).toBe(true);
        expect(/Clear (your )?waypoint/.test(h), `${id}: clear the waypoint`).toBe(true);
        expect(/gx-ow-entry|Set waypoint|Next place/.test(h), `${id}: a place to pick`).toBe(true);
      }
    });

    it("carries the structure its kit names and none of another kit's", () => {
      for (const id of HUD_KIT_IDS) for (const field of Object.keys(MARKS) as (keyof typeof MARKS)[]) {
        const marks = MARKS[field] as Record<string, string>;
        const own = (KITS[id].mapScreen as unknown as Record<string, string>)[field]!;
        for (const [value, mark] of Object.entries(marks)) {
          if (value === own) expect(html[id].includes(mark), `${id}: ${field} ${value}`).toBe(true);
          else if (mark !== marks[own]) expect(html[id].includes(mark), `${id} carries ${field} ${value}`).toBe(false);
        }
      }
    });

    it("shares little markup with any other kit's map", () => {
      const own = (h: string) => new Set([...h.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(/\s+/)).filter((c) => c.startsWith("gm-") || /^gx-ow-(side|mapbar|mapbody|mapview|legend|zoom|howto|where)$/.test(c)));
      for (const a of HUD_KIT_IDS) for (const b of HUD_KIT_IDS) {
        if (a >= b) continue;
        const x = own(html[a]), y = own(html[b]);
        const both = [...x].filter((c) => y.has(c)).length;
        expect(both / Math.min(x.size, y.size), `${a} and ${b}: ${[...x].filter((c) => y.has(c)).join(" ")}`).toBeLessThan(0.34);
      }
    });

    it("names every kind of marker in the key, on every kit that shows the key from the start", () => {
      const count = (h: string) => (h.match(/gx-ow-leg"/g) ?? []).length;
      const classic = count(html.classic);
      expect(classic).toBeGreaterThan(3);
      for (const id of ["ghost", "tactical", "storybook"] as const) expect(count(html[id]), id).toBe(classic);
    });

    it("draws for a touch screen too", () => {
      for (const id of HUD_KIT_IDS) expect(markup(ctx(spec, sim, world, id, "touch"), id).includes("gx-ow-mapcanvas"), id).toBe(true);
    });
  });
}

describe("map helpers", () => {
  it("every kit's map screen is a view of its own", () => {
    expect(new Set(HUD_KIT_IDS.map((id) => MAP_VIEWS[KITS[id].screens.map])).size).toBe(HUD_KIT_IDS.length);
  });

  it("writes a bearing as three digits from north", () => {
    expect(bearingText(0)).toBe("000");
    expect(bearingText(-90)).toBe("270");
    expect(bearingText(359.6)).toBe("000");
    expect(bearingText(null)).toBe("");
  });

  it("finds the nearest thing in the direction pressed and nothing behind", () => {
    const box = (x: number, y: number) => ({ x, y, w: 10, h: 10 });
    const from = box(100, 100);
    const all = [box(160, 104), box(300, 100), box(40, 100), box(100, 20), box(140, 300)];
    expect(nearestToward(all, from, [1, 0])).toBe(all[0]);
    expect(nearestToward(all, from, [-1, 0])).toBe(all[2]);
    expect(nearestToward(all, from, [0, -1])).toBe(all[3]);
    expect(nearestToward(all, from, [0, 1])).toBe(all[4]);
    expect(nearestToward([box(40, 100)], from, [1, 0])).toBeNull();
  });
});
