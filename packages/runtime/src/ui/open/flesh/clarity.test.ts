/**
 * K1 clarity in the HUD and the 3D layer's plain data: the lesson card, the step's how,
 * count and "Then" line in the mission panel, the free-roam list with Track, the prompt
 * verb matching the guide, and the beacon, route and icon placement.
 */
import { describe, expect, it } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Flag, type GameSpec, type OpenView, type SimState, type UiCommand } from "@gen/spec";
import { HudContext, type HudCtx } from "../../context";
import { Notices } from "../../notices";
import type { InputSource } from "../../../contracts";
import { OpenHud } from "../OpenHud";
import { ClarityHud, TodoList } from "./ClarityHud";
import { interactTarget } from "../../labels";
import { beaconGoal, chevronsAlong, iconSpots, ribbonGoal, RIBBON_MIN } from "../../../render3d/open/flesh/clarityPlan";

const city = OPEN_FIXTURES.open_saltmarrow!;

function openView(patch: Partial<OpenView> = {}): OpenView {
  return {
    region: "old_quarter", clock: { hour: 12, day: 1, phase: "day", sun: 1 }, wanted: null, vehicle: null, arsenal: null, build: null, recipes: [],
    menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null, money: 0, rep: {}, ...patch,
  };
}

function state(patch: Partial<SimState> = {}): SimState {
  return {
    tick: 0, mode: "playing", areaId: "open", roomId: "",
    entities: [{ id: 1, kind: "player", ref: "player", x: 30, y: 22, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0, anim: "idle", animT: 0, hp: 1, maxHp: 1, flags: 0, hurtT: 99, scale: 1, telegraphs: [], variant: "", light: 0 }],
    player: { entity: 1, hp: 80, maxHp: 100, abilities: [], inventory: {}, weapons: { primary: "", secondary: "", special: "" }, cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 10, upgrades: {}, quickItem: "" },
    quests: [], dialogue: null, draft: [], shop: null, boss: null, camera: { x: 0, y: 0, bounds: null }, flags: {}, vars: {}, wave: null,
    lighting: "day", weather: "none", music: "", timeScale: 1, stats: { ticks: 0, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
    timeLeft: -1, guide: null, ...patch,
  };
}

function ctx(spec: GameSpec, s: SimState, sent: UiCommand[] = []): HudCtx {
  const input = { kind: "keyboard", read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: s, input, game: null, kind: "keyboard", view: spec.meta.view, notices: new Notices(() => 0),
    relevant: 0, paused: false, send: (c) => sent.push(c), store: { getState: () => s, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {},
    sound: () => {},
  };
}
const render = (c: HudCtx, el: ReactElement) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, el));

describe("lesson card", () => {
  it("shows the lesson with its control drawn, and hides while something else has the screen", () => {
    const s = state({ open: openView({ tutorial: { about: "map", text: "Press {map} to open the map.", step: 4, of: 6 } }) });
    const html = render(ctx(city, s), createElement(ClarityHud, { quiet: false }));
    expect(html).toContain("Tip 4/6");
    expect(html).toContain("to open the map.");
    expect(html).not.toContain("{map}");
    expect(render(ctx(city, s), createElement(ClarityHud, { quiet: true }))).toBe("");
    expect(render(ctx(city, state({ open: openView() })), createElement(ClarityHud, { quiet: false }))).toBe("");
  });
});

describe("the step in the mission panel", () => {
  it("free roam: the step, how to do it and what comes after", () => {
    const s = state({
      guide: { instruction: "Talk to Rook at Rook's Garage in the Old Quarter.", reason: "Rook offers Wheels of Your Own.", target: null, how: "Walk up to Rook and press {interact}.", after: ["Wheels of Your Own: Steal the Courier Van at Pier Four."] },
      open: openView(),
    });
    const html = render(ctx(city, s), createElement(OpenHud, { quiet: true }));
    expect(html).toContain("How");
    expect(html).toContain("Walk up to Rook and press");
    expect(html).toContain("Then");
    expect(html).toContain("Steal the Courier Van at Pier Four.");
  });

  it("during a mission: a live count when the panel has no bar of its own", () => {
    const q = { id: "m5_relays", title: "Lights Out", state: "active" as const, stage: 0, text: "x", progress: 1, goal: 1, main: true, kind: "story" as const, timeLeft: -1, fails: [], instruction: "Smash 3 Relay Boxes at Relay Yard.", target: null };
    const s = state({ quests: [q], guide: { instruction: "Smash 3 Relay Boxes at Relay Yard.", reason: "", target: null, how: "Hit it with {attack} until it breaks.", progress: { n: 1, of: 3 }, after: ["That finishes Lights Out."] }, open: openView() });
    const html = render(ctx(city, s), createElement(OpenHud, { quiet: true }));
    expect(html).toContain("1 of 3");
    expect(html).toContain("That finishes Lights Out.");
  });
});

describe("free-roam list", () => {
  it("lists what is on offer with Track, and marks the tracked one", () => {
    const sent: UiCommand[] = [];
    const s = state({
      open: openView({
        todo: [
          { id: "mission:m2", kind: "story", title: "Hot Cargo", text: "Talk to Rook at Rook's Garage.", area: "open", x: 1, y: 1, dist: 40, quest: "m2" },
          { id: "mission:s1", kind: "side", title: "Gull Run", text: "Talk to Captain Marrow at Gull Hall.", area: "open", x: 1, y: 1, dist: 120, quest: "s1", tracked: true },
          { id: "shop:dix", kind: "shop", title: "Buy Pistol", text: "Buy a Pistol from Dix for 60 Chits.", area: "open", x: 1, y: 1, dist: 30 },
        ],
      }),
    });
    const html = render(ctx(city, s, sent), createElement(TodoList, {}));
    for (const t of ["Hot Cargo", "Gull Run", "Buy a Pistol from Dix for 60 Chits.", "Track", "Tracking", "is-tracked"]) expect(html).toContain(t);
    expect(render(ctx(city, state({ open: openView() })), createElement(TodoList, {}))).toBe("");
  });
});

describe("prompt verbs match the guide", () => {
  const npc = (flags: number) => ({ id: 7, kind: "npc" as const, ref: "rook_tamsin", x: 31, y: 22, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0, anim: "idle" as const, animT: 0, hp: 1, maxHp: 1, flags, hurtT: 99, scale: 1, telegraphs: [], variant: "", light: 0 });

  it("a shopkeeper with a job on offer is talked to", () => {
    const base = state({ entities: [npc(Flag.Interactable)], open: openView() });
    expect(interactTarget(base, city)?.phrase).toBe("Shop with Rook");
    const job = state({ entities: [npc(Flag.Interactable)], open: openView({ markers: [{ id: "mission:m1_wheels", icon: "story", area: "open", x: 31, y: 22, label: "Rook: Wheels", pin: false, entity: 7 }] }) });
    expect(interactTarget(job, city)?.phrase).toBe("Talk to Rook");
  });

  it("a vehicle is got into by name", () => {
    const v = city.vehicles![0]!;
    const s = state({ entities: [{ ...npc(Flag.Interactable), kind: "vehicle", ref: v.id }], open: openView() });
    expect(interactTarget(s, city)?.phrase).toMatch(new RegExp(`^Get (in|on) (the )?${v.name}`, "i"));
  });
});

describe("3D layer data", () => {
  it("stands the beacon on the guide's target in this area, following a live entity", () => {
    const s = state({ guide: { instruction: "x", reason: "", target: { area: "open", x: 10, y: 12, label: "Rook", entity: 1 } } });
    expect(beaconGoal(s, { id: "open" })).toMatchObject({ x: 30, y: 22, entity: 1 });
    expect(beaconGoal(state({ guide: { instruction: "x", reason: "", target: { area: "int", x: 1, y: 1, label: "" } } }), { id: "open" })).toBeNull();
    expect(beaconGoal(state(), { id: "open" })).toBeNull();
  });

  it("lays chevrons along the route, crawling toward the goal, and none for a short walk", () => {
    const pts = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 30 }];
    const a = chevronsAlong(pts, 0);
    expect(a.length).toBeGreaterThan(10);
    expect(a[0]!.dir).toBeCloseTo(0);
    expect(a[a.length - 1]!.dir).toBeCloseTo(Math.PI / 2);
    for (let i = 1; i < a.length; i++) expect(a[i]!.t).toBeGreaterThan(a[i - 1]!.t);
    const b = chevronsAlong(pts, 0.5);
    expect(b[0]!.x).toBeGreaterThan(a[0]!.x);
    expect(chevronsAlong([{ x: 0, y: 0 }, { x: RIBBON_MIN - 1, y: 0 }])).toEqual([]);
  });

  it("follows the minimap's goal for the ribbon and puts icons on givers, nearest first", () => {
    const area = { id: "open" } as Parameters<typeof ribbonGoal>[1];
    const s = state({
      open: openView({
        waypoint: { x: 5, y: 5 },
        markers: [
          { id: "mission:a", icon: "story", area: "open", x: 100, y: 22, label: "A", pin: false },
          { id: "mission:b", icon: "side", area: "open", x: 40, y: 22, label: "B", pin: false },
          { id: "shop", icon: "shop", area: "open", x: 31, y: 22, label: "Shop", pin: false },
        ],
      }),
    });
    expect(ribbonGoal(s, area)).toEqual({ x: 5, y: 5 });
    expect(iconSpots(s, { id: "open" }, 30, 22).map((x) => x.id)).toEqual(["mission:b", "mission:a"]);
    expect(iconSpots(s, { id: "open" }, 30, 22, 12, 20).map((x) => x.id)).toEqual(["mission:b"]);
  });
});
