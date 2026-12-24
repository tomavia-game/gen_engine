/**
 * Normalising the flat logic records (actions, conditions, triggers,
 * objectives, gates): each kind knows which table its ref points into, refs
 * are resolved to the nearest valid id, numbers are clamped to sensible
 * ranges, and records whose required reference cannot be resolved are
 * dropped rather than shipped dangling.
 */
import {
  ABILITIES, ACTIONS, CONDITIONS, CRIMES, GATE_KINDS, LIGHTING, MUSIC_MOODS, OBJECTIVES, POI_KINDS, QUEST_STAGES_MAX, TOOL_KINDS, TRIGGERS, VEHICLE_KINDS, WEATHER, WORLD_EVENTS, available,
  ids, type Action, type Cond, type Gate, type Objective, type View,
} from "@gen/spec";
import { abilityFor, isIn } from "./view";
import { IdTable } from "./ids";
import { clamp, clip, num, slug, str } from "../util/text";

export interface Tables {
  region: IdTable;
  landmark: IdTable;
  weapon: IdTable;
  enemy: IdTable;
  boss: IdTable;
  npc: IdTable;
  item: IdTable;
  upgrade: IdTable;
  object: IdTable;
  quest: IdTable;
  dialogue: IdTable;
  behavior: IdTable;
  /** Open-world tables (docs/OPENWORLD.md); empty for every other game. */
  vehicle: IdTable;
  faction: IdTable;
  block: IdTable;
  recipe: IdTable;
  ped: IdTable;
  /** Story endings (spec.open.story.endings), so set_ending can name them. */
  ending: IdTable;
  /** Fleshed-out open worlds (docs/FLESHOUT.md, P2): animals, side jobs and places to buy. */
  creature: IdTable;
  job: IdTable;
  property: IdTable;
}

export interface Ctx {
  view: View;
  t: Tables;
  repairs: string[];
  /** Flags some action, choice or object sets. Used to check that tested flags can become true. */
  flagsSet: Set<string>;
  /** Open worlds: each block's kind, the item it drops and the first region it is in (for objectives naming a block). */
  blocks?: Map<string, { kind: string; drop: string; region: string }>;
  /** Regional games with waves: a survive objective's n is waves to clear, not seconds (compile/waves.ts). */
  waves?: boolean;
  makes?: boolean;
}

export const newTables = (): Tables => ({
  region: new IdTable("region"),
  landmark: new IdTable("landmark"),
  weapon: new IdTable("weapon"),
  enemy: new IdTable("enemy"),
  boss: new IdTable("boss"),
  npc: new IdTable("npc"),
  item: new IdTable("item"),
  upgrade: new IdTable("upgrade"),
  object: new IdTable("object"),
  quest: new IdTable("quest"),
  dialogue: new IdTable("dialogue"),
  behavior: new IdTable("behavior"),
  vehicle: new IdTable("vehicle"),
  faction: new IdTable("faction"),
  block: new IdTable("block"),
  recipe: new IdTable("recipe"),
  ped: new IdTable("ped"),
  ending: new IdTable("ending"),
  creature: new IdTable("creature"),
  job: new IdTable("job"),
  property: new IdTable("property"),
});

type RefKind = keyof Tables | "flag" | "var" | "ability" | "mood" | "weather" | "lighting" | "none" | "any_enemy" | "enemy_or_boss" | "region_or_landmark" | "npc_or_object"
  | "tool_kind" | "vehicle_kind" | "vehicle_or_kind" | "vehicle_or_enemy" | "crime" | "landmark_or_object" | "object_or_vehicle" | "world_event" | "discover" | "landmark_or_discover";

function eitherOf(first: IdTable, second: IdTable, r: string): string {
  return first.exact(r) || second.exact(r) || first.resolve(r, undefined, 0.6) || second.resolve(r) || first.resolve(r);
}

/** Resolve a ref of a given kind; "" when it cannot be resolved. Free names (flags, vars) are slugged. */
export function resolveRef(kind: RefKind, ref: unknown, ctx: Ctx): string {
  const r = str(ref).trim();
  switch (kind) {
    case "none":
      return "";
    case "flag":
    case "var":
      return r ? slug(r) : "";
    case "ability":
      return abilityFor(ctx.view, r) || abilityFor(ctx.view, closestKey(available(ABILITIES, ctx.view), r));
    case "mood":
      return isIn(MUSIC_MOODS, slug(r, "")) ? slug(r) : "";
    case "weather":
      return isIn(WEATHER, slug(r, "")) ? slug(r) : "";
    case "lighting":
      return isIn(LIGHTING, slug(r, "")) ? slug(r) : "";
    case "any_enemy":
      return r ? ctx.t.enemy.resolve(r) : "";
    case "enemy_or_boss":
      return eitherOf(ctx.t.enemy, ctx.t.boss, r);
    case "region_or_landmark":
      return eitherOf(ctx.t.region, ctx.t.landmark, r);
    case "npc_or_object":
      return eitherOf(ctx.t.npc, ctx.t.object, r);
    // Open-world references.
    case "tool_kind":
      return pickKey(ids(TOOL_KINDS), r);
    case "vehicle_kind":
      return pickKey(ids(VEHICLE_KINDS), r);
    case "vehicle_or_kind":
      return ctx.t.vehicle.resolve(r, undefined, 0.6) || pickKey(ids(VEHICLE_KINDS), r) || ctx.t.vehicle.resolve(r);
    case "vehicle_or_enemy":
      return ctx.t.vehicle.exact(r) || ctx.t.enemy.exact(r) || ctx.t.vehicle.resolve(r, undefined, 0.6) || ctx.t.enemy.resolve(r, undefined, 0.6) || ctx.t.vehicle.resolve(r) || ctx.t.enemy.resolve(r);
    case "crime":
      return pickKey([...CRIMES], r);
    case "world_event":
      return pickKey(available(WORLD_EVENTS), r);
    case "discover": {
      // discover: a point-of-interest kind, "secret" for hidden things, or "" for any new place.
      const s = slug(r, "");
      if (!s) return "";
      if (/secret|stash|hidden|collectible|note/.test(s)) return "secret";
      return pickKey(ids(POI_KINDS), s);
    }
    case "landmark_or_discover":
      // The discovered trigger: a landmark by id, else a point-of-interest kind or "secret".
      return ctx.t.landmark.has(r) ? r : resolveRef("discover", r, ctx);
    case "landmark_or_object":
      return eitherOf(ctx.t.landmark, ctx.t.object, r);
    case "object_or_vehicle": {
      // destroy: an object id, a vehicle id, or a prefix shared by several object ids.
      if (!r) return "";
      const s = slug(r, "");
      if (ctx.t.object.has(s) || ctx.t.vehicle.has(s)) return s;
      if (s && ctx.t.object.ids.some((id) => id.startsWith(`${s}_`))) return s;
      // Unknown targets keep their name as a prefix: compile creates the objects (open/missions.ts).
      return ctx.t.object.resolve(r, undefined, 0.6) || ctx.t.vehicle.resolve(r) || s;
    }
    default:
      return ctx.t[kind].resolve(r);
  }
}

/** A vocabulary key named exactly or loosely ("pickaxe" -> pick); "" when none fits. */
function pickKey(keys: string[], r: string): string {
  if (!r.trim()) return "";
  const s = slug(r, "");
  if (keys.includes(s)) return s;
  return keys.find((k) => s.includes(k)) ?? keys.find((k) => k.includes(s)) ?? "";
}

/** Ability named loosely ("double jump boots" -> double_jump). */
function closestKey(keys: string[], r: string): string {
  const s = slug(r, "");
  if (!s) return "";
  return keys.find((k) => s.includes(k) || k.includes(s)) ?? "";
}

/* ----------------------------------------------------------------- actions */

const ACTION_REF: Record<string, RefKind> = {
  set_flag: "flag", clear_flag: "flag", set_var: "var", add_var: "var",
  give_item: "item", take_item: "item", spawn_item: "item", spawn_enemy: "any_enemy",
  open: "object", close: "object", reveal: "object",
  start_quest: "quest", advance_quest: "quest", start_dialogue: "dialogue",
  set_music: "mood", set_weather: "weather", set_lighting: "lighting", teleport: "region",
  grant_ability: "ability", grant_upgrade: "upgrade",
  // Open world.
  add_rep: "faction", give_vehicle: "vehicle", spawn_vehicle: "vehicle", unlock_recipe: "recipe", fail_quest: "quest",
  // Story (M1): a call comes from a named character; set_ending names an ending of the bible. Both compile only once enabled.
  call: "npc", set_ending: "ending",
  // Fleshed-out open worlds (P2): companions, street events and places to buy. Compile settles them against the tables.
  recruit: "npc", world_event: "world_event", give_property: "property",
};
/** Actions whose ref may be empty, and how it resolves when given (dismiss: everyone when empty). */
const ACTION_OPTIONAL_REF: Record<string, RefKind> = { dismiss: "npc" };
const ACTION_NEEDS_TEXT = new Set(["toast", "banner", "hint", "win", "lose", "call"]);
const ACTION_N: Record<string, [number, number, number]> = {
  // [default, min, max]
  give_item: [1, 1, 99], take_item: [1, 1, 99], spawn_enemy: [1, 1, 8], heal: [50, 1, 100], hurt: [20, 1, 100],
  shake: [2, 1, 5], slow_time: [1, 0.2, 5], buff_enemies: [25, 1, 200], add_var: [1, -999, 999], set_var: [0, -9999, 9999],
  // Open world: stars, reputation and reward tiers, vehicles.
  add_wanted: [1, -5, 5], add_rep: [1, -3, 3], give_money: [1, -5, 5], spawn_vehicle: [1, 1, 4],
};
/** Open-world actions whose n is a whole number of stars, tiers, vehicles or an hour. */
const WHOLE_N = new Set(["add_wanted", "add_rep", "give_money", "spawn_vehicle", "set_time"]);

export function normAction(a: unknown, ctx: Ctx, defaults: { winText?: string } = {}): Action | null {
  const x = (a ?? {}) as Record<string, unknown>;
  const kind = slug(x.do, "");
  if (!isIn(ACTIONS, kind)) return null;
  const refKind = ACTION_REF[kind] ?? "none";
  const optional = ACTION_OPTIONAL_REF[kind];
  const ref = optional ? resolveRef(optional, x.ref, ctx) : resolveRef(refKind, x.ref, ctx);
  if (refKind !== "none" && !ref) return null;
  let text = clip(x.text, 240);
  if (ACTION_NEEDS_TEXT.has(kind) && !text) {
    if (kind === "win" && defaults.winText) text = clip(defaults.winText, 240);
    else if (kind !== "win" && kind !== "lose") return null;
  }
  const range = ACTION_N[kind];
  let n = num(x.n, range ? range[0] : 0);
  if (range) n = clamp(n === 0 && range[1] > 0 ? range[0] : n, range[1], range[2]);
  if (kind === "give_item" || kind === "take_item" || kind === "spawn_enemy") n = Math.round(n);
  if (kind === "set_time") n = clamp(n, 0, 23);
  if (WHOLE_N.has(kind)) n = Math.round(n);
  let at = "";
  if (kind === "spawn_enemy" || kind === "spawn_item" || kind === "teleport" || kind === "give_vehicle" || kind === "spawn_vehicle" || kind === "mark" || kind === "unmark") {
    at = ctx.t.landmark.resolve(x.at) || ctx.t.object.resolve(x.at);
  }
  // spawn_vehicle names its driver (an enemy id) in text.
  if (kind === "spawn_vehicle") text = ctx.t.enemy.resolve(x.text);
  if (kind === "set_flag") ctx.flagsSet.add(ref);
  return { do: kind as Action["do"], ref, n, at, text };
}

export function normActions(xs: unknown, ctx: Ctx, max = 8, defaults?: { winText?: string }): Action[] {
  const out: Action[] = [];
  for (const a of Array.isArray(xs) ? xs : []) {
    const n = normAction(a, ctx, defaults);
    if (n) out.push(n);
    if (out.length >= max) break;
  }
  return out;
}

/* -------------------------------------------------------------- conditions */

const COND_REF: Record<string, RefKind> = {
  flag: "flag", var: "var", has_item: "item", quest: "quest", in_region: "region", has_ability: "ability",
  hp_pct: "none", chance: "none",
  // Open world.
  rep: "faction", knows_recipe: "recipe", wanted: "none", hour: "none", night: "none",
  // Fleshed-out open worlds (P2).
  owns: "property", act: "none",
};
/** Conditions whose ref may be empty (has_companion: anyone is following). */
const COND_OPTIONAL_REF: Record<string, RefKind> = { has_companion: "npc" };
const COMPARE_OPS = ["eq", "ne", "lt", "le", "gt", "ge"];

export function normCond(c: unknown, ctx: Ctx): Cond | null {
  const x = (c ?? {}) as Record<string, unknown>;
  const test = slug(x.test, "");
  if (!isIn(CONDITIONS, test)) return null;
  const refKind = COND_REF[test] ?? "none";
  // in_vehicle: any vehicle when empty, else a vehicle id or kind.
  const ref = test === "in_vehicle" ? resolveRef("vehicle_or_kind", x.ref, ctx) : test in COND_OPTIONAL_REF ? resolveRef(COND_OPTIONAL_REF[test]!, x.ref, ctx) : resolveRef(refKind, x.ref, ctx);
  if (refKind !== "none" && !ref) return null;
  let op = slug(x.op, "");
  let n = num(x.n, 0);
  switch (test) {
    case "night":
    case "in_vehicle":
    case "knows_recipe":
    case "has_companion":
    case "owns":
      op = op === "not" || op === "ne" ? "not" : "is";
      n = 0;
      break;
    case "wanted":
    case "hour":
    case "rep":
    case "act":
      if (!COMPARE_OPS.includes(op)) op = "ge";
      n = test === "wanted" ? clamp(Math.round(n), 0, 5) : test === "hour" ? clamp(Math.round(n), 0, 23) : test === "act" ? clamp(Math.round(n), 1, 5) : clamp(Math.round(n), -100, 100);
      break;
    case "flag":
    case "in_region":
    case "has_ability":
      op = op === "not" || op === "ne" ? "not" : "is";
      n = 0;
      break;
    case "quest":
      op = ["inactive", "active", "done"].includes(op) ? op : "done";
      n = 0;
      break;
    case "has_item":
      if (!COMPARE_OPS.includes(op)) op = "ge";
      if (op === "ge" && n < 1) n = 1;
      break;
    case "var":
    case "hp_pct":
      if (!COMPARE_OPS.includes(op)) op = test === "hp_pct" ? "lt" : "ge";
      if (test === "hp_pct") n = clamp(n, 1, 100);
      break;
    case "chance":
      op = "is";
      n = clamp(n <= 1 && n > 0 ? n * 100 : n, 1, 100);
      break;
  }
  return { test: test as Cond["test"], ref, op: op as Cond["op"], n };
}

export function normConds(xs: unknown, ctx: Ctx, max = 4): Cond[] {
  const out: Cond[] = [];
  for (const c of Array.isArray(xs) ? xs : []) {
    const n = normCond(c, ctx);
    if (n) out.push(n);
    if (out.length >= max) break;
  }
  return out;
}

/* ---------------------------------------------------------------- triggers */

const TRIGGER_REF: Record<string, { kind: RefKind; required: boolean }> = {
  enter_region: { kind: "region", required: true },
  enter_landmark: { kind: "landmark", required: true },
  enemy_defeated: { kind: "any_enemy", required: false },
  boss_phase: { kind: "boss", required: true },
  boss_defeated: { kind: "boss", required: true },
  item_collected: { kind: "item", required: true },
  flag_set: { kind: "flag", required: true },
  quest_started: { kind: "quest", required: true },
  quest_stage: { kind: "quest", required: true },
  quest_done: { kind: "quest", required: true },
  interact: { kind: "object", required: true },
  var_reached: { kind: "var", required: true },
  dialogue_ended: { kind: "dialogue", required: true },
  // Open world.
  vehicle_entered: { kind: "vehicle", required: false },
  vehicle_wrecked: { kind: "vehicle", required: false },
  crime: { kind: "crime", required: false },
  crafted: { kind: "item", required: false },
  block_mined: { kind: "block", required: false },
  block_placed: { kind: "block", required: false },
  mission_failed: { kind: "quest", required: false },
  rep_reached: { kind: "faction", required: true },
  // Fleshed-out open worlds (docs/FLESHOUT.md); an empty ref means any.
  tamed: { kind: "creature", required: false },
  job_done: { kind: "job", required: false },
  property_bought: { kind: "property", required: false },
  entered_building: { kind: "landmark", required: false },
  discovered: { kind: "landmark_or_discover", required: false },
};

export function normTrigger(on: unknown, ref: unknown, n: unknown, ctx: Ctx): { on: string; ref: string; n: number } | null {
  const kind = slug(on, "");
  if (!isIn(TRIGGERS, kind)) return null;
  const spec = TRIGGER_REF[kind];
  const r = spec ? resolveRef(spec.kind, ref, ctx) : "";
  if (spec?.required && !r) return null;
  let nn = num(n, 0);
  if (kind === "timer") nn = clamp(nn || 30, 5, 600);
  if (kind === "at_time") nn = clamp(nn || 60, 1, 3600);
  if (kind === "player_hp_below") nn = clamp(nn || 30, 1, 99);
  if (kind === "boss_phase" || kind === "quest_stage") nn = clamp(Math.round(nn) || 1, 1, kind === "quest_stage" && ctx.makes ? QUEST_STAGES_MAX : 8);
  if (kind === "wave_cleared") nn = clamp(Math.round(nn), 0, 30);
  if (kind === "time_of_day") nn = clamp(Math.round(nn), 0, 23);
  if (kind === "wanted_changed") nn = clamp(Math.round(nn), 0, 5);
  if (kind === "night_began" || kind === "day_began") nn = clamp(Math.round(nn), 0, 99);
  if (kind === "rep_reached") nn = clamp(Math.round(nn), -100, 100);
  return { on: kind, ref: r, n: nn };
}

/* -------------------------------------------------------------- objectives */

const OBJ_REF: Record<string, RefKind> = {
  reach: "region_or_landmark", defeat: "enemy_or_boss", collect: "item", talk: "npc", deliver: "item",
  activate: "object", survive: "none", choice: "flag", defend: "object", clear: "region",
  // Open world (docs/OPENWORLD.md, Missions).
  chase: "vehicle_or_enemy", race: "landmark", escort: "npc", steal: "vehicle", destroy: "object_or_vehicle",
  gather: "item", craft: "item",
  // Fleshed-out open worlds (P2): follow someone to a landmark.
  tail: "npc",
};
/**
 * Open-world objectives whose ref may be empty, and how their ref resolves when it is given. The
 * fleshed-out ones (tame, job, buy, discover) are settled against the built tables in
 * compile/open/flesh/settle.ts: an empty or unknown ref is filled there, or the stage is replaced.
 */
const OBJ_OPTIONAL_REF: Record<string, RefKind> = { escape: "faction", build: "block", drive: "vehicle_kind", tame: "creature", job: "job", buy: "property", discover: "discover" };
/** Open-world objectives with a destination landmark in `to` (required for all but chase). */
const OBJ_TO: Record<string, boolean> = { race: true, escort: true, steal: true, drive: true, chase: false, tail: true };

export function normObjective(o: unknown, ctx: Ctx): Objective | null {
  const x = (o ?? {}) as Record<string, unknown>;
  const type = slug(x.type, "");
  if (!isIn(OBJECTIVES, type)) return null;
  const blockObjective = ctx.blocks ? fromBlock(type, x, ctx) : null;
  if (blockObjective) return blockObjective;
  const refKind = OBJ_REF[type] ?? "none";
  const optional = OBJ_OPTIONAL_REF[type];
  const ref = optional ? resolveRef(optional, x.ref, ctx) : resolveRef(refKind, x.ref, ctx);
  if (refKind !== "none" && !ref) return null;
  let to = "";
  if (type === "deliver") {
    to = resolveRef("npc_or_object", x.to, ctx);
    if (!to) return null;
  }
  if (type in OBJ_TO) {
    to = ctx.t.landmark.resolve(x.to);
    if (!to && OBJ_TO[type]) return null;
  }
  if (type === "build") to = ctx.t.landmark.resolve(x.to);
  let n = Math.round(num(x.n, 1));
  if (type === "survive") n = ctx.waves ? clamp(n, 1, 99) : clamp(n > 1 ? n : 60, 5, 3600);
  else if (type === "defend") n = clamp(n > 1 ? n : 30, 5, 600);
  else if (type === "escape") n = clamp(n, 1, 5);
  else if (type === "race") n = clamp(n > 1 ? n : 5, 2, 12);
  else n = clamp(n, 1, 99);
  return { type: type as Objective["type"], ref, to, n };
}

/**
 * Open worlds: objectives that name a block mean what the player does to it.
 * Destroying (chopping, mining) a natural block is gathering what it drops;
 * breaking a seal is entering the district behind it; gathering a block is
 * gathering its drop. Null when the ref is not a block.
 */
function fromBlock(type: string, x: Record<string, unknown>, ctx: Ctx): Objective | null {
  if (type !== "destroy" && type !== "gather") return null;
  const r = str(x.ref).trim();
  if (!r) return null;
  // An exact item wins over a block for gather ("stone" may be both); fuzzy matching must not turn "iron" into the Iron Pick.
  if (type === "gather" && ctx.t.item.resolve(r, undefined, 1.01)) return null;
  const n = clamp(Math.round(num(x.n, 1)) || 1, 1, 99);
  const id = ctx.t.block.resolve(r, undefined, 0.75);
  const b = id ? ctx.blocks!.get(id) : undefined;
  if (!b) {
    // Gathering is of what blocks drop: prefer a drop that matches the name.
    const drops = [...new Set([...ctx.blocks!.values()].map((x) => x.drop).filter(Boolean))];
    const drop = type === "gather" ? ctx.t.item.resolve(r, drops) : "";
    return drop ? { type: "gather", ref: drop, to: "", n } : null;
  }
  if (b.kind === "seal") return b.region ? { type: "reach", ref: b.region, to: "", n: 1 } : null;
  return b.drop ? { type: "gather", ref: b.drop, to: "", n } : null;
}

/* ------------------------------------------------------------------- gates */

export function normGate(g: unknown, ctx: Ctx): Gate | undefined {
  const x = (g ?? {}) as Record<string, unknown>;
  const kind = slug(x.kind, "");
  if (!kind || kind === "none" || !isIn(GATE_KINDS, kind)) return undefined;
  const map: Record<string, RefKind> = {
    key: "item", ability: "ability", flag: "flag", quest: "quest", boss: "boss", items: "item", clear: "none",
    tool: "tool_kind", rep: "faction", vehicle: "vehicle_kind",
  };
  const ref = resolveRef(map[kind] ?? "none", x.ref, ctx);
  if (kind !== "clear" && !ref) return undefined;
  const n =
    kind === "items" ? clamp(Math.round(num(x.n, 1)) || 1, 1, 99)
    : kind === "tool" ? clamp(Math.round(num(x.n, 1)) || 1, 1, 5)
    : kind === "rep" ? clamp(Math.round(num(x.n, 30)), -100, 100)
    : 1;
  return { kind: kind as Gate["kind"], ref, n };
}
