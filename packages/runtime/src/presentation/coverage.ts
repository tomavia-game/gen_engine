/**
 * Presentation coverage (feedback round, stream B, design item 5; docs/feedback/streams/b-visuals.md).
 *
 * One row per thing the simulation can do that a player should see or hear: every `SimEvent`
 * kind (one row per value of its `state`, `fx`, `phase`, `result` or `stage`), every `Flag`
 * bit, every `Anim` value (per entity kind where it matters) and every row of `VISUAL_STATES`.
 * Each row has one cell per presenter:
 *
 * - `r2d`    render2d/ (PixiJS, regional side and top view)
 * - `r3d`    render3d/ (three.js diorama of regional games)
 * - `open3d` render3d/ with render3d/open/ (the 3D open world, its flesh/ layers)
 * - `open2d` render2d/ with render2d/open/ (the 2D open-world fallback)
 * - `audio`  audio/ (sound effects, loops, music)
 * - `hud`    ui/ (React HUD)
 *
 * A cell is a probe (the test feeds the row's sample into the real handler with a recording
 * sink; probes.ts), a source check (the handler's file has a handling site; weaker), an
 * explicit waiver with its reason, or a known gap. `coverage.test.ts` holds the table to the
 * contract read from packages/spec/src/sim.ts, so a new kind, state, flag or anim fails until
 * it gets a row. Gaps print as a report; with `PRESENTATION_STRICT` they fail.
 */
import { Flag, VISUAL_STATES, type EntityView, type SimEvent } from "@gen/spec";
import type { EntityProbeName, EventProbeName } from "./probes";

/** Gaps fail the test when true. Strict since every gap of the first audit was closed (2026-12-14); env PRESENTATION_STRICT=0 gives the report without failing. */
export const PRESENTATION_STRICT = true;

export const PRESENTERS = ["r2d", "r3d", "open3d", "open2d", "audio", "hud"] as const;
export type Presenter = (typeof PRESENTERS)[number];
export const RENDERERS: readonly Presenter[] = ["r2d", "r3d", "open3d", "open2d"];

export type Cell =
  | { how: "probe"; probe: EventProbeName | EntityProbeName; note?: string }
  /** `file` is relative to packages/runtime/src; `match` runs on the file with comments stripped. */
  | { how: "source"; file: string; match: RegExp; note?: string }
  | { how: "waived"; why: string }
  | { how: "gap"; note: string };

export interface Row {
  /** `event:<kind>`, `event:<kind>:<value>`, `flag:<Key>`, `anim:<value>[@<entity kind>]`, `visual:<VisualStateDef.id>`. */
  id: string;
  family: "event" | "flag" | "anim" | "visual";
  /** For probes of event rows. */
  sample?: SimEvent;
  /** For probes of entity rows. */
  entity?: EntityView;
  /** Set on rows written ahead of a contract change that has not landed: who adds it. Such rows are skipped until it lands. */
  planned?: string;
  cells: Record<Presenter, Cell>;
}

/* ------------------------------------------------------------- cell helpers */

const P = (probe: EventProbeName | EntityProbeName, note?: string): Cell => ({ how: "probe", probe, ...(note ? { note } : {}) });
const S = (file: string, match: RegExp, note?: string): Cell => ({ how: "source", file, match, ...(note ? { note } : {}) });
const W = (why: string): Cell => ({ how: "waived", why });
const G = (note: string): Cell => ({ how: "gap", note });

/** The reason a renderer may skip an event that is not at a place. The test rejects it on world events. */
export const NOT_IN_WORLD = "not a place in the world: the HUD and audio carry it";
const NW = W(NOT_IN_WORLD);
const REG = W("open-world only: a regional game never emits it");
const LOOK = W("a look, not a sound");
const IN_WORLD = W("shown in the world, not HUD news");

const F2 = P("fx2"), F3 = P("fx3"), A = P("audio"), H = P("hud");
/** The 2D open-world fallback's flesh layer (render2d/open/flesh2d/): event effects and what its plan draws. */
const FL2 = (note: string) => P("flesh2d", note);

// Files, relative to packages/runtime/src.
const R2D = "render2d/Renderer2D.ts", R3D = "render3d/Renderer3D.ts";
const E2 = "render2d/entities.ts", E3 = "render3d/entities.ts";
const OW3 = "render3d/open/OpenWorld3D.ts", VM = "render3d/viewmodel.ts";
const VEH3 = "render3d/open/vehicles.ts", VEH2 = "render2d/open/vehicles.ts", OPEN2 = "render2d/open/index.ts", MARKS2 = "render2d/open/marks.ts";
const LIFE3 = "render3d/open/flesh/life.ts", STORY3 = "render3d/open/flesh/story.ts", WILD3 = "render3d/open/flesh/wild.ts";
const EXPL3 = "render3d/open/flesh/explore.ts", CITY3 = "render3d/open/flesh/city.ts", ITEMS3 = "render3d/open/flesh/items.ts";
const OHUD = "ui/open/OpenHud.tsx", STORYH = "ui/open/flesh/StoryHud.tsx", LIFEH = "ui/open/flesh/LifeHud.tsx", WILDH = "ui/open/flesh/WildHud.tsx";
/** The sim writes the tame toast itself (path relative to packages/runtime/src). */
const TAME_SIM = "../../sim/src/open/wild/tame.ts";
const CITYH = "ui/open/flesh/CityHud.tsx", EXPLH = "ui/open/flesh/ExploreHud.tsx", CLARH = "ui/open/flesh/ClarityHud.tsx";

/** All four renderers by the shared effect handlers (both open renderers run them too; see probes.ts). */
const FX4 = { r2d: F2, r3d: F3, open3d: F3, open2d: F2 } as const;
/** No renderer: the event is not at a place. */
const NW4 = { r2d: NW, r3d: NW, open3d: NW, open2d: NW } as const;

/* ------------------------------------------------------------------ samples */

/** One sample of every SimEvent kind for the probes. Typed over the union, so a new kind needs one here too. */
export const SAMPLES: { [K in SimEvent["t"]]: Extract<SimEvent, { t: K }> } = {
  hit: { t: "hit", target: 2, source: 1, dmg: 10, x: 12, y: 5, crit: false, element: "none", killed: false },
  player_hurt: { t: "player_hurt", dmg: 10, x: 10, y: 5 },
  blocked: { t: "blocked", target: 2, x: 11, y: 5 },
  death: { t: "death", id: 2, kind: "enemy", ref: "mill_rat", x: 12, y: 5 },
  spawn: { t: "spawn", id: 3, kind: "enemy", ref: "mill_rat", x: 14, y: 5 },
  move_fx: { t: "move_fx", fx: "jump", id: 1, x: 10, y: 5 },
  attack: { t: "attack", id: 1, weapon: "lantern_swing", kind: "melee_swing", x: 10, y: 5, dir: 0, combo: 0 },
  shoot: { t: "shoot", id: 2, variant: "ink", x: 12, y: 5, dir: 3 },
  tell: { t: "tell", id: 2, pattern: "charge", x: 12, y: 5 },
  explosion: { t: "explosion", x: 12, y: 5, r: 2, element: "fire" },
  destruct: { t: "destruct", id: 7, kind: "vehicle", ref: "street_sedan", stage: "wreck", from: "burning", x: 12, y: 5, dir: 0, cause: "blast" },
  pickup: { t: "pickup", item: "glim", n: 1, x: 10, y: 5 },
  object: { t: "object", id: 9, ref: "chest_1", type: "chest", state: "open", x: 11, y: 5 },
  checkpoint: { t: "checkpoint", x: 10, y: 5 },
  quest: { t: "quest", quest: "q", state: "advanced", text: "Find the van" },
  toast: { t: "toast", text: "Saved" },
  banner: { t: "banner", text: "Harbor Row", sub: "" },
  hint: { t: "hint", about: "jump", text: "Press {jump} to jump." },
  dialogue: { t: "dialogue", state: "open", id: "d" },
  boss: { t: "boss", ref: "b", state: "intro", phase: 0, bark: "You will not pass." },
  wave: { t: "wave", n: 1, of: 3, state: "start" },
  ability: { t: "ability", ability: "dash" },
  levelup: { t: "levelup", level: 2 },
  upgrade: { t: "upgrade", id: "u" },
  shake: { t: "shake", amount: 1 },
  hitstop: { t: "hitstop", ticks: 3 },
  flash: { t: "flash", color: "#ffffff" },
  area: { t: "area", from: "a", to: "b" },
  ambience: { t: "ambience", lighting: "day", weather: "none", music: "eerie" },
  respawn: { t: "respawn", x: 10, y: 5 },
  end: { t: "end", result: "won", text: "You won." },
  vehicle: { t: "vehicle", id: 3, ref: "car", state: "enter", x: 11, y: 5 },
  crash: { t: "crash", id: 3, x: 11, y: 5, speed: 12 },
  wanted: { t: "wanted", level: 2, from: 1 },
  crime: { t: "crime", crime: "theft", x: 11, y: 5 },
  weapon: { t: "weapon", weapon: "pistol", state: "reload" },
  money: { t: "money", n: 50, total: 120 },
  rep: { t: "rep", faction: "nightjar", value: -35, attitude: "hostile" },
  mission: { t: "mission", quest: "q", state: "passed", title: "Q", text: "", reward: 50 },
  race: { t: "race", quest: "q", i: 1, of: 6, x: 11, y: 5 },
  clock: { t: "clock", phase: "night", day: 1 },
  discover: { t: "discover", poi: "p", name: "Pier 4", kind: "garage" },
  save: { t: "save", label: "Day 1" },
  block: { t: "block", state: "mined", block: "stone_rock", x: 11, y: 5, progress: 1 },
  craft: { t: "craft", recipe: "r", item: "plank", n: 4 },
  say: { t: "say", id: 4, who: "Rook", text: "Morning." },
  world_event: { t: "world_event", kind: "mugging", state: "start", text: "A thief is robbing someone. Stop him.", x: 14, y: 5 },
  companion: { t: "companion", npc: "rook", state: "joined" },
  call: { t: "call", from: "rook", name: "Rook", text: "Get off the main road." },
  act: { t: "act", n: 2, title: "The Docks", text: "The harbour is open. Find the foreman." },
  stealth: { t: "stealth", state: "noticed" },
  climb: { t: "climb", state: "up", x: 10, y: 5 },
  secret: { t: "secret", kind: "stash", found: 1, total: 6, x: 10, y: 5 },
  building: { t: "building", state: "enter", x: 10, y: 5 },
  need: { t: "need", need: "hunger", state: "low" },
  eat: { t: "eat", item: "stew" },
  tame: { t: "tame", creature: "hound", name: "Hound" },
  grown: { t: "grown", block: "wheat", x: 10, y: 5 },
  fish: { t: "fish", state: "catch", item: "trout" },
  job: { t: "job", job: "cab", state: "step", pay: 40, text: "Fare delivered." },
  property: { t: "property", property: "loft", state: "bought", n: 900 },
  busted: { t: "busted", cost: 50 },
  sell: { t: "sell", item: "hide", n: 2, money: 30 },
  lesson: { t: "lesson", about: "move", state: "show" },
};

/** Placeholder entity for entity probes; rows override the fields they test. */
export const SAMPLE_ENTITY: EntityView = {
  id: 20, kind: "enemy", ref: "x", x: 12, y: 5, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0,
  anim: "idle", animT: 0, hp: 10, maxHp: 10, flags: 0, hurtT: -1, scale: 1, telegraphs: [], variant: "", light: 0,
};

type Cells = Record<Presenter, Cell>;

/** An event row; `value` is the discriminator value, set on the sample's `field`. */
function ev<K extends SimEvent["t"]>(kind: K, value: string | null, cells: Cells, field = "state"): Row {
  const sample = (value === null ? SAMPLES[kind] : { ...SAMPLES[kind], [field]: value }) as SimEvent;
  return { id: value === null ? `event:${kind}` : `event:${kind}:${value}`, family: "event", sample, cells };
}

/* -------------------------------------------------------------- event rows */

const MOVE_FX = ["jump", "double_jump", "land", "dash", "wall_jump", "step", "ground_pound", "splash", "bounce"] as const;

const EVENT_ROWS: Row[] = [
  ev("hit", null, { ...FX4, audio: A, hud: W("the damage number and the foe's health bar are drawn in the world; the player's own damage is player_hurt") }),
  ev("player_hurt", null, { ...FX4, audio: A, hud: H }),
  ev("blocked", null, { ...FX4, audio: A, hud: IN_WORLD }),
  ev("death", null, { ...FX4, audio: A, hud: IN_WORLD }),
  ev("spawn", null, { ...FX4, audio: A, hud: IN_WORLD }),
  ...MOVE_FX.map((fx) => ev("move_fx", fx, {
    r2d: F2,
    r3d: F3,
    open3d: fx === "wall_jump" ? W("side view only: open worlds are top view") : F3,
    open2d: fx === "wall_jump" ? W("side view only: open worlds are top view") : F2,
    audio: A,
    hud: W("movement feedback lives in the world"),
  }, "fx")),
  ev("attack", null, {
    r2d: S(R2D, /case "attack":\s*this\.entities\.onAttack/, "the body swings (entities.onAttack); no effect of its own"),
    r3d: S(R3D, /case "attack":\s*this\.entities\.onAttack/, "the body swings (entities.onAttack)"),
    open3d: S(VM, /ev\.t === "attack"/, "the first-person hands swing; the body swings through Renderer3D as in r3d"),
    open2d: S(R2D, /case "attack":\s*this\.entities\.onAttack/, "the body swings (entities.onAttack)"),
    audio: A, hud: IN_WORLD,
  }),
  ev("shoot", null, { ...FX4, audio: A, hud: IN_WORLD }),
  ev("tell", null, { ...FX4, audio: A, hud: IN_WORLD }),
  ev("explosion", null, { ...FX4, audio: A, hud: IN_WORLD }),
  ev("pickup", null, { ...FX4, audio: A, hud: H }),
  ...(["open", "on", "break", "use"] as const).map((s) => ev("object", s, { ...FX4, audio: A, hud: IN_WORLD })),
  ...(["close", "off"] as const).map((s) => {
    const frame = s === "close" ? /closed: \[\s*"closed"/ : /off: \[\s*"off"/;
    const note = `no effect: the sprite swaps to its "${s === "close" ? "closed" : "off"}" frame when the art has one (lights go out), else stays as it was`;
    return ev("object", s, { r2d: S(E2, frame, note), r3d: S(E3, frame, note), open3d: S(E3, frame, note), open2d: S(E2, frame, note), audio: A, hud: IN_WORLD });
  }),
  ev("checkpoint", null, { ...FX4, audio: A, hud: H }),
  ...(["started", "advanced", "done"] as const).map((s) => ev("quest", s, { ...NW4, audio: A, hud: H })),
  ev("toast", null, { ...NW4, audio: A, hud: H }),
  ev("banner", null, { ...NW4, audio: A, hud: H }),
  ev("hint", null, { ...NW4, audio: A, hud: H }),
  ...(["open", "node", "close"] as const).map((s) => ev("dialogue", s, { ...NW4, audio: A, hud: S("ui/screens/Dialogue.tsx", /dialogue_advance/, "the dialogue box follows state.dialogue") })),
  ...(["intro", "phase"] as const).map((s) => ev("boss", s, { ...FX4, audio: A, hud: H })),
  ev("boss", "defeated", { ...{ r2d: W("the boss's death event draws the big burst and shake"), r3d: W("the boss's death event draws the big burst and shake"), open3d: W("the boss's death event draws the big burst and shake"), open2d: W("the boss's death event draws the big burst and shake") }, audio: A, hud: H }),
  ...(["start", "cleared"] as const).map((s) => ev("wave", s, { ...NW4, audio: A, hud: H })),
  ev("ability", null, { ...NW4, audio: A, hud: H }),
  ev("levelup", null, { ...NW4, audio: A, hud: S("ui/screens/Menus.tsx", /state\.draft/, "the level-up draft screen follows the mode") }),
  ev("upgrade", null, { ...NW4, audio: A, hud: H }),
  ev("shake", null, { ...FX4, audio: W("a camera effect; what caused it sounds"), hud: W("a camera effect") }),
  ev("hitstop", null, {
    r2d: S("player/loop.ts", /realDt[^\n]*\*\s*timeScale/, "the frame freezes: the shell steps the sim by timeScale"),
    r3d: S("player/loop.ts", /realDt[^\n]*\*\s*timeScale/, "as r2d"), open3d: S("player/loop.ts", /realDt[^\n]*\*\s*timeScale/, "as r2d"), open2d: S("player/loop.ts", /realDt[^\n]*\*\s*timeScale/, "as r2d"),
    audio: W("a freeze; the hit that caused it sounds"), hud: W("a freeze of the world"),
  }),
  ev("flash", null, { ...FX4, audio: W("a screen effect; what caused it sounds"), hud: W("drawn by the renderers' flash layer") }),
  ev("area", null, {
    r2d: S(R2D, /async setArea\(/, "the shell calls setArea, which fades to the new area"), r3d: S(R3D, /async setArea\(/, "as r2d"),
    open3d: S(R3D, /async setArea\(/, "as r2d (interiors)"), open2d: S(R2D, /async setArea\(/, "as r2d (interiors)"),
    audio: A, hud: W("the sim sends a banner with the area's name"),
  }),
  ev("ambience", null, {
    r2d: S(R2D, /state\.lighting !== this\.lighting/, "lighting and weather follow state"), r3d: S(R3D, /state\.lighting !== this\.lightingId/, "lighting and weather follow state"),
    open3d: S(OW3, /applyDay\(state/, "the clock drives the light"), open2d: S(OPEN2, /clockPreset\(o\.clock/, "the clock drives the light"),
    audio: S("audio/engine.ts", /director\.update\(state/, "music mood follows state.music"), hud: W("atmosphere, not HUD news"),
  }),
  ev("respawn", null, { ...FX4, audio: A, hud: IN_WORLD }),
  ...(["won", "lost"] as const).map((r) => ev("end", r, { ...NW4, audio: A, hud: H }, "result")),

  // Open-world events.
  ev("vehicle", "enter", { r2d: REG, r3d: REG, open3d: S(VEH3, /Flag\.Driving/, "the walker is hidden and the car carries the driver; no door or step effect"), open2d: S(VEH2, /Flag\.Driving/, "as open3d"), audio: A, hud: S(OHUD, /state\.open\?\.vehicle/, "the vehicle gauge appears") }),
  ev("vehicle", "exit", { r2d: REG, r3d: REG, open3d: S(VEH3, /Flag\.Driving/, "the walker reappears beside the car"), open2d: S(VEH2, /Flag\.Driving/, "as open3d"), audio: A, hud: S(OHUD, /state\.open\?\.vehicle/, "the vehicle gauge goes") }),
  ev("vehicle", "wreck", {
    r2d: REG, r3d: REG,
    open3d: S(VEH3, /stage === "burning"/, "the body chars in place in a burst of flame, keeping its heading; large flames, a smoke column and a fire light follow"),
    open2d: S(VEH2, /charredArt\(e\.ref, art\)/, "the body chars in place in its heading (its own top frame baked by assets/derive.ts), large flames, dark smoke, a flickering fire light"),
    audio: A, hud: W("the burning car and its alarm sound carry it; the sim's telegraph circle shows the blast radius"),
  }),
  ev("vehicle", "horn", { r2d: REG, r3d: REG, open3d: W("a sound: a horn has no picture"), open2d: W("a sound: a horn has no picture"), audio: A, hud: IN_WORLD }),
  ...(["siren_on", "siren_off"] as const).map((s) => ev("vehicle", s, { r2d: REG, r3d: REG, open3d: S(VEH3, /Flag\.Siren/, "light bar flashes while the flag is on"), open2d: S(VEH2, /Flag\.Siren/, "red and blue lights while the flag is on"), audio: A, hud: IN_WORLD })),
  ev("vehicle", "skid", { r2d: REG, r3d: REG, open3d: P("fx3", "tyre smoke at the rear wheels; dark streaks on the road from the skid decal layer (decals.ts), fading after a few seconds, capped"), open2d: P("veh2d", "tyre smoke and two dark skid marks at the rear wheels, fading (decal pool)"), audio: A, hud: IN_WORLD }),
  ev("crash", null, {
    r2d: REG, r3d: REG,
    open3d: P("fx3", "sparks thrown toward what was hit (nx, ny) and dust, scaled by speed; a camera kick for the player's own vehicle only"),
    open2d: P("veh2d", "sparks off the surface hit (crash.nx, ny) and dust at the impact, shake on a hard one, scaled by speed"),
    audio: A, hud: IN_WORLD,
  }),
  ev("wanted", null, { ...NW4, audio: A, hud: S(OHUD, /state\.open\?\.wanted/, "the wanted stars follow state") }),
  ev("crime", null, {
    r2d: REG, r3d: REG,
    open3d: W("the wanted meter's heat and the crime sound carry it; nothing marks the spot, by design (witnesses react through their own entities)"),
    open2d: W("as open3d"),
    audio: A, hud: S(OHUD, /state\.open\?\.wanted/, "the wanted meter's heat rises"),
  }),
  ...(["switch", "reload", "reloaded"] as const).map((s) => ev("weapon", s, {
    ...NW4,
    open3d: s === "switch" ? S(VM, /heldKind\(/, "the first-person hands show the held weapon")
      : s === "reload" ? S(VM, /reloadDip\(this\.reloadAge/, "first person: the hands dip and tilt the weapon in; overhead and chase: a dull glint at the hands (OpenWorld3D reloadCue)")
      : S(OW3, /this\.reloadCue\(state, ev\.state === "reloaded"\)/, "overhead and chase: a bright glint and sparks at the hands; first person: the hands come back up (viewmodel reloadDip)"),
    audio: A, hud: S(OHUD, /a\.reload < 1/, "the weapon gauge shows the weapon and the reload ring"),
  })),
  ...(["empty", "pickup"] as const).map((s) => ev("weapon", s, { ...NW4, audio: A, hud: H })),
  ev("money", null, { ...NW4, audio: A, hud: H }),
  ev("rep", null, { ...NW4, audio: A, hud: H }),
  ev("mission", "offered", { ...NW4, audio: A, hud: S("ui/open/MissionCards.tsx", /state\.open\?\.offer/, "the offer card follows mode offer") }),
  ev("mission", "started", { ...NW4, audio: A, hud: W("the quest event of the same tick shows the New objective card") }),
  ev("mission", "passed", { ...NW4, audio: A, hud: H }),
  ev("mission", "failed", { ...NW4, audio: A, hud: S("ui/open/index.tsx", /case "failed"/, "the failed screen follows mode failed") }),
  ...(["retry", "abandoned"] as const).map((s) => ev("mission", s, { ...NW4, audio: A, hud: H })),
  ev("race", null, {
    r2d: REG, r3d: REG,
    open3d: P("fx3", "a gold ring bursts from the gate with stars and a light; bigger at the last gate"), open2d: FL2("a gold ring burst, stars and a light at the gate"),
    audio: A, hud: H,
  }),
  ...(["dawn", "day", "dusk", "night"] as const).map((p) => ev("clock", p, {
    r2d: REG, r3d: REG, open3d: S(OW3, /applyDay\(state/, "sky and light follow the clock"), open2d: S(OPEN2, /clockPreset\(o\.clock/, "light follows the clock"),
    audio: A, hud: S(OHUD, /state\.open\?\.clock/, "the clock widget"),
  }, "phase")),
  ev("discover", null, { ...NW4, audio: A, hud: H }),
  ev("save", null, { ...NW4, audio: A, hud: W("the shell shows 'Saved' once the browser write succeeded") }),
  ev("block", "hit", { r2d: REG, r3d: REG, open3d: S(OW3, /ev\.t === "block"/, "crack overlay and chips"), open2d: FL2("chips in the block's colour, a flash and a crack over the tile that deepens with progress"), audio: A, hud: IN_WORLD }),
  ev("block", "mined", { r2d: REG, r3d: REG, open3d: S(OW3, /ev\.t === "block"/, "the block clears with dust"), open2d: FL2("debris in the block's colour, dust, a ring and a small shake; the cell clears through edits"), audio: A, hud: IN_WORLD }),
  ev("block", "placed", { r2d: REG, r3d: REG, open3d: S(OW3, /ev\.t === "block"/, "the block appears with a puff"), open2d: FL2("the cell is redrawn with the block and a puff of dust"), audio: A, hud: IN_WORLD }),
  ev("craft", null, { ...NW4, audio: A, hud: H }),
  ev("say", null, { r2d: REG, r3d: REG, open3d: S(LIFE3, /e\.say/, "a speech bubble over the speaker"), open2d: FL2("a speech bubble with the line over the speaker, fading in and out"), audio: A, hud: W("drawn in the world over the speaker") }),
  ev("world_event", "start", { r2d: REG, r3d: REG, open3d: S(LIFE3, /state\.open\?\.event/, "a marker over the street event"), open2d: FL2("a pulsing blue ring and a \"!\" marker where the event is, gone with the event"), audio: A, hud: S(LIFEH, /state\.open\?\.event|open\.event/, "the street event card") }),
  ...(["done", "missed"] as const).map((s) => ev("world_event", s, { r2d: REG, r3d: REG, open3d: W("the result is a HUD card; the marker leaves with the event"), open2d: W("the result is a HUD card"), audio: A, hud: H })),
  ...(["joined", "left", "down", "up"] as const).map((s) => ev("companion", s, {
    r2d: REG, r3d: REG,
    open3d: S(LIFE3, /state\.open\?\.companions/, s === "down" ? "a cross over a downed companion" : "a marker over each companion"),
    open2d: FL2(s === "down" ? "a red ring and a red cross over the downed companion" : s === "left" ? "a puff where the companion leaves; the ring goes" : "a green ring at the feet and a chevron overhead, with a burst"),
    audio: A, hud: S(LIFEH, /state\.open\?\.companions/, "the companion list"),
  })),
  ev("call", null, { ...NW4, audio: A, hud: S(STORYH, /CallView|\.call\b/, "the call card") }),
  ev("act", null, { ...NW4, audio: A, hud: H }),
  ...(["hidden", "noticed", "spotted"] as const).map((s) => ev("stealth", s, {
    r2d: REG, r3d: REG, open3d: S(STORY3, /state\.open\?\.stealth/, "sight cones fill with notice"), open2d: FL2(s === "hidden" ? "amber sight cones on the ground" : s === "noticed" ? "cones warm toward red and a \"?\" over the watcher" : "red cones and a pulsing \"!\" over the watcher"),
    audio: A, hud: S(STORYH, /state\.open\?\.stealth/, "the notice meter"),
  })),
  ...(["up", "down", "zip", "vault"] as const).map((s) => ev("climb", s, {
    r2d: REG, r3d: REG, open3d: S(VM, /ev\.t === "climb"/, "the hands reach; the body is drawn at roof height (Flag.Raised)"),
    open2d: FL2(s === "zip" ? "a pale streak of sparks and a ring" : s === "vault" ? "a scuff of dust" : "dust at the wall and a pale ring; the body lifts onto the roof (Flag.Raised)"),
    audio: A, hud: IN_WORLD,
  })),
  ev("secret", null, {
    r2d: REG, r3d: REG,
    open3d: P("fx3", "a glow, a burst of glints, a ring and a light where it was found; its glint goes out"),
    open2d: FL2("a burst of glints, a glow and a light where it was; the glint goes out"),
    audio: A, hud: S(EXPLH, /v\.found/, "the found counter"),
  }),
  ...(["enter", "leave"] as const).map((s) => ev("building", s, {
    r2d: REG, r3d: REG, open3d: P("fx3", "a short warm flash of light, a ring and a light at the door"), open2d: FL2("a warm flash of light at the door"),
    audio: A, hud: IN_WORLD,
  })),
  ...(["low", "empty"] as const).map((s) => ev("need", s, { ...NW4, audio: A, hud: S(WILDH, /hunger/, "the needs bars, red below a third") })),
  ev("need", "ok", { ...NW4, audio: W("recovering needs no cue"), hud: S(WILDH, /hunger/, "the needs bars") }),
  ev("eat", null, { ...NW4, open3d: S(VM, /showFood\(/, "the hands show the food"), audio: A, hud: S(WILDH, /hunger/, "the needs bar refills") }),
  ev("tame", null, { ...NW4, open3d: S(WILD3, /Flag\.Tame/, "a tamed animal gets its collar"), open2d: FL2("a burst of pink stars and a ring; then a heart overhead and a pink collar ring"), audio: A, hud: S(TAME_SIM, /g\.emit\(\{ t: "toast", text \}\);\s*\}\s*g\.emit\(\{ t: "tame"/, "the sim's toast of the same tick names the animal and what it does now (follows you, stays, gives an item); a card would say it twice") }),
  ev("grown", null, { r2d: REG, r3d: REG, open3d: S(WILD3, /needs\?\.crops/, "crop cards grow by stage"), open2d: FL2("crops drawn by stage on tilled soil (shoots, green heads, gold heads) and a sparkle when grown"), audio: A, hud: IN_WORLD }),
  ...(["cast", "bite", "miss"] as const).map((s) => ev("fish", s, { ...NW4, open3d: S(WILD3, /needs\?\.fishing/, "the line and bobber, red on a bite"), open2d: FL2(s === "miss" ? "a ripple where the bobber was" : "the line and bobber from the player, red and dipping on a bite, with a splash"), audio: A, hud: S("input/prompts.ts", /needs\?\.fishing\?\.state === "bite"/, "the prompt stack shows the fishing prompt, urgent on a bite") })),
  ev("fish", "catch", { ...NW4, open3d: S(ITEMS3, /ev\.t === "fish"/, "the caught fish is held up"), open2d: FL2("a splash of droplets at the bobber and stars over the player"), audio: A, hud: S("input/prompts.ts", /needs\?\.fishing\?\.state === "bite"/, "the prompt stack shows the fishing prompt, urgent on a bite") }),
  ...(["start", "step", "done", "failed"] as const).map((s) => ev("job", s, { ...NW4, open3d: S(CITY3, /o\?\.job/, "the job's target marker"), audio: A, hud: S(CITYH, /\.job\b/, "the job panel") })),
  ...(["bought", "income"] as const).map((s) => ev("property", s, { ...NW4, open3d: S(CITY3, /o\?\.properties/, "the property sign turns owned"), audio: A, hud: S(CITYH, /propert/, "the property prompt and bank") })),
  ev("busted", null, { ...NW4, audio: A, hud: H }),
  ev("sell", null, { ...NW4, audio: A, hud: S("ui/open/flesh/CitySell.tsx", /shop_sell/, "the sell list updates") }),
  ...(["show", "done"] as const).map((s) => ev("lesson", s, { ...NW4, audio: A, hud: S(CLARH, /state\.open\?\.tutorial/, "the lesson card") })),
];

/** How the 3D open world shows each destruct stage (P3). */
const WPLAN3 = "render3d/open/wreckPlan.ts", FX3F = "render3d/fx.ts";
const DESTRUCT3: Record<(typeof DESTRUCT_STAGES)[number], Cell> = {
  intact: S(VEH3, /vehicleStage\(e\)/, "the stage is read from state every frame: a repaired vehicle stops smoking"),
  dented: S(FX3F, /ev\.stage === "dented"/, "a grey puff and a few sparks at the change; light grey smoke from the engine end after"),
  smoking: S(FX3F, /ev\.stage === "smoking"/, "a dark puff and a spark burst at the change; dark smoke and a flicker after"),
  burning: S(VEH3, /stage === "burning"/, "the body chars in a burst of flame, keeping its heading"),
  wreck: S(FX3F, /ev\.stage === "wreck"/, "the vehicle's blast (or the explosion with its source, whichever comes first)"),
  gone: S(VEH3, /GHOST_S/, "the husk sinks away over about a second instead of popping"),
};

/** What the 2D fallback adds at each change of stage (render2d/open/vehfx.ts); the lasting look is vehicles.ts's. */
const DESTRUCT2: Record<"dented" | "smoking" | "burning" | "wreck" | "gone", string> = {
  dented: "a light grey puff and a few sparks; light wisps from the engine end after",
  smoking: "a dark puff and a spark burst; dark smoke, sparks and a small flicker after",
  burning: "a burst of flame over the body and a pop of light; the body chars in place",
  wreck: "the blast once (with the explosion of the same tick): flash, fireball or fx:explosion flipbook, rings, sparks, 6 to 10 debris pieces, smoke column, light, shake, scorch",
  gone: "dust as the husk fades out over a second",
};

/** Stream C's destruction stages (destruction.ts; in sim.ts since C's commit 12f3ef1). */
const DESTRUCT_STAGES = ["intact", "dented", "smoking", "burning", "wreck", "gone"] as const;
/** Only open worlds spawn vehicles (packages/sim/src/open/vehicles/), so a regional renderer never draws one. */
const VEH_ONLY = W("vehicles exist only in open worlds: a regional game has none to damage or wreck");
const DESTRUCT_ROWS: Row[] = [
  ...DESTRUCT_STAGES.map((stage): Row => ({
    id: `event:destruct:${stage}`, family: "event", sample: { ...SAMPLES.destruct, stage },
    cells: {
      r2d: VEH_ONLY, r3d: VEH_ONLY,
      open3d: DESTRUCT3[stage], open2d: stage === "intact" ? W("returning to intact: the body's look follows hp (vehicles.ts), no one-shot cue") : P("veh2d", DESTRUCT2[stage]),
      audio: stage === "intact" ? W("returning to intact needs no cue") : stage === "gone" ? W("a husk taken away out of sight needs no sound") : A,
      hud: W("a change in the world, not HUD news"),
    },
  })),
];

/* --------------------------------------------------------------- flag rows */

/** A vehicle on its fuse: 0 hp, `Flag.Wrecking`, the blast circle half way. */
const FUSE_CAR: EntityView = {
  ...SAMPLE_ENTITY, id: 31, kind: "vehicle", ref: "courier_van", hp: 0, maxHp: 40, flags: Flag.Wrecking,
  telegraphs: [{ shape: "circle", x: 12, y: 5, r: 2.5, w: 0, dir: 0, t: 0.5 }],
};

function flag(key: string, cells: Cells, entity?: EntityView): Row {
  return { id: `flag:${key}`, family: "flag", cells, ...(entity ? { entity } : {}) };
}
/** The same handling site in both entity layers (regional and open worlds draw non-vehicle entities with them). */
const ENT = (re: RegExp, note: string) => ({ r2d: S(E2, re, note), r3d: S(E3, re, note), open3d: S(E3, re, note), open2d: S(E2, re, note) });
const NOHUD = W("a look on the entity");

const FLAG_ROWS: Row[] = [
  flag("Invulnerable", { ...ENT(/Flag\.Invulnerable/, "the player blinks"), audio: LOOK, hud: NOHUD }),
  flag("Grounded", { r2d: S(E2, /Flag\.Grounded/, "landing squash and shadow"), r3d: W("physics state: the shadow follows the height"), open3d: W("physics state"), open2d: S(E2, /Flag\.Grounded/, "as r2d"), audio: W("landing sounds come from move_fx"), hud: W("physics state") }),
  flag("Burning", { ...ENT(/Flag\.Burning/, "tint and flame particles"), audio: P("fireLoop"), hud: NOHUD }, { ...SAMPLE_ENTITY, flags: Flag.Burning }),
  flag("Chilled", { ...ENT(/Flag\.Chilled/, "blue tint"), audio: LOOK, hud: NOHUD }),
  flag("Poisoned", { ...ENT(/Flag\.Poisoned/, "green tint and bubbles"), audio: LOOK, hud: NOHUD }),
  flag("Stunned", { ...ENT(/const stunned = \w+ && isStunned\(e\)/, "a foe's anim stun or the player's flag: the body wobbles under circling stars (assets/stateLook.ts)"), audio: LOOK, hud: NOHUD }),
  flag("Shielded", { ...ENT(/Flag\.Shielded/, "a shield bubble"), audio: LOOK, hud: NOHUD }),
  flag("Hidden", { ...ENT(/Flag\.Hidden/, "not drawn"), audio: W("hidden things are silent"), hud: NOHUD }),
  flag("Flying", { ...ENT(/Flag\.Flying/, "hover bob and a detached shadow"), audio: LOOK, hud: NOHUD }),
  flag("Hostile", { ...ENT(/Flag\.Hostile/, "the red outline and health bar"), audio: LOOK, hud: NOHUD }),
  flag("Interactable", {
    r2d: S(E2, /markerTex/, "the interact marker"), r3d: S(E3, /interactBubble/, "the interact bubble"), open3d: S(E3, /interactBubble/, "the interact bubble"), open2d: S(E2, /markerTex/, "the interact marker"),
    audio: LOOK, hud: S("ui/labels.ts", /Flag\.Interactable/, "the prompt names it"),
  }),
  flag("Elite", { ...ENT(/Flag\.Elite/, "a larger, outlined body"), audio: LOOK, hud: NOHUD }),
  flag("Enraged", { ...ENT(/Flag\.Enraged/, "red tint"), audio: LOOK, hud: NOHUD }),
  flag("Driving", { r2d: REG, r3d: REG, open3d: S(OW3, /Flag\.Driving/, "the walker is hidden and the car drawn"), open2d: S(E2, /Flag\.Driving/, "the walker is hidden"), audio: S("audio/open/loops.ts", /engineTone/, "the engine loop"), hud: S(OHUD, /state\.open\?\.vehicle/, "the vehicle gauge") }),
  flag("Siren", { r2d: REG, r3d: REG, open3d: S(VEH3, /Flag\.Siren/, "the light bar flashes"), open2d: S(VEH2, /Flag\.Siren/, "red and blue lights"), audio: P("sirenLoop"), hud: NOHUD }, { ...SAMPLE_ENTITY, id: 30, kind: "vehicle", ref: "police_car", flags: Flag.Siren }),
  flag("Pursuing", { r2d: REG, r3d: REG, open3d: W("pursuers look like themselves; the pursuit shows through sirens and the wanted meter"), open2d: W("as open3d"), audio: W("sirens carry it"), hud: S(OHUD, /state\.open\?\.wanted/, "the wanted meter") }),
  flag("Neutral", { ...ENT(/Flag\.Hostile/, "neutral shows as no red outline and no health bar"), audio: LOOK, hud: NOHUD }),
  flag("Owned", { r2d: REG, r3d: REG, open3d: S(VEH3, /if \(ownMarked\(e\.flags, isPlayer\)\) this\.ownMark\(/, "a soft ground glow and a slow pulsing ring in the accent colour (a cyan when the accent is red) under the parked vehicle; not on the one being driven"), open2d: S(VEH2, /Flag\.Owned/, "headlights at night"), audio: LOOK, hud: W("the map marks the player's vehicle") }),
  flag("Wrecked", { r2d: VEH_ONLY, r3d: VEH_ONLY, open3d: S(WPLAN3, /case "wreck":/, "the husk: charred and crumpled in its heading, thin smoke dying over 20 s, a scorch mark"), open2d: P("stage2d", "the husk: charred, a little shrunken, in its heading, thin smoke dying over 20 s, lamps off, a scorch mark"), audio: W("a silent hulk"), hud: W("a thing in the world") }, { ...SAMPLE_ENTITY, id: 35, kind: "vehicle", ref: "courier_van", hp: 0, maxHp: 40, flags: Flag.Wrecked, anim: "dead" }),
  flag("Wrecking", {
    r2d: REG, r3d: REG,
    open3d: S(WPLAN3, /case "burning":/, "charred body in its heading, large flames, a dark smoke column, a flickering light, the ground darkening"),
    open2d: P("stage2d", "the body charred in place in its heading, large flames, dark smoke, a flickering fire light, lamps off"),
    audio: P("fuseLoop"), hud: W("the sim's telegraph circle shows the blast radius in the world"),
  }, FUSE_CAR),
  flag("Ally", { r2d: REG, r3d: REG, open3d: S(LIFE3, /state\.open\?\.companions/, "a marker over companions"), open2d: P("look2d", "a green ring and chevron"), audio: LOOK, hud: S(LIFEH, /state\.open\?\.companions/, "the companion list") }, { ...SAMPLE_ENTITY, id: 31, kind: "npc", ref: "rook", flags: Flag.Ally }),
  flag("Tame", { r2d: REG, r3d: REG, open3d: S(WILD3, /Flag\.Tame/, "a collar on a tamed animal"), open2d: P("look2d", "a heart overhead and a pink collar ring"), audio: LOOK, hud: NOHUD }, { ...SAMPLE_ENTITY, id: 32, kind: "creature", ref: "fox_pup", flags: Flag.Tame | Flag.Ally }),
  flag("Sneaking", { r2d: REG, r3d: REG, open3d: S(E3, /const sneak = e\.kind === "player" && \(e\.flags & Flag\.Sneaking\)/, "crouched lower and wider, a slower and smaller step bob, dimmed"), open2d: P("look2d", "dimmed and crouched (entities.ts applies topLook)"), audio: W("quiet by nature"), hud: S(STORYH, /sneaking/, "the notice meter says Sneaking") }, { ...SAMPLE_ENTITY, id: 33, kind: "player", ref: "player", flags: Flag.Sneaking }),
  flag("Raised", { r2d: REG, r3d: REG, open3d: S(E3, /Flag\.Raised/, "drawn at roof height"), open2d: P("look2d", "on the flat-painted roof: a small lift, larger, a drop shadow to the south-east, sorted over street props (entities.ts applies topLook)"), audio: LOOK, hud: NOHUD }, { ...SAMPLE_ENTITY, id: 34, kind: "player", ref: "player", z: 5.8, flags: Flag.Raised }),
];

/* --------------------------------------------------------------- anim rows */

const ANIMS = ["idle", "move", "jump", "fall", "dash", "wall", "climb", "attack", "cast", "tell", "hurt", "stun", "dead", "hidden", "open", "closed", "on", "off", "spawn"] as const;
const ANIM_NOTES: Partial<Record<(typeof ANIMS)[number], string>> = {
  tell: "frame plus an accent flash and tint", hurt: "frame plus a hit flash (white, or warm on pale art; partial with an outline on a large body) and a lean", stun: "frame plus a wobble", dead: "frame, then fade",
  hidden: "not drawn", spawn: "pop-in", attack: "frame plus a lunge", move: "frames or a bob",
};
const ANIM_ROWS: Row[] = [
  ...ANIMS.map((a): Row => {
    const re = new RegExp(`\\b${a}: \\[`);
    const note = ANIM_NOTES[a] ?? "its frame, or the idle frame with procedural motion";
    return { id: `anim:${a}`, family: "anim", cells: { ...ENT(re, note), audio: W("sounds come from the events that set the anim"), hud: NOHUD } };
  }),
  {
    id: "anim:dead@vehicle", family: "anim",
    cells: {
      r2d: REG, r3d: REG,
      open3d: S(WPLAN3, /e\.anim === "dead"/, "a dead vehicle draws as the husk, also from saves before Flag.Wrecked"),
      open2d: S("render2d/open/wreck2d.ts", /e\.anim === "dead"|vehicleStage/, "a dead vehicle draws as the husk (wreckPlan.vehicleStage), also from saves before Flag.Wrecked"),
      audio: W("a silent hulk"), hud: NOHUD,
    },
  },
  { id: "anim:dead@enemy", family: "anim", cells: { ...ENT(/e\.anim === "dead"/, "fades out over half a second after the death burst"), audio: W("the death event sounds"), hud: NOHUD } },
  { id: "anim:tell@boss", family: "anim", cells: { ...ENT(/e\.anim === "tell"/, "accent tint and flash on the body; the telegraph shape shows where"), audio: W("the tell event sounds"), hud: NOHUD } },
  { id: "anim:open@object", family: "anim", cells: { ...ENT(/objectStandIn\(objType, e\.anim/, "without an open frame a door is drawn ajar and a chest darkened and lit inside (assets/stateLook.ts)"), audio: W("the object event sounds"), hud: NOHUD } },
  { id: "anim:on@object", family: "anim", cells: { ...ENT(/e\.anim === "on"/, "torches and fires light up"), audio: W("the object event sounds"), hud: NOHUD } },
];

/* ------------------------------------------------------------- visual rows */

/* Cells of the visual states added by the visual plan (P5); classed 2026-12-14 against the code. */
const NOBLOCK = W("blocks exist only in open worlds: a regional game has none to mine");
const BODY = W("a look on the body, drawn in the world");
const TINT = W("a tint needs no sound");
const WIDGETS = "ui/play/Widgets.tsx";
/** First person hides the hero's own body (render3d/entities.ts `self`), so a status look on it shows only in the overhead and chase cameras. */
const FIRST_PERSON_EDGE = (what: string) => S(VM, /statusEdge\(pe\.flags, isStunned\(pe\)/, `${what} on the body in the overhead and chase cameras; in first person, where the body is hidden, a soft tint at the screen edge (viewmodel.ts statusEdge)`);
/** A status look on a body: the same site in both entity layers. */
const STATUS = (flag: "Burning" | "Chilled" | "Poisoned" | "Enraged", note: string) => ENT(new RegExp(`if \\(e\\.flags & Flag\\.${flag}\\) tint = mix\\(`), note);
const HURT_FLASH = ENT(/hitFlash\(\{ share, luma[^)]*flashStep\(g\.memo, e\.hurtT/, "a flash after a hit (assets/hitFlash.ts: full and white on a small body, a brief partial tint and an outline on a large one, warm on pale art, not re-armed to full by rapid hits, at most three rises a second on a body above the small share) and a squash (onHit); sparks come from the hit event");
const TELL_LOOK = ENT(/if \(e\.anim === "tell"\) tint = mix\(/, "the accent tint pulses with a flash and a shiver; the telegraph shape is drawn from e.telegraphs");
const STUN_LOOK = ENT(/const stunned = \w+ && isStunned\(e\)/, "the body wobbles under circling stars (assets/stateLook.ts isStunned)");
const OBJ_STANDIN = (note: string) => ENT(/objectStandIn\(objType, e\.anim/, note);

const STATE_CELLS: Record<string, Cells> = {
  "world.explosion": { ...FX4, audio: A, hud: IN_WORLD },
  "object.broken": { ...FX4, audio: A, hud: IN_WORLD },
  "object.open": { ...OBJ_STANDIN("its open frame when the art has one (the placeholders do); else a chest darkened and lit inside, a door drawn ajar; stars burst on the event"), audio: A, hud: IN_WORLD },
  "object.closed": { ...ENT(/closed: \[\s*"closed"/, "its closed frame, else the base picture, which is the shut look"), audio: A, hud: IN_WORLD },
  "object.on": { ...OBJ_STANDIN("its on frame; without one a switch is lit, a plate pressed, a light glows; torches and fires also flame and light up"), audio: A, hud: IN_WORLD },
  "object.off": { ...OBJ_STANDIN("its off frame; without one a light goes dark, a switch or plate shows its base picture"), audio: A, hud: IN_WORLD },
  "block.cracked": {
    r2d: NOBLOCK, r3d: NOBLOCK,
    open3d: S(OW3, /this\.build\.hit\(ev\.x, ev\.y, ev\.block, ev\.progress\)/, "a crack overlay by progress, a ring that fills toward the break (build.ts), chips"),
    open2d: FL2("chips, a flash and a crack over the tile that deepens with progress"),
    audio: A, hud: IN_WORLD,
  },
  "block.mined": {
    r2d: NOBLOCK, r3d: NOBLOCK,
    open3d: S(OW3, /this\.build\.clearAt\(ev\.x, ev\.y\)/, "the block clears with dust; a felled tree tips over, bursts into dust where it lands and sinks away (feedback.treeFall)"),
    open2d: FL2("debris in the block's colour, dust, a ring and a small shake"),
    audio: A, hud: IN_WORLD,
  },
  "enemy.hurt": { ...HURT_FLASH, audio: A, hud: W("the foe's health bar is drawn in the world") },
  "enemy.tell": { ...TELL_LOOK, audio: A, hud: IN_WORLD },
  "enemy.dead": { ...FX4, audio: A, hud: IN_WORLD },
  "enemy.shocked": { ...STUN_LOOK, audio: W("the electric hit that stuns it sounds"), hud: BODY },
  "enemy.burning": { ...STATUS("Burning", "orange tint; small flames at high quality"), audio: P("fireLoop"), hud: BODY },
  "enemy.chilled": { ...STATUS("Chilled", "pale blue tint"), audio: TINT, hud: BODY },
  "enemy.poisoned": { ...STATUS("Poisoned", "green tint; rising drops at high quality"), audio: TINT, hud: BODY },
  "boss.hurt": { ...HURT_FLASH, audio: A, hud: S(WIDGETS, /b\.hp \/ b\.maxHp/, "the boss bar drops and its trail follows") },
  "boss.tell": { ...TELL_LOOK, audio: A, hud: IN_WORLD },
  "boss.dead": { ...FX4, audio: S("audio/sfx/mapping.ts", /: "boss_defeat"/, "the boss event's defeat sting of the same tick (the death event itself is silent for a boss)"), hud: S(WIDGETS, /const b = state\.boss;\s*if \(!b\) return null/, "the boss bar goes; the boss event's defeated card names the win") },
  "boss.phase": { ...FX4, audio: A, hud: H },
  "boss.enraged": { ...STATUS("Enraged", "a pulsing red tint"), audio: W("the enrage pattern's tell sounds; the tint is a look"), hud: BODY },
  "boss.burning": { ...STATUS("Burning", "orange tint; small flames at high quality"), audio: P("fireLoop"), hud: BODY },
  "boss.chilled": { ...STATUS("Chilled", "pale blue tint"), audio: TINT, hud: BODY },
  "boss.poisoned": { ...STATUS("Poisoned", "green tint; rising drops at high quality"), audio: TINT, hud: BODY },
  "player.hurt": { ...FX4, audio: A, hud: H },
  "player.dead": { ...FX4, audio: A, hud: S("ui/screens/Menus.tsx", /deathScreenText\(/, "the fallen screen with the death line") },
  "player.burning": { ...STATUS("Burning", "orange tint; small flames at high quality"), open3d: FIRST_PERSON_EDGE("the burning tint (an orange flicker at the edge)"), audio: P("fireLoop"), hud: W("the crackle loop and the falling health carry it") },
  "player.chilled": { ...STATUS("Chilled", "pale blue tint"), open3d: FIRST_PERSON_EDGE("the chill tint (a still blue frost at the edge)"), audio: TINT, hud: BODY },
  "player.poisoned": { ...STATUS("Poisoned", "green tint; rising drops at high quality"), open3d: FIRST_PERSON_EDGE("the poison tint (a slow green pulse at the edge)"), audio: TINT, hud: W("a look on the body; the falling health carries the damage") },
  "player.shocked": { ...STUN_LOOK, open3d: FIRST_PERSON_EDGE("the stun wobble and stars (a yellow buzz at the edge)"), audio: W("the electric hit that stuns the hero sounds"), hud: BODY },
};

/** Events that put a body into a visual state, for the event probes of its row. */
const VISUAL_SAMPLES: Record<string, SimEvent> = {
  "world.explosion": SAMPLES.explosion,
  "object.broken": { ...SAMPLES.object, state: "break", type: "breakable" },
  "object.open": SAMPLES.object,
  "object.closed": { ...SAMPLES.object, state: "close" },
  "object.on": { ...SAMPLES.object, state: "on", type: "switch" },
  "object.off": { ...SAMPLES.object, state: "off", type: "switch" },
  "block.cracked": { ...SAMPLES.block, state: "hit", progress: 0.6 },
  "block.mined": SAMPLES.block,
  "enemy.hurt": SAMPLES.hit,
  "enemy.tell": SAMPLES.tell,
  "enemy.dead": SAMPLES.death,
  "boss.hurt": { ...SAMPLES.hit, target: 7 },
  "boss.tell": { ...SAMPLES.tell, id: 7 },
  "boss.dead": { ...SAMPLES.death, id: 7, kind: "boss", ref: "b" },
  "boss.phase": { ...SAMPLES.boss, state: "phase", phase: 1 },
  "player.hurt": SAMPLES.player_hurt,
  "player.dead": { ...SAMPLES.death, id: 1, kind: "player", ref: "player" },
};

/** Cells for a `VISUAL_STATES` row by its id. A row without an entry here is a gap everywhere until one is written. */
const VISUAL_CELLS: Record<string, Cells> = (() => {
  const veh = (o3: string | Cell, o2: string | Cell, audio: Cell): Cells => ({ r2d: REG, r3d: REG, open3d: typeof o3 === "string" ? G(o3) : o3, open2d: typeof o2 === "string" ? G(o2) : o2, audio, hud: S(OHUD, /v\.hp \/ v\.maxHp/, "the vehicle's condition bar (own vehicle only)") });
  const W3 = "render3d/open/wreckPlan.ts";
  const smoke = veh(
    "no smoke from the engine end below half health: add a grey plume that thickens as hp falls (P3)",
    P("stage2d", "light grey smoke from the engine end, darkening as hp falls"),
    W("a look; crashes and hits sound"),
  );
  return {
    "vehicle.damaged": smoke,
    "vehicle.smoking": { ...veh(S(W3, /case "smoking":/, "dark smoke from the engine end, sparks, a small flicker; on time, nearest four vehicles in full"), P("stage2d", "dark smoke from the engine end, sparks, a small flicker; on time, nearest four vehicles in full"), W("a look")), audio: P("sputter", "the driven vehicle's engine misses; other cars are a look") },
    "vehicle.dented": veh(S(W3, /case "dented":/, "light grey smoke wisps from the engine end, thickening and darkening as hp falls"), P("stage2d", "the paint dulls and light grey wisps rise from the engine end"), W("a look; crashes sound")),
    "vehicle.burning": veh(
      S(W3, /case "burning":/, "the body charred in place in its heading, large flames, a dark smoke column, a flickering fire light"),
      P("stage2d", "the body charred in place in its heading, large flames, dark smoke, a flickering light"),
      P("fuseLoop"),
    ),
    "vehicle.explode": {
      ...veh(
        S("render3d/fx.ts", /vehicleBlast\(x: number/, "white flash, fireball (or the fx:explosion flipbook), shock ring, debris with one bounce, smoke column, light, shake by camera, scorch mark"),
        S("render2d/open/vehfx.ts", /export function vehicleBlast\(/, "flash, fireball (or the fx:explosion flipbook), shock ring, sparks, 6 to 10 debris pieces that stop, smoke column, light, shake, scorch mark"),
        P("vehicleBlast"),
      ),
      hud: W("a blast in the world"),
    },
    "vehicle.wreck": {
      ...veh(
        S("render3d/open/vehicles.ts", /crumpleOf\(c\.id\)/, "a burnt-out, crumpled body in its heading (wreck art with five views, else the vehicle's own frames burnt out: windows blown out to holes, tyres gone and the body on its belly, bare metal, rust and ash), a pale rim by night on dark ground, debris on the scorch mark, thin smoke dying over 20 s"),
        S("render2d/open/vehicles.ts", /WRECK_SHRINK/, "the burnt-out, slightly shrunken body in its heading (#wreck or class wreck top frame, else its own top frame burnt out: windows to holes, bare metal, rust and ash), a scorch mark, thin smoke dying over 20 s"),
        W("a silent hulk"),
      ),
      hud: W("a thing in the world"),
    },
    ...STATE_CELLS,
  };
})();

/** Entities for the entity probes of visual rows. */
const VISUAL_ENTITIES: Record<string, EntityView> = {
  "vehicle.smoking": { ...SAMPLE_ENTITY, id: 32, kind: "vehicle", ref: "courier_van", hp: 10, maxHp: 40 },
  "vehicle.burning": FUSE_CAR,
  "vehicle.dented": { ...SAMPLE_ENTITY, id: 36, kind: "vehicle", ref: "courier_van", hp: 20, maxHp: 40 },
  "vehicle.damaged": { ...SAMPLE_ENTITY, id: 36, kind: "vehicle", ref: "courier_van", hp: 20, maxHp: 40 },
  "vehicle.wreck": { ...SAMPLE_ENTITY, id: 37, kind: "vehicle", ref: "courier_van", hp: 0, maxHp: 40, flags: Flag.Wrecked, anim: "dead" },
  "vehicle.explode": { ...SAMPLE_ENTITY, id: 33, kind: "vehicle", ref: "courier_van", hp: 0, maxHp: 40, flags: Flag.Wrecking },
  "enemy.burning": { ...SAMPLE_ENTITY, flags: Flag.Burning | Flag.Hostile },
  "boss.burning": { ...SAMPLE_ENTITY, id: 21, kind: "boss", ref: "b", flags: Flag.Burning | Flag.Hostile },
  "player.burning": { ...SAMPLE_ENTITY, id: 1, kind: "player", ref: "player", flags: Flag.Burning },
};

function visualRows(): Row[] {
  return VISUAL_STATES.map((v): Row => ({
    id: `visual:${v.id}`,
    family: "visual",
    ...(VISUAL_ENTITIES[v.id] ? { entity: VISUAL_ENTITIES[v.id] } : {}),
    ...(VISUAL_SAMPLES[v.id] ? { sample: VISUAL_SAMPLES[v.id] } : {}),
    cells: VISUAL_CELLS[v.id] ?? Object.fromEntries(PRESENTERS.map((p) => [p, G(`new visual state ${v.id}: no presentation decided`)])) as Cells,
  }));
}

/* ------------------------------------------------------------------- table */

export function coverageTable(): Row[] {
  return [...EVENT_ROWS, ...DESTRUCT_ROWS, ...FLAG_ROWS, ...ANIM_ROWS, ...visualRows()];
}

export function isStrict(env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {}): boolean {
  const v = env.PRESENTATION_STRICT;
  if (v === "1" || v === "true") return true;
  if (v === "0" || v === "false") return false;
  return PRESENTATION_STRICT;
}

/** Counts of cells by kind over the rows a contract has (planned rows that have not landed are left out by the caller). */
export function tally(rows: readonly Row[]): Record<Cell["how"], number> & { rows: number } {
  const t = { rows: rows.length, probe: 0, source: 0, waived: 0, gap: 0 };
  for (const r of rows) for (const p of PRESENTERS) t[r.cells[p].how]++;
  return t;
}

/** Markdown table of every row, and a list of the gaps by presenter. */
export function markdownReport(rows: readonly Row[], results?: Map<string, string>): string {
  const cell = (r: Row, p: Presenter): string => {
    const c = r.cells[p];
    const res = results?.get(`${r.id}|${p}`);
    switch (c.how) {
      case "probe": return `probe ${c.probe}${res ? `: ${res}` : ""}`;
      case "source": return `source ${c.file.split("/").pop()}${c.note ? `: ${c.note}` : ""}`;
      case "waived": return `waived: ${c.why}`;
      case "gap": return `**GAP**: ${c.note}`;
    }
  };
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const t = tally(rows);
  const out: string[] = [];
  out.push(`Rows: ${t.rows}. Cells: ${t.probe} probes, ${t.source} source checks, ${t.waived} waivers, ${t.gap} gaps.`, "");
  out.push("## Gaps by presenter", "");
  for (const p of PRESENTERS) {
    const gaps = rows.filter((r) => r.cells[p].how === "gap");
    if (!gaps.length) continue;
    out.push(`### ${p} (${gaps.length})`, "");
    for (const r of gaps) out.push(`- \`${r.id}\`${r.planned ? " (planned)" : ""}: ${esc((r.cells[p] as { note: string }).note)}`);
    out.push("");
  }
  out.push("## Full table", "");
  out.push(`| row | ${PRESENTERS.join(" | ")} |`, `|---|${PRESENTERS.map(() => "---").join("|")}|`);
  for (const r of rows) out.push(`| \`${r.id}\`${r.planned ? " (planned)" : ""} | ${PRESENTERS.map((p) => esc(cell(r, p))).join(" | ")} |`);
  return out.join("\n") + "\n";
}
