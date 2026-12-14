import { describe, expect, it } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { POI_KINDS, Tile, type Area, type BuiltWorld, type GameSpec, type OpenView, type QuestView, type SimEvent, type SimState } from "@gen/spec";
import { HudContext, type HudCtx } from "../context";
import { Notices } from "../notices";
import type { InputSource } from "../../contracts";
import {
  chunkPixels, chunksOfCells, decodeExplored, encodeExplored, isExplored, mapView, markerPoint, nearestNode, paletteFor, roadPath, routeGoal, routeTo,
} from "./geo";
import { MARKER_STYLES, markerName, markerStyle } from "./markers";
import { activeMission, lawName, moneyText, raceText, rewardParts, stepText, timerText } from "./missions";
import { inventoryCells, recipeGroups, recipeRow } from "./crafting";
import { clockText, handleOpenEvents, lastMoney, nightWarning, wantedAdvice } from "./status";
import { OpenHud } from "./OpenHud";
import { WeaponWheel } from "./WeaponWheel";
import { AbandonMission, FailedCard, OfferCard } from "./MissionCards";
import { PlayHud } from "../play/PlayHud";
import { agoText } from "./Title";
import { parseTokens, plainText } from "../tokens";

describe("open-world control tokens", () => {
  it("draws the input layer's open-world tokens only in open-world games", () => {
    expect(parseTokens("Press {map}.", "open")).toEqual([{ text: "Press " }, { token: "map" }, { text: "." }]);
    expect(parseTokens("Press {map}.")).toEqual([{ text: "Press map." }]);
    expect(plainText("{reload} reloads, {map} opens the map, {build} builds.", "keyboard", "top", undefined, "open")).toBe("R reloads, M opens the map, B builds.");
    expect(plainText("{map}", "gamepad", "top", undefined, "open")).toBe("Back");
    expect(plainText("{brake}", "touch", "top", (t) => (t === "brake" ? "Brake" : t), "open")).toBe("the Brake button");
  });
});

const city = OPEN_FIXTURES.open_saltmarrow!;
const vale = OPEN_FIXTURES.open_sundered_vale!;

/* ------------------------------------------------------------- tiny world */

/** A 64 x 64 open area: a road along y = 20 from x 4 to 60 with a branch north, water at the right edge, one building. */
function tinyWorld(): BuiltWorld {
  const w = 64, h = 64;
  const tiles = new Array(w * h).fill(Tile.Empty);
  for (let y = 0; y < h; y++) for (let x = 60; x < w; x++) tiles[y * w + x] = Tile.Water;
  for (let y = 30; y < 34; y++) for (let x = 10; x < 16; x++) tiles[y * w + x] = Tile.Solid;
  const block = new Array(w * h).fill(0);
  block[40 * w + 40] = 1;
  tiles[40 * w + 40] = Tile.Solid;
  const area: Area = {
    id: "open", regionId: "a", view: "top", layout: "top_open", w, h, tiles, mat: [], materials: [{ key: "" }], rooms: [], spawns: [], decor: [],
    anchors: {}, exits: [], biome: "forest", palette: "", lighting: "day", weather: "none", backdrop: [], route: [],
    open: {
      chunk: 32, districtCell: 8, districtMap: new Array(64).fill(0),
      districts: [{ regionId: "a", name: "Alpha", biome: "forest", palette: "", style: "wilds", center: { x: 32, y: 32 }, rect: { x: 0, y: 0, w, h }, safe: false, traffic: 0, peds: 0 }],
      roads: {
        nodes: [{ x: 4, y: 20 }, { x: 30, y: 20 }, { x: 58, y: 20 }, { x: 30, y: 4 }, { x: 50, y: 50 }],
        edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 1, b: 2, kind: "avenue", w: 6 }, { a: 1, b: 3, kind: "path", w: 2 }],
      },
      pois: [{ id: "shop", kind: "shop", name: "The Shop", x: 12, y: 30, district: "a", door: { x: 12, y: 35 }, interior: "int_shop" }],
      buildings: [{ rect: { x: 10, y: 30, w: 6, h: 4 }, floors: 2, facade: "", roof: "" }],
      block, chunkSpawns: [[], [], [], []], chunkDecor: [[], [], [], []], safe: [],
    },
  };
  const interior: Area = { ...area, id: "int_shop", w: 10, h: 8, tiles: new Array(80).fill(0), open: undefined, parent: "open", layout: "top_interior" };
  return { seed: 1, areas: { open: area, int_shop: interior }, startArea: "open", startAnchor: "start", blocks: ["", "oak_tree"] };
}

function openView(patch: Partial<OpenView> = {}): OpenView {
  return {
    region: "old_quarter", clock: { hour: 12, day: 1, phase: "day", sun: 1 }, wanted: null, vehicle: null, arsenal: null, build: null, recipes: [],
    menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null, money: 0, rep: {}, ...patch,
  };
}

function state(spec: GameSpec, patch: Partial<SimState> = {}): SimState {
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
  const q = spec.quests.find((x) => x.id === id)!;
  return {
    id, title: q.title, state: "active", stage: 0, text: q.stages[0]!.text, progress: 0, goal: q.stages[0]!.objective.n, main: q.main,
    kind: q.mission?.kind, timeLeft: -1, fails: [], instruction: q.stages[0]!.text, target: null, ...patch,
  };
}

/* -------------------------------------------------------------------- geo */

describe("map geometry", () => {
  it("round-trips the explored bitset", () => {
    const b64 = encodeExplored([0, 3, 9, 63], 64);
    const bits = decodeExplored(b64);
    expect([0, 1, 3, 9, 10, 63].map((c) => isExplored(bits, c))).toEqual([true, false, true, true, false, true]);
    expect(decodeExplored("").length).toBe(0);
    expect(decodeExplored("@@not base64@@").length).toBe(0);
  });

  it("routes along the roads, and falls back to a straight line", () => {
    const g = tinyWorld().areas.open!.open!.roads;
    expect(nearestNode(g, { x: 5, y: 22 })).toBe(0);
    // Node 4 has no edges, so it is never the nearest node.
    expect(nearestNode(g, { x: 50, y: 50 })).not.toBe(4);
    expect(roadPath(g, 0, 3)).toEqual([0, 1, 3]);
    expect(roadPath(g, 0, 4)).toBeNull();
    const r = routeTo(g, { x: 4, y: 24 }, { x: 30, y: 2 });
    expect(r[0]).toEqual({ x: 4, y: 24 });
    expect(r.at(-1)).toEqual({ x: 30, y: 2 });
    expect(r.slice(1, -1)).toEqual([{ x: 4, y: 20 }, { x: 30, y: 20 }, { x: 30, y: 4 }]);
    // Close by, walk straight.
    expect(routeTo(g, { x: 20, y: 20 }, { x: 25, y: 22 })).toHaveLength(2);
  });

  it("routes to the player's waypoint first, then the next step", () => {
    const area = tinyWorld().areas.open!;
    const s = state(city, { guide: { instruction: "Go", reason: "", target: { area: "open", x: 50, y: 20, label: "Pier" } }, open: openView() });
    expect(routeGoal(s, area)).toEqual({ at: { x: 50, y: 20 }, label: "Pier", own: false });
    s.open = openView({ waypoint: { x: 8, y: 8 } });
    expect(routeGoal(s, area)).toEqual({ at: { x: 8, y: 8 }, label: "Your waypoint", own: true });
    s.open = openView();
    s.guide = { instruction: "Leave", reason: "", target: { area: "int_shop", x: 1, y: 1, label: "the door out" } };
    expect(routeGoal(s, area)).toBeNull();
  });

  it("shows the player at the door of the building they are in", () => {
    const world = tinyWorld();
    const mv = mapView(world, state(city, { areaId: "int_shop", open: openView() }))!;
    expect(mv.area.id).toBe("open");
    expect(mv.player).toEqual({ x: 12, y: 35 });
    expect(mv.inside).toBe("The Shop");
    expect(markerPoint(world.areas.open!, { id: "m", icon: "shop", area: "int_shop", x: 1, y: 1, label: "", pin: false })).toEqual({ x: 12, y: 35 });
  });

  it("rasterises water, roads, roofs with an outline, trees and edits", () => {
    const area = tinyWorld().areas.open!;
    const pal = paletteFor("parchment");
    const px = (chunk: number, x: number, y: number, edits?: Map<number, [number, number]>) => {
      const img = chunkPixels(area, ["", "tree"], pal, chunk, 1, edits);
      const k = ((y % 32) * img.w + (x % 32)) * 4;
      return [img.data[k], img.data[k + 1], img.data[k + 2]];
    };
    expect(px(1, 62, 5)).toEqual([...pal.water]);
    expect(px(0, 20, 20)).toEqual([...pal.street]);
    expect(px(1, 40, 20)).toEqual([...pal.avenue]);
    expect(px(0, 30, 10)).toEqual([...pal.path]);
    expect(px(0, 10, 30)).toEqual([...pal.roofEdge]);
    expect(px(2, 12, 32)).toEqual([...pal.roof]);
    expect(px(3, 40, 40)).toEqual([...pal.block.tree!]);
    // Mined: the edit clears the tree.
    expect(px(3, 40, 40, new Map([[40 * 64 + 40, [Tile.Empty, 0]]]))).not.toEqual([...pal.block.tree!]);
    expect([...chunksOfCells(area, [40 * 64 + 40, 0, 0, 5, 0, 0])].sort()).toEqual([0, 3]);
  });
});

/* -------------------------------------------------------------- markers */

describe("markers", () => {
  it("has a look and a legend name for every POI kind, mission kind and marker role", () => {
    for (const k of [...Object.keys(POI_KINDS), "story", "side", "activity", "finale", "target", "waypoint", "vehicle", "enemy", "enforcer", "race", "home", "custom"]) {
      expect(MARKER_STYLES[k], k).toBeDefined();
      expect(markerStyle(k).name.length).toBeGreaterThan(2);
    }
    expect(markerStyle("something new")).toBe(MARKER_STYLES.custom);
  });

  it("names the game's own law faction, never \"the police\", where the legend speaks of the law (#103)", () => {
    const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const law = spec.factions!.find((f) => f.id === spec.open!.wanted.faction)!;
    law.name = "Spire Security";
    const name = lawName(spec);
    expect(name).toBe("Spire Security");
    expect(markerName("enforcer", name)).toBe("Spire Security chasing you");
    expect(markerName("garage", name)).toBe("Garage (repair, lose Spire Security)");
    expect(markerName("station", name)).toBe("Spire Security station");
    for (const k of Object.keys(MARKER_STYLES)) expect(markerName(k, name), k).not.toMatch(/police/i);
    // A game with no law faction keeps the plain words.
    expect(markerName("enforcer", "")).toBe("Police chasing you");
    expect(markerName("shop", name)).toBe("Shop");
  });
});

/* ------------------------------------------------------------- missions */

describe("mission wording", () => {
  it("shows the finale or story mission before side jobs", () => {
    const s = state(city, { quests: [quest(city, "a_turf"), quest(city, "m2_hot_cargo"), { ...quest(city, "m1_wheels"), state: "done" }] });
    expect(activeMission(s)?.id).toBe("m2_hot_cargo");
    expect(activeMission(state(city))).toBeNull();
  });

  it("names money, race checkpoints, timers and steps plainly", () => {
    expect(moneyText(city, 150)).toBe("150 Chits");
    expect(moneyText(city, 1)).toBe("1 Chit");
    expect(moneyText(city, 0)).toBe("");
    expect(moneyText(city, 2500)).toBe("2,500 Chits");
    expect(raceText(city, quest(city, "a_harbor_sprint", { progress: 2, goal: 6 }))).toBe("Checkpoint 3 of 6");
    expect(raceText(city, quest(city, "m1_wheels"))).toBe("");
    expect(timerText(quest(city, "a_courier_rounds", { timeLeft: 65.2 }))).toBe("1:06 left");
    expect(timerText(quest(city, "m1_wheels"))).toBe("");
    expect(stepText(city, quest(city, "m2_hot_cargo", { stage: 1 }))).toBe("Step 2 of 3");
    expect(stepText(city, quest(city, "m1_wheels"))).toBe("");
    expect(rewardParts(city, { quest: "m1_wheels", kind: "story", title: "", giver: "", desc: "", first: "", reward: 150, currency: "chits", extras: ["a pistol", " "] }))
      .toEqual(["150 Chits", "a pistol"]);
  });
});

/* ------------------------------------------------------------- crafting */

describe("crafting model", () => {
  const inv = { oak_log: 3, plank: 6, fiber: 3, stone: 1 };
  const views = (vale.recipes ?? []).filter((r) => r.known).map((r) => ({
    id: r.id, item: r.item, n: r.n, station: r.station, near: !r.station || r.station === "workbench",
    can: r.inputs.every((i) => (inv[i.item as keyof typeof inv] ?? 0) >= i.n),
  }));

  it("groups by station: by hand, then stations in reach, then the rest; ready first", () => {
    const g = recipeGroups(vale, inv, views);
    // The campfire (cooking) joined the Vale in R2.
    expect(g.map((x) => x.title)).toEqual(["By hand", "At a Workbench", "At a Furnace", "At an Anvil", "At a Campfire"]);
    expect(g[1]!.near).toBe(true);
    expect(g[2]!.near).toBe(false);
    const wb = g[1]!.rows;
    const firstBlocked = wb.findIndex((r) => !r.ready);
    expect(wb.slice(firstBlocked).every((r) => !r.ready)).toBe(true);
  });

  it("says what is missing, or which station to go to", () => {
    const stone = recipeRow(vale, inv, views.find((r) => r.id === "r_stone_pick")!);
    expect(stone.ready).toBe(false);
    expect(stone.status).toBe("You need 2 more Stone.");
    const ingot = recipeRow(vale, { iron_ore: 2, coal: 2 }, { id: "r_ingot", item: "iron_ingot", n: 1, station: "furnace", near: false, can: true });
    expect(ingot.ready).toBe(false);
    expect(ingot.max).toBe(2);
    expect(ingot.status).toBe("Needs a Furnace nearby. Go to yours, or build one.");
    const planks = recipeRow(vale, inv, views.find((r) => r.id === "r_planks")!);
    expect(planks).toMatchObject({ ready: true, max: 3, status: "Ready." });
  });

  it("lists the bag without money, tools and blocks first", () => {
    const cells = inventoryCells(city, { chits: 400, medkit: 1, pistol_ammo: 3 });
    expect(cells.map((c) => c.item)).toEqual(["medkit", "pistol_ammo"]);
    const v = inventoryCells(vale, { oak_log: 2, wood_pick: 1, plank_wall_item: 4 });
    expect(v.map((c) => c.item)).toEqual(["wood_pick", "plank_wall_item", "oak_log"]);
    expect(v[1]!.placeable).toBe(true);
  });
});

/* --------------------------------------------------------------- status */

describe("status words and open-world notices", () => {
  it("formats the clock and warns before a dangerous night", () => {
    expect(clockText(17.6)).toBe("17:36");
    expect(clockText(0.05)).toBe("00:03");
    expect(nightWarning(vale, { hour: 19.9, day: 1, phase: "dusk", sun: 0.2 })).toBeGreaterThan(0);
    expect(nightWarning(vale, { hour: 12, day: 1, phase: "day", sun: 1 })).toBeNull();
    // Calm nights never warn.
    expect(nightWarning(city, { hour: 19.9, day: 1, phase: "dusk", sun: 0.2 })).toBeNull();
  });

  it("tells a wanted player what to do", () => {
    const w = { level: 2, max: 5, heat: 0, searching: false, escape: 0, search: null };
    expect(wantedAdvice(w, "Harbor Watch")).toMatch(/^Harbor Watch can see you/);
    expect(wantedAdvice({ ...w, searching: true }, "")).toMatch(/^The police lost sight of you/);
    expect(wantedAdvice({ ...w, level: 0 }, "X")).toBe("");
  });

  it("turns mission, discovery and money events into notices", () => {
    let t = 1000;
    const n = new Notices(() => t);
    const ev: SimEvent[] = [
      { t: "mission", quest: "m1_wheels", state: "passed", title: "Wheels of Your Own", text: "", reward: 150 },
      { t: "discover", poi: "pier_four", name: "Pier Four", kind: "dock" },
      { t: "money", n: 150, total: 790 },
      { t: "money", n: 20, total: 810 },
    ];
    handleOpenEvents(n, ev, city, t);
    const major = n.visible("major")[0]!;
    expect(major).toMatchObject({ title: "Wheels of Your Own", sub: "Mission passed", body: "+150 Chits" });
    expect(n.visible("minor").map((x) => x.title)).toContain("Discovered Pier Four");
    expect(lastMoney(n)?.n).toBe(170);
    t += 5000;
    handleOpenEvents(n, [{ t: "money", n: -5, total: 805 }], city, t);
    expect(lastMoney(n)?.n).toBe(-5);
    // Regional games ignore all of it.
    const r = new Notices(() => t);
    handleOpenEvents(r, ev, FIXTURES.top_lanternfox!, t);
    expect(r.visible("major")).toHaveLength(0);
  });

  it("shows a card when a gang's attitude changes, once, in plain words built from its name", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const n = new Notices(() => 0);
    const rep = (faction: string, value: number, attitude: "hostile" | "neutral" | "friendly"): SimEvent => ({ t: "rep", faction, value, attitude });
    handleOpenEvents(n, [rep("nightjar", -10, "neutral")], city, 0);
    expect(n.visible("minor")).toHaveLength(0);
    handleOpenEvents(n, [rep("nightjar", -35, "hostile")], city, 0);
    expect(n.visible("minor").map((x) => x.title)).toEqual(["The Nightjar Syndicate is now hostile. They attack you on sight."]);
    // Further losses at the same attitude say nothing new.
    handleOpenEvents(n, [rep("nightjar", -45, "hostile")], city, 0);
    expect(n.visible("minor")).toHaveLength(1);
    handleOpenEvents(n, [rep("brass_gulls", 35, "friendly")], city, 0);
    expect(n.visible("minor").at(-1)).toMatchObject({ title: "The Brass Gulls are now friendly. They will not attack you.", tone: "good" });
    // The law follows the wanted level, not reputation: no card.
    handleOpenEvents(n, [rep("harbor_watch", -40, "hostile")], city, 0);
    expect(n.visible("minor")).toHaveLength(2);
    // A loaded save: the state's reputation, not the spec's start, is where the HUD begins.
    const m = new Notices(() => 0);
    const st = { open: { rep: { nightjar: -50 } } } as unknown as SimState;
    handleOpenEvents(m, [{ t: "toast", text: "Loaded" }], city, 0, st);
    handleOpenEvents(m, [rep("nightjar", -55, "hostile")], city, 0);
    expect(m.visible("minor")).toHaveLength(0);
  });

  it("says how long ago a save was made", () => {
    expect(agoText(0, 30_000)).toBe("just now");
    expect(agoText(0, 5 * 60_000)).toBe("5 minutes ago");
    expect(agoText(0, 26 * 3600_000)).toBe("yesterday");
  });
});

/* -------------------------------------------------------------- render */

function ctx(spec: GameSpec, s: SimState, world?: BuiltWorld): HudCtx {
  const input = { kind: "keyboard", read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: s, input, game: null, kind: "keyboard", view: spec.meta.view, notices: new Notices(() => 0),
    relevant: 0, paused: false, send: () => {}, store: { getState: () => s, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {},
    sound: () => {}, world,
  };
}
const render = (c: HudCtx, el: ReactElement) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, el));

describe("open-world HUD markup", () => {
  it("adds nothing to a regional game's HUD", () => {
    const spec = FIXTURES.top_lanternfox!;
    const html = render(ctx(spec, state(spec)), createElement(PlayHud, { onPause: () => {} }));
    expect(html).not.toContain("gx-ow");
  });

  it("shows the active mission's instruction, timer, fail conditions and race progress", () => {
    const q = quest(city, "a_harbor_sprint", {
      instruction: "Race to checkpoint 3 of 6.", progress: 2, goal: 6, timeLeft: 12.4, fails: ["Reach Lighthouse Point before the time runs out"],
    });
    const s = state(city, { quests: [q], open: openView({ wanted: { level: 2, max: 5, heat: 0, searching: true, escape: 0.4, search: null } }) });
    const html = render(ctx(city, s, tinyWorld()), createElement(OpenHud, { quiet: false }));
    expect(html).toContain("Activity");
    expect(html).toContain("Harbor Sprint");
    expect(html).toContain("Race to checkpoint 3 of 6.");
    expect(html).toContain("0:13 left");
    expect(html).toContain("Checkpoint 3 of 6");
    expect(html).toContain("Reach Lighthouse Point before the time runs out");
    expect(html).toContain("Harbor Watch lost sight of you");
    expect(html).toMatch(/gx-ow-minimap-canvas/);
  });

  it("says what to do next when no mission is active", () => {
    const s = state(city, { guide: { instruction: "Talk to Rook at Rook's Garage.", reason: "", target: null }, open: openView() });
    const html = render(ctx(city, s), createElement(OpenHud, { quiet: true }));
    expect(html).toContain("Talk to Rook at Rook&#x27;s Garage.");
  });

  it("states what, where and the reward on the offer card, and why on the failed card", () => {
    const s = state(city, {
      mode: "offer",
      open: openView({
        offer: { quest: "m1_wheels", kind: "story", title: "Wheels of Your Own", giver: "Rook", desc: "Steal the van.", first: "Steal the Courier Van parked at Pier Four in Harbor Row.", reward: 150, currency: "chits", extras: ["A pistol"] },
      }),
    });
    const offer = render(ctx(city, s), createElement(OfferCard, { active: true }));
    for (const t of ["Story mission", "from Rook", "Wheels of Your Own", "Steal the van.", "Steal the Courier Van parked at Pier Four in Harbor Row.", "150 Chits", "A pistol", "Accept", "Not now"]) {
      expect(offer).toContain(t);
    }
    const f = state(city, { mode: "failed", open: openView({ failed: { quest: "m4_witness", title: "The Witness", why: "Ines Larkspur was killed.", canRetry: true } }) });
    const failed = render(ctx(city, f), createElement(FailedCard, { active: true }));
    for (const t of ["Mission failed", "The Witness", "Ines Larkspur was killed.", "Retry", "Abandon"]) expect(failed).toContain(t);
    const noRetry = state(city, { mode: "failed", open: openView({ failed: { quest: "x", title: "X", why: "Gone.", canRetry: false } }) });
    expect(render(ctx(city, noRetry), createElement(FailedCard, { active: true }))).not.toContain("Retry");
  });

  it("shows a timed mission's limit and what fails it before Accept (#6)", () => {
    const offer = { quest: "m1_wheels", kind: "story" as const, title: "Hot Van", giver: "Rook", desc: "Steal the van.", first: "Steal the Courier Van at Pier Four.", reward: 50, currency: "chits", extras: [] };
    const timed = state(city, { mode: "offer", open: openView({ offer: { ...offer, timeLimit: 45, timeText: "Timed: 45 seconds, from when you step outside.", fails: ["Do not wreck the Courier Van", "Do not get knocked out"] } }) });
    const html = render(ctx(city, timed), createElement(OfferCard, { active: true }));
    for (const t of ["Time", "Timed: 45 seconds, from when you step outside.", "Fails if", "Do not wreck the Courier Van. Do not get knocked out."]) expect(html).toContain(t);
    const plain = render(ctx(city, state(city, { mode: "offer", open: openView({ offer }) })), createElement(OfferCard, { active: true }));
    expect(plain).not.toContain("Timed");
    expect(plain).not.toContain("Fails if");
  });

  it("offers Abandon for a running mission in What now? (#1)", () => {
    const running = state(city, { mode: "playing", open: openView(), quests: [quest(city, "m1_wheels", { kind: "story" })] });
    expect(render(ctx(city, running), createElement(AbandonMission, { onDone: () => {} }))).toContain("Abandon");
    expect(render(ctx(city, state(city, { mode: "playing", open: openView() })), createElement(AbandonMission, { onDone: () => {} }))).toBe("");
  });
});

/* ------------------------------------------------------------ weapon card */

describe("weapon card and wheel say what a weapon has (#157)", () => {
  // Fog and Rye's kinds: knuckles, a revolver, a fire bottle with no ammo item; Rain Courier's counted grenade.
  const spec = {
    ...city,
    weapons: [
      ...city.weapons,
      { id: "knuckles", name: "Brass Knuckles", kind: "melee_swing" },
      { id: "revolver", name: "Revolver", kind: "ranged_shot", ammo: "revolver_ammo", mag: 2 },
      { id: "fire_bottle", name: "Fire Bottle", kind: "thrown_bomb" },
      { id: "static_grenade", name: "Static Grenade", kind: "thrown_bomb", ammo: "static_grenades", mag: 1 },
    ],
  } as unknown as GameSpec;
  const weapons = ["knuckles", "revolver", "fire_bottle", "static_grenade"];
  const hold = (current: number, mag: number, inventory: Record<string, number>) => state(spec, {
    player: { ...state(spec).player, inventory },
    open: openView({ arsenal: { weapons, current, mag, magMax: mag >= 0 ? 2 : -1, reserve: { revolver: 7, static_grenade: 2 }, reload: 1 } }),
  });
  const card = (s: SimState) => {
    const html = render(ctx(spec, s, tinyWorld()), createElement(OpenHud, { quiet: false }));
    return html.slice(html.indexOf("gx-ow-gun"), html.indexOf("</button>", html.indexOf("gx-ow-gun")));
  };
  const wheel = (s: SimState) => render(ctx(spec, s), createElement(WeaponWheel, { active: true }));

  it("a counted throwable says how many are left, never 'No ammo needed'", () => {
    const s = hold(3, 1, { static_grenades: 3 });
    expect(card(s)).toContain("3 left");
    expect(card(s)).not.toContain("No ammo needed");
    expect(wheel(s)).toContain("3 left");
    expect(wheel(s)).not.toContain("loaded");
    expect(card(hold(3, 0, {}))).toContain("None left");
  });

  it("a gun shows rounds, a weapon that never runs dry says nothing about ammo", () => {
    const gun = card(hold(1, 2, { revolver_ammo: 9 }));
    expect(gun).toMatch(/<b>2<\/b><small>\/2<\/small><i>7<\/i>/);
    expect(wheel(hold(1, 2, { revolver_ammo: 9 }))).toContain("2 loaded · 7 spare");
    for (const i of [0, 2]) {
      const s = hold(i, -1, { fire_bottle_item: 3 });
      expect(card(s)).not.toMatch(/ammo|gx-ow-ammo/i);
      expect(wheel(s)).not.toMatch(/ammo/i);
    }
  });
});
