/**
 * Open-world scenarios for the HUD dev page: believable `state.open` for every
 * open-world screen, built on the two reference games and the hand-built worlds in
 * openWorld.ts, and a handler that answers the open-world UI commands so menus,
 * offers and retries can be driven end to end. The instructions, offers and fail
 * texts are what the sim (S1, S5) is specified to write; re-check them against live
 * state once it lands.
 */
import {
  Button, Flag, type BuiltWorld, type GameSpec, type MapMarker, type OpenView, type QuestView, type RecipeView, type SimEvent, type SimState, type UiCommand,
} from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { baseState, entity, type MockSim, type ScenarioSetup } from "./mocks";
import { cityWorld, valeWorld } from "./openWorld";
import { encodeExplored } from "../src/ui/open/geo";

export const OPEN_SCENARIOS = [
  "ow_city", "ow_offer", "ow_drive", "ow_race", "ow_failed", "ow_wheel", "ow_map", "ow_passed", "ow_interior",
  "ow_dusk", "ow_craft", "ow_items", "ow_build", "ow_sleep", "ow_title",
  // #140: everything at once (a call, an "Objective complete" card and a region banner waiting,
  // a toast, the collectible chip, a NEXT panel with a long Then line); inside a long-named building.
  "ow_busy", "ow_inside",
] as const;
export type OpenScenario = (typeof OPEN_SCENARIOS)[number];

const SURVIVAL: ReadonlySet<OpenScenario> = new Set(["ow_dusk", "ow_craft", "ow_items", "ow_build", "ow_sleep"]);

export interface OpenSetup extends ScenarioSetup {
  world: BuiltWorld;
  yaw: number;
  /** A save for the title screen's Continue. */
  save: { label: string; savedAt: number } | null;
}

const ALL = 36;

function quest(spec: GameSpec, id: string, stage: number, patch: Partial<QuestView> = {}): QuestView {
  const q = spec.quests.find((x) => x.id === id)!;
  const st = q.stages[stage]!;
  return {
    id, title: q.title, state: "active", stage, text: st.text, progress: 0, goal: st.objective.n, main: q.main,
    kind: q.mission?.kind, timeLeft: -1, fails: [], instruction: st.text, target: null, ...patch,
  };
}

function inactive(spec: GameSpec): QuestView[] {
  return spec.quests.map((q) => ({
    id: q.id, title: q.title, state: "inactive" as const, stage: 0, text: q.stages[0]!.text, progress: 0, goal: q.stages[0]!.objective.n,
    main: q.main, kind: q.mission?.kind, timeLeft: -1, fails: [], instruction: "", target: null,
  }));
}

function withQuests(all: QuestView[], ...active: QuestView[]): QuestView[] {
  return all.map((q) => active.find((a) => a.id === q.id) ?? q);
}

const mk = (id: string, icon: string, x: number, y: number, label: string, pin = false, extra: Partial<MapMarker> = {}): MapMarker =>
  ({ id, icon, area: "open", x, y, label, pin, ...extra });

function recipeViews(spec: GameSpec, inv: Record<string, number>, near: ReadonlySet<string>): RecipeView[] {
  return (spec.recipes ?? []).filter((r) => r.known).map((r) => ({
    id: r.id, item: r.item, n: r.n, station: r.station, near: !r.station || near.has(r.station),
    can: r.inputs.every((i) => (inv[i.item] ?? 0) >= i.n),
  }));
}

function openBase(spec: GameSpec, city: boolean): OpenView {
  return {
    region: city ? "old_quarter" : "greenhollow",
    clock: city ? { hour: 17.6, day: 1, phase: "day", sun: 0.55 } : { hour: 10.2, day: 2, phase: "day", sun: 0.85 },
    wanted: city ? { level: 0, max: 5, heat: 0, searching: false, escape: 0, search: null } : null,
    vehicle: null,
    arsenal: city ? { weapons: ["fists", "pistol"], current: 1, mag: 9, magMax: 12, reserve: { pistol: 24 }, reload: 1 } : null,
    build: null,
    recipes: [],
    menu: null,
    markers: [],
    waypoint: null,
    explored: encodeExplored([7, 8, 9, 10, 13, 14, 15, 16, 19, 20, 21, 22, 25, 26, 27, 28, 2, 3], ALL),
    edits: { rev: 0, cells: [] },
    offer: null,
    failed: null,
    money: city ? 640 : 0,
    rep: {},
  };
}

function cityMarkers(stage: "start" | "later"): MapMarker[] {
  const out = [
    mk("home", "safehouse", 86, 101, "Juno's Loft"),
    mk("dix", "armory", 74, 89, "Dix's Armory"),
    mk("depot", "hangout", 114, 105, "Courier Depot"),
    mk("scooter", "vehicle", 88, 105, "Your Scooter"),
    mk("clinic", "clinic", 128, 44, "Mile Clinic"),
    mk("station", "station", 70, 40, "Watch Station"),
  ];
  if (stage === "start") out.push(mk("m1", "story", 104, 89, "Rook: Wheels of Your Own"));
  else {
    out.push(
      mk("m2", "story", 104, 89, "Rook: Hot Cargo"),
      mk("a1", "activity", 140, 110, "Harbor Sprint"),
      mk("a2", "activity", 114, 105, "Benny: Courier Rounds"),
      mk("s1", "side", 150, 62, "Captain Marrow: Turf Trouble"),
      mk("garage", "garage", 104, 91, "Rook's Garage"),
      mk("pier", "dock", 168, 82, "Pier Four"),
      mk("tower", "tower", 178, 150, "Lighthouse Point"),
    );
  }
  return out;
}

function player(s: SimState, x: number, y: number, dir: number, flags = 0): void {
  s.entities = [entity({ id: 1, kind: "player", ref: "player", x, y, dir, flags })];
}

export function openScenario(name: OpenScenario, game: string | null): OpenSetup {
  const city = game === "city" || (game !== "survival" && !SURVIVAL.has(name));
  let spec = city ? OPEN_FIXTURES.open_saltmarrow! : OPEN_FIXTURES.open_sundered_vale!;
  // #140, as in Fog and Rye: the collectible is a "Silver Flask", and (inside) the loft is the "Velvet Room".
  if (city && (name === "ow_busy" || name === "ow_inside")) {
    spec = {
      ...spec,
      items: spec.items.map((i) => (i.id === spec.open?.explore?.collectible ? { ...i, name: "Silver Flask" } : i)),
      regions: name === "ow_inside"
        ? spec.regions.map((r) => ({ ...r, landmarks: r.landmarks.map((l) => (l.id === "safehouse_loft" ? { ...l, name: "Velvet Room" } : l)) }))
        : spec.regions,
    };
  }
  const world = city ? cityWorld(spec) : valeWorld(spec);
  const s = baseState(spec);
  s.areaId = "open";
  s.quests = inactive(spec);
  s.timeLeft = -1;
  s.player.maxHp = 100;
  s.player.hp = 82;
  s.player.quickItem = city ? "medkit" : "berries";
  s.player.weapons = { primary: spec.player.primary, secondary: spec.player.secondary, special: spec.player.special };
  s.player.inventory = city ? { chits: 640, firebombs: 2, medkit: 1, pistol_ammo: 2 } : {
    oak_log: 3, plank: 6, fiber: 3, stone: 2, wood_pick: 1, wood_axe: 1, plank_wall_item: 6, workbench_item: 0, torch_item: 2, berries: 4,
  };
  const o = openBase(spec, city);
  s.open = o;
  let yaw = 0;
  let save: OpenSetup["save"] = null;
  const events: SimEvent[] = [];

  if (city) {
    player(s, 92, 97, -0.4);
    o.markers = cityMarkers("start");
    s.guide = {
      instruction: "Talk to Rook at Rook's Garage in the Old Quarter.", reason: "",
      target: { area: "open", x: 104, y: 89, label: "Rook" },
    };
  } else {
    player(s, 93, 108, -1.2);
    o.markers = [
      mk("home", "home", 92, 104, "Fennick's Clearing"),
      mk("well", "landmark", 70, 92, "The Old Well"),
      mk("cairn", "tower", 80, 26, "Barrow Cairn"),
      mk("delve", "cave", 124, 44, "Delve Mouth"),
      mk("side", "side", 92, 102, "Bramble: Lights for the Clearing"),
    ];
    const q2 = quest(spec, "q2_shelter", 0, {
      progress: 4, goal: 10, instruction: "Place 10 plank walls at your clearing (4 so far).",
      target: { area: "open", x: 92, y: 104, label: "Fennick's Clearing" },
    });
    s.quests = withQuests(s.quests, { ...s.quests.find((q) => q.id === "q1_first_light")!, state: "done" }, q2);
    s.guide = { instruction: q2.instruction, reason: "", target: q2.target };
    o.recipes = recipeViews(spec, s.player.inventory, new Set(["workbench"]));
  }

  switch (name) {
    case "ow_city":
      events.push({ t: "hint", about: "interact", text: "Press {interact} near a marker to take a job. {map} shows every job." });
      break;
    case "ow_offer":
      s.mode = "offer";
      player(s, 103, 91, -1.5);
      o.offer = {
        quest: "m1_wheels", kind: "story", title: "Wheels of Your Own", giver: "Rook",
        desc: spec.quests.find((q) => q.id === "m1_wheels")!.desc,
        first: "Steal the Courier Van parked at Pier Four in Harbor Row.",
        reward: 150, currency: "chits", extras: ["A pistol for your weapon wheel"],
      };
      break;
    case "ow_drive": {
      yaw = 0.55;
      player(s, 150, 85, Math.PI * 0.95, Flag.Driving | Flag.Hidden);
      s.entities = [...s.entities, entity({ id: 5, kind: "vehicle", ref: "courier_van", x: 150, y: 85, dir: Math.PI * 0.95, flags: Flag.Driving, w: 2.8, h: 1.3 })];
      o.region = "harbor_row";
      o.vehicle = { entity: 5, ref: "courier_van", name: "Courier Van", kind: "heavy", hp: 230, maxHp: 400, speed: 10.4, maxSpeed: 12, owned: false, weapon: "" };
      o.wanted = { level: 2, max: 5, heat: 0.35, searching: false, escape: 0.15, search: { x: 160, y: 88, r: 26 } };
      o.markers = [...cityMarkers("start").filter((m) => m.icon !== "story"), mk("cop1", "enforcer", 166, 92, "Watch Cruiser", false, {}), mk("cop2", "enforcer", 158, 70, "Watch Officer")];
      const q = quest(spec, "m1_wheels", 0, {
        instruction: "Drive the Courier Van to Rook's Garage in the Old Quarter.",
        fails: ["Do not wreck the Courier Van"],
        target: { area: "open", x: 104, y: 89, label: "Rook's Garage" },
      });
      s.quests = withQuests(s.quests, q);
      s.guide = { instruction: q.instruction, reason: "", target: q.target };
      events.push({ t: "hint", about: "wanted", text: "The Harbor Watch is after you. Break line of sight and leave the search circle until the stars fade." });
      break;
    }
    case "ow_race": {
      yaw = -0.3;
      player(s, 160, 128, Math.PI * 0.4, Flag.Driving | Flag.Hidden);
      s.entities = [...s.entities, entity({ id: 6, kind: "vehicle", ref: "street_racer", x: 160, y: 128, dir: Math.PI * 0.4 })];
      o.region = "harbor_row";
      o.vehicle = { entity: 6, ref: "street_racer", name: "Street Racer", kind: "fast_car", hp: 210, maxHp: 240, speed: 21, maxSpeed: 25, owned: false, weapon: "" };
      o.markers = [...cityMarkers("later"), mk("cp", "race", 168, 140, "Checkpoint 3", true)];
      const q = quest(spec, "a_harbor_sprint", 0, {
        progress: 2, goal: 6, timeLeft: 12.4, fails: ["Reach Lighthouse Point before the time runs out"],
        instruction: "Race to checkpoint 3 of 6.", target: { area: "open", x: 168, y: 140, label: "Checkpoint 3" },
      });
      s.quests = withQuests(s.quests, q);
      s.guide = { instruction: q.instruction, reason: "", target: q.target };
      break;
    }
    case "ow_failed": {
      s.mode = "failed";
      player(s, 128, 72, 0.2);
      o.region = "harbor_row";
      const q = quest(spec, "m4_witness", 1, { fails: ["Keep Ines Larkspur alive"], instruction: "Take Ines Larkspur to Gull Hall in Harbor Row." });
      s.quests = withQuests(s.quests, q);
      s.guide = { instruction: q.instruction, reason: "", target: null };
      o.failed = { quest: "m4_witness", title: "The Witness", why: "Ines Larkspur was killed.", canRetry: true };
      break;
    }
    case "ow_wheel":
      s.mode = "menu";
      o.menu = "weapons";
      o.arsenal = { weapons: ["fists", "bat", "pistol", "smg", "shotgun"], current: 2, mag: 9, magMax: 12, reserve: { pistol: 36, smg: 60, shotgun: 8 }, reload: 1 };
      break;
    case "ow_map": {
      s.mode = "menu";
      o.menu = "map";
      o.markers = cityMarkers("later");
      o.explored = encodeExplored([1, 2, 3, 7, 8, 9, 10, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 25, 26, 27, 28, 29, 31, 32, 33], ALL);
      const q = quest(spec, "m2_hot_cargo", 0, {
        instruction: "Pick up the Gull Crate at Pier Four in Harbor Row.", target: { area: "open", x: 168, y: 82, label: "Gull Crate" },
      });
      s.quests = withQuests(s.quests, { ...s.quests.find((x) => x.id === "m1_wheels")!, state: "done" }, q);
      s.guide = { instruction: q.instruction, reason: "", target: q.target };
      o.markers.push(mk("t", "target", 168, 82, "Gull Crate", true));
      break;
    }
    case "ow_passed":
      o.markers = cityMarkers("later");
      s.quests = withQuests(s.quests, { ...s.quests.find((x) => x.id === "m1_wheels")!, state: "done" });
      s.guide = { instruction: "Talk to Rook at Rook's Garage for the next job, Hot Cargo.", reason: "", target: { area: "open", x: 104, y: 89, label: "Rook" } };
      o.money = 790;
      events.push(
        { t: "mission", quest: "m1_wheels", state: "passed", title: "Wheels of Your Own", text: "The pistol is on your weapon wheel", reward: 150 },
        { t: "money", n: 150, total: 790 },
        { t: "weapon", weapon: "pistol", state: "pickup" },
      );
      break;
    case "ow_interior":
      s.areaId = "int_safehouse_loft";
      player(s, 10, 7, 0);
      s.guide = { instruction: "Leave the building, then talk to Rook at Rook's Garage.", reason: "", target: { area: "int_safehouse_loft", x: 10, y: 13, label: "the door out" } };
      break;
    case "ow_dusk":
      o.clock = { hour: 19.55, day: 2, phase: "dusk", sun: 0.25 };
      events.push({ t: "hint", about: "night", text: "Night is coming. Stay near your clearing until you have a shelter." });
      break;
    case "ow_craft":
      s.mode = "menu";
      o.menu = "craft";
      break;
    case "ow_items":
      s.mode = "menu";
      o.menu = "inventory";
      break;
    case "ow_build":
      o.build = { item: "plank_wall_item", block: "plank_wall", x: 99, y: 104, ok: false, why: "Too far: move closer to place it" };
      break;
    case "ow_sleep":
      s.mode = "sleep";
      o.clock = { hour: 2.4, day: 2, phase: "night", sun: 0 };
      break;
    case "ow_busy":
    case "ow_inside": {
      // No mission running: the NEXT panel, with how and a long "Then" line.
      o.markers = cityMarkers("later");
      s.quests = withQuests(s.quests, { ...s.quests.find((x) => x.id === "m1_wheels")!, state: "done" });
      s.guide = {
        instruction: "Talk to Rook at Rook's Garage in the Old Quarter for the next job.",
        reason: "Rook offers Hot Cargo.",
        target: { area: "open", x: 104, y: 89, label: "Rook" },
        how: "Walk up to Rook and press {interact}.",
        after: ["Hot Cargo: drive the stolen crates from Pier Four to the Blue Anchor Bar in Harbor Row before the Harbor Watch spots the van."],
      };
      o.explore = { level: 0, prompt: "", found: 0, total: 6, stashes: 0, stashTotal: 3, what: "", foundIds: [] };
      if (name === "ow_inside") {
        s.areaId = "int_safehouse_loft";
        player(s, 10, 7, 0);
        break;
      }
      o.call = { from: "rook_tamsin", name: "Rook", text: "Nice work on the crates, kid. Come by the garage when you can: I have a bigger job, and it pays in cash.", t: 9 };
      events.push(
        { t: "quest", quest: "m1_wheels", state: "done", text: "" },
        { t: "banner", text: "Harbor Row", sub: "Docks, cranes and the Brass Gulls' turf" },
        { t: "toast", text: "Picked up 2 Liquor Crates" },
        { t: "toast", text: "Rook's Garage is open for work" },
        { t: "toast", text: "The Harbor Watch lost your trail" },
      );
      break;
    }
    case "ow_title":
      s.mode = "title";
      save = { label: "Day 3, Harbor Row, 4 of 6 story missions", savedAt: Date.now() - 1000 * 60 * 42 };
      break;
  }
  spec = { ...spec };
  return { spec, state: s, events, paused: false, world, yaw, save };
}

/** Answers the open-world commands and Interact near a giver, the way S1 and S5 are specified to. */
export function openUi(sim: MockSim, ui: UiCommand | undefined, pressed: number): boolean {
  const s = sim.state;
  const o = s.open;
  if (!o) return false;
  const set = (p: Partial<OpenView>, mode?: SimState["mode"]) => sim.patch({ open: { ...sim.state.open!, ...p }, ...(mode ? { mode } : {}) });
  if (!ui) {
    // Interact next to the story marker opens its offer.
    if (s.mode === "playing" && pressed & Button.Interact && o.markers.some((m) => m.icon === "story")) {
      const q = sim.spec.quests.find((x) => x.mission?.kind === "story" && s.quests.find((v) => v.id === x.id)?.state === "inactive");
      if (!q) return false;
      set({
        offer: {
          quest: q.id, kind: "story", title: q.title, giver: "Rook", desc: q.desc, first: "Steal the Courier Van parked at Pier Four in Harbor Row.",
          reward: 150, currency: sim.spec.progression.currency, extras: ["A pistol for your weapon wheel"],
        },
      }, "offer");
      sim.emit({ t: "mission", quest: q.id, state: "offered", title: q.title, text: "", reward: 150 });
      return true;
    }
    return false;
  }
  if (ui.type === "call_dismiss") {
    set({ call: null });
    return true;
  }
  switch (ui.type) {
    case "menu":
      set({ menu: ui.menu || null }, ui.menu ? "menu" : "playing");
      return true;
    case "accept": {
      const id = o.offer?.quest ?? "";
      const instruction = o.offer?.first ?? "";
      set({ offer: null, markers: o.markers.filter((m) => m.icon !== "story") }, "playing");
      sim.patch({
        quests: s.quests.map((q) => (q.id === id ? { ...q, state: "active", instruction, target: { area: "open", x: 168, y: 82, label: "Courier Van" } } : q)),
        guide: { instruction, reason: "", target: { area: "open", x: 168, y: 82, label: "Courier Van" } },
      });
      sim.emit({ t: "mission", quest: id, state: "started", title: "", text: instruction, reward: 0 }, { t: "quest", quest: id, state: "started", text: instruction });
      return true;
    }
    case "decline":
      set({ offer: null }, "playing");
      return true;
    case "retry":
      set({ failed: null }, "playing");
      sim.emit({ t: "mission", quest: o.failed?.quest ?? "", state: "retry", title: o.failed?.title ?? "", text: "", reward: 0 });
      return true;
    case "abandon":
      set({ failed: null }, "playing");
      sim.patch({ quests: s.quests.map((q) => (q.id === o.failed?.quest ? { ...q, state: "inactive" } : q)) });
      sim.emit({ t: "mission", quest: o.failed?.quest ?? "", state: "abandoned", title: o.failed?.title ?? "", text: "", reward: 0 });
      return true;
    case "select_weapon": {
      const a = o.arsenal;
      if (!a) return true;
      const i = a.weapons.indexOf(ui.weapon);
      set({ arsenal: { ...a, current: i < 0 ? a.current : i } });
      sim.emit({ t: "weapon", weapon: ui.weapon, state: "switch" });
      return true;
    }
    case "craft": {
      const r = sim.spec.recipes?.find((x) => x.id === ui.recipe);
      if (!r) return true;
      const inv = { ...s.player.inventory };
      for (let k = 0; k < ui.n; k++) {
        if (!r.inputs.every((i) => (inv[i.item] ?? 0) >= i.n)) break;
        for (const i of r.inputs) inv[i.item] = (inv[i.item] ?? 0) - i.n;
        inv[r.item] = (inv[r.item] ?? 0) + r.n;
      }
      sim.patch({ player: { ...s.player, inventory: inv } });
      set({ recipes: recipeViews(sim.spec, inv, new Set(["workbench"])) });
      sim.emit({ t: "craft", recipe: r.id, item: r.item, n: r.n * ui.n });
      return true;
    }
    case "build":
      if (!ui.item) set({ build: null });
      else {
        const blk = sim.spec.items.find((i) => i.id === ui.item)?.ref ?? "";
        set({ build: { item: ui.item, block: blk, x: 94, y: 104, ok: true, why: "" } });
      }
      return true;
    case "waypoint":
      set({ waypoint: ui.clear ? null : { x: ui.x, y: ui.y } });
      return true;
    default:
      return false;
  }
}
