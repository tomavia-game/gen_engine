import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HUD_AUTO_KITS, type GameSpec, type HudKitId, type OpenView, type QuestView, type SimState } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { HudContext, type HudCtx } from "../context";
import { Notices } from "../notices";
import type { InputKind, InputSource } from "../../contracts";
import { KitHud } from "./KitHud";
import { kitRuntime } from "./runtime";
import { REGIONS, regionOf, type ElementId } from "./types";
import { screenWords, trackerFor } from "./words";

const AUTO = HUD_AUTO_KITS as readonly HudKitId[];
const city = OPEN_FIXTURES.open_saltmarrow as GameSpec;
const side = FIXTURES.side_emberwake as GameSpec;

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

function quest(spec: GameSpec, id: string, patch: Partial<QuestView> = {}): QuestView {
  const q = spec.quests.find((x) => x.id === id) ?? spec.quests[0]!;
  return {
    id: q.id, title: q.title, state: "active", stage: 0, text: q.stages[0]!.text, progress: 0, goal: q.stages[0]!.objective.n, main: q.main,
    kind: q.mission?.kind, timeLeft: -1, fails: [], instruction: q.stages[0]!.text, target: null, ...patch,
  };
}

const openView: OpenView = {
  region: city.regions[0]!.id, clock: { hour: 12, day: 1, phase: "day", sun: 1 }, wanted: { level: 2, max: 5, heat: 0, searching: false, escape: 0, search: null },
  vehicle: { entity: 9, ref: "sedan", name: "Sedan", kind: "car", hp: 60, maxHp: 100, speed: 6, maxSpeed: 12, owned: true, weapon: "" },
  arsenal: { weapons: ["fists", "pistol"], current: 1, mag: 7, magMax: 10, reserve: { pistol: 31 }, reload: 1 },
  build: null, recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null, money: 640, rep: {},
};

function ctx(spec: GameSpec, s: SimState, kit: HudKitId, kind: InputKind, extra: object = {}): HudCtx {
  const input = { kind, read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: s, input, game: null, kind, view: spec.meta.view, notices: new Notices(() => 0),
    relevant: 0, paused: false, send: () => {}, store: { getState: () => s, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {},
    sound: () => {}, kit: kitRuntime(spec, { touch: kind === "touch", force: kit }), ...extra,
  };
}

const render = (c: HudCtx) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, createElement(KitHud, { onPause: () => {}, captions: [] })));

function regionHtml(html: string, region: string): string {
  const open = `<div class="gk-r gk-${region}"`;
  const at = html.indexOf(open);
  if (at < 0) return "";
  const next = REGIONS.map((r) => html.indexOf(`<div class="gk-r gk-${r}"`, at + open.length)).filter((i) => i > 0);
  return html.slice(at, next.length ? Math.min(...next) : undefined);
}

describe("a kit draws a game's HUD", () => {
  const mission = quest(city, city.quests.find((q) => q.mission)!.id, { instruction: "Drive the van to the garage." });
  const cityState = state({ quests: [mission], open: openView });

  it("puts each element of an open world in the region its layout names, for a keyboard and for a touch screen", () => {
    for (const id of AUTO) for (const kind of ["keyboard", "touch"] as const) {
      const c = ctx(city, cityState, id, kind);
      const html = render(c);
      expect(html, id).toContain("Drive the van to the garage.");
      expect(html, id).toContain(`data-form="${c.kit!.forms.health}"`);
      for (const el of ["objective", "wanted", "weapon", "vehicle", "money"] as ElementId[]) {
        const r = regionOf(c.kit!.layout, el);
        expect(r, `${id} ${kind} ${el}`).not.toBeNull();
        if (r === "aim" || r === "hero" || r === "fx") continue;
        expect(regionHtml(html, r!), `${id} ${kind} ${el} in ${r}`).toContain(`gk-${el}`);
      }
      expect(html.includes("gk-menu"), `${id} ${kind}`).toBe(kind === "touch");
    }
  });

  it("draws a 2D game without the open-world elements", () => {
    const goal = quest(side, side.quests.find((q) => q.main)!.id);
    for (const id of AUTO) {
      const html = render(ctx(side, state({ areaId: side.regions[0]!.id, quests: [goal] }), id, "keyboard"));
      expect(html, id).toContain(goal.title);
      for (const el of ["map", "compass", "wanted", "weapon", "vehicle", "money"]) expect(html, `${id} ${el}`).not.toContain(`gk-el gk-${el}`);
    }
  });

  it("shows only the objective line when the message director gives no title", () => {
    const tracker = { quest: mission.id, title: "", line: "To the garage", next: "", why: "" };
    const director = { screen: () => ({ tracker, side: [] }) };
    for (const id of AUTO) {
      const html = render(ctx(city, cityState, id, "keyboard", { director }));
      expect(html, id).toContain("To the garage");
      expect(html, id).not.toContain("Drive the van to the garage.");
      expect(html, id).not.toContain("gk-obj-title");
      expect(html, id).toContain(`aria-label="Story mission: ${mission.title}"`);
    }
  });

  it("takes the director's words only for the quest they are about", () => {
    const tracker = { quest: "q1", title: "", line: "Find Rook", next: "", why: "" };
    const c = { state: cityState, director: { screen: () => ({ tracker, side: [] }) } } as unknown as HudCtx;
    expect(trackerFor(screenWords(c), "q1")).toBe(tracker);
    expect(trackerFor(screenWords(c), "q2")).toBeNull();
    expect(screenWords({ state: cityState } as unknown as HudCtx)).toBeNull();
  });
});
