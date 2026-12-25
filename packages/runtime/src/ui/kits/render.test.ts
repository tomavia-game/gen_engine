import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HUD_AUTO_KITS, type GameSpec, type HudKitId, type OpenView, type QuestView, type SimState } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { HudContext, type HudCtx } from "../context";
import { Director } from "../director";
import { Notices } from "../notices";
import type { InputKind, InputSource } from "../../contracts";
import { KitHud } from "./KitHud";
import { OpenHud } from "../open/OpenHud";
import { QuestTracker } from "../play/Widgets";
import { ObjectivesSummary } from "../screens/Summary";
import { kitRuntime } from "./runtime";
import { REGIONS, regionOf, type ElementId } from "./types";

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

  it("draws the short line and no title when the director's density is lean, and the whole tracker when it is full", () => {
    const fails = ["Finish before the time runs out", "Do not lose the van"];
    const q = quest(city, mission.id, { instruction: "Drive the van to the garage.", brief: "To the garage", fails });
    const s = state({ quests: [q], open: openView });
    for (const id of AUTO) {
      const lean = render(ctx(city, s, id, "keyboard", { director: new Director({ spec: city, now: () => 0, density: "lean" }) }));
      expect(lean, id).toContain("To the garage");
      expect(lean, id).not.toContain("Drive the van to the garage.");
      expect(lean, id).not.toContain("gk-obj-title");
      expect(lean, id).toContain(`aria-label="Story mission: ${q.title}"`);
      expect(lean, id).toContain("Do not lose the van");
      expect(lean, id).not.toContain("Finish before the time runs out");
      const full = render(ctx(city, s, id, "keyboard", { director: new Director({ spec: city, now: () => 0, density: "full" }) }));
      expect(full, id).toContain("Drive the van to the garage.");
      expect(full, id).toContain("gk-obj-title");
      expect(full, id).toContain("Finish before the time runs out");
    }
  });

  it("draws a 2D game's side quests as the director lists them", () => {
    const goal = quest(side, side.quests.find((x) => x.main)!.id, { brief: "Reach the forge" });
    const extra = side.quests.filter((x) => !x.main).slice(0, 2).map((x) => quest(side, x.id, { brief: `Side ${x.id}`, goal: 3, progress: 1 }));
    const s = state({ areaId: side.regions[0]!.id, quests: [goal, ...extra] });
    for (const id of AUTO) {
      const director = new Director({ spec: side, now: () => 0, density: "lean" });
      const html = render(ctx(side, s, id, "keyboard", { director }));
      const shown = director.screen(s).side;
      expect(shown.length, id).toBe(Math.min(extra.length, director.policy.tracker.side));
      expect(html, id).toContain("Reach the forge");
      for (const x of extra) expect(html.includes(`Side ${x.id}`), `${id} ${x.id}`).toBe(shown.some((t) => t.quest === x.id));
    }
  });

  it("reads no instruction, tutorial or event text for itself: the words come from the director", () => {
    const banned = /\b(nextStep|questLine|introLines|goalText)\b|guide\??\.how|open\??\.tutorial|event\??\.text|\bq\??\.fails\b/;
    for (const f of readdirSync(__dirname).filter((x) => /\.tsx?$/.test(x) && !x.endsWith(".test.ts"))) {
      const hit = readFileSync(join(__dirname, f), "utf8").split("\n").find((l) => banned.test(l));
      expect(hit, f).toBeUndefined();
    }
  });
});

describe("the whole HUD, today's included, draws the director's words", () => {
  const ui = join(__dirname, "..");
  const WRITERS = new Set(["director.ts", "objectives.ts", "veil.ts"]);
  const banned = /\b(nextStep|questLine|introLines|goalText)\b|guide\??\.(how|after|instruction|reason|brief)|open\??\.tutorial|event\??\.text|\bq\??\.fails\b|\.instruction\b/;
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !e.name.endsWith(".test.ts") ? [join(dir, e.name)] : []));

  it("no component under ui/ reads the guide, a quest's instruction, the tutorial or an event's text", () => {
    const all = files(ui).filter((f) => !WRITERS.has(relative(ui, f)));
    expect(all.length).toBeGreaterThan(60);
    for (const f of all) {
      const hit = readFileSync(f, "utf8").split("\n").find((l) => banned.test(l));
      expect(hit, relative(ui, f)).toBeUndefined();
    }
  });

  it("the director gives the pause summary, the briefing and the titles what they used to read", () => {
    const main = quest(side, side.quests.find((x) => x.main)!.id, { instruction: "Cross the bridge.", goal: 3, progress: 1 });
    const extra = quest(side, side.quests.find((x) => !x.main)!.id, { instruction: "Find the lost bell.", goal: 1 });
    const guide = { instruction: "Open the gate first.", reason: "The bridge is behind it.", target: null, after: ["", "Cross the bridge."] };
    const d = new Director({ spec: side, now: () => 0, density: "full" });
    const s = state({ areaId: side.regions[0]!.id, quests: [main, extra], guide: guide as SimState["guide"] });
    const sum = d.summary(s);
    expect(sum.goal).toBe(d.opening().goal);
    expect(sum.goal.length).toBeGreaterThan(0);
    expect(sum.next).toEqual({ text: "Open the gate first.", why: "The bridge is behind it.", then: "Cross the bridge." });
    expect(sum.quests.map((q) => [q.id, q.line, q.progress])).toEqual([[main.id, "Cross the bridge.", { n: 1, of: 3 }], [extra.id, "Find the lost bell.", null]]);
    expect(d.summary(state({ quests: [main] })).quests).toEqual([]);
    expect(d.opening(s).first).toBe("Open the gate first.");
    expect(d.opening().first).toBe("");
    expect(d.screen(s).tracker).toMatchObject({ next: "Open the gate first.", why: "The bridge is behind it.", count: null });
    expect(d.screen(state({ quests: [main], guide: { ...guide, progress: { n: 2, of: 5 } } as SimState["guide"] })).tracker!.count).toEqual({ n: 2, of: 5 });
    expect(d.screen(state({ open: { ...openView, job: { job: "taxi", name: "Taxi", kind: "taxi", instruction: "Drive the fare to the docks.", target: null, done: 0, earned: 0, timeLeft: -1 } } })).job).toBe("Drive the fare to the docks.");
    expect(d.screen(s).job).toBeNull();
  });

  it("today's pause summary and objectives draw the same words as before", () => {
    const main = quest(side, side.quests.find((x) => x.main)!.id, { instruction: "Cross the bridge." });
    const guide = { instruction: "Open the gate first.", reason: "The bridge is behind it.", target: null, after: ["Cross the bridge."] };
    const s = state({ areaId: side.regions[0]!.id, quests: [main], guide: guide as SimState["guide"] });
    const c = ctx(side, s, "classic", "keyboard", { director: new Director({ spec: side, now: () => 0, density: "full" }) });
    const wrap = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, el));
    const sum = wrap(createElement(ObjectivesSummary, {}));
    for (const text of ["Your goal", "Open the gate first.", "The bridge is behind it.", "<b>Then</b> Cross the bridge.", main.title, "Cross the bridge."]) expect(sum.includes(text), text).toBe(true);
    const tracker = wrap(createElement(QuestTracker, {}));
    for (const text of [main.title, "Cross the bridge.", "Open the gate first.", "The bridge is behind it.", "is-blocked"]) expect(tracker.includes(text), text).toBe(true);
    const cityQuest = quest(city, city.quests.find((q) => q.mission)!.id, { instruction: "Drive the van to the garage.", fails: ["Do not lose the van"] });
    const cs = state({ quests: [cityQuest], open: openView, guide: { instruction: "Drive the van to the garage.", reason: "", target: null, how: "Hold W to drive.", after: ["Park it inside."] } as SimState["guide"] });
    const cc = ctx(city, cs, "classic", "keyboard", { director: new Director({ spec: city, now: () => 0, density: "full" }) });
    const hud = renderToStaticMarkup(createElement(HudContext.Provider, { value: cc }, createElement(OpenHud, { quiet: false })));
    for (const text of [cityQuest.title, "Drive the van to the garage.", "Do not lose the van", "Hold W to drive.", "Park it inside."]) expect(hud.includes(text), text).toBe(true);
  });
});
