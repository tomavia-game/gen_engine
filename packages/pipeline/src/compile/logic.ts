import {
  ABILITIES, ACTIONS, CONDITIONS, CRIMES, GATE_KINDS, LIGHTING, MUSIC_MOODS, OBJECTIVES, POI_KINDS, QUEST_STAGES_MAX, TALLIES, TOOL_KINDS, TRIGGERS, VEHICLE_KINDS, WEATHER, WORLD_EVENTS, available,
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
  vehicle: IdTable;
  faction: IdTable;
  block: IdTable;
  recipe: IdTable;
  ped: IdTable;
  ending: IdTable;
  creature: IdTable;
  job: IdTable;
  property: IdTable;
  scar: IdTable;
}

export interface Ctx {
  view: View;
  t: Tables;
  repairs: string[];
  flagsSet: Set<string>;
  blocks?: Map<string, { kind: string; drop: string; region: string }>;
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
  scar: new IdTable("scar"),
});

type RefKind = keyof Tables | "flag" | "var" | "ability" | "mood" | "weather" | "lighting" | "none" | "any_enemy" | "enemy_or_boss" | "region_or_landmark" | "npc_or_object"
  | "tool_kind" | "vehicle_kind" | "vehicle_or_kind" | "vehicle_or_enemy" | "crime" | "landmark_or_object" | "object_or_vehicle" | "world_event" | "discover" | "landmark_or_discover" | "tally";

function eitherOf(first: IdTable, second: IdTable, r: string): string {
  return first.exact(r) || second.exact(r) || first.resolve(r, undefined, 0.6) || second.resolve(r) || first.resolve(r);
}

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
    case "tally":
      return pickKey(ids(TALLIES), r);
    case "world_event":
      return pickKey(available(WORLD_EVENTS), r);
    case "discover": {
      const s = slug(r, "");
      if (!s) return "";
      if (/secret|stash|hidden|collectible|note/.test(s)) return "secret";
      return pickKey(ids(POI_KINDS), s);
    }
    case "landmark_or_discover":
      return ctx.t.landmark.has(r) ? r : resolveRef("discover", r, ctx);
    case "landmark_or_object":
      return eitherOf(ctx.t.landmark, ctx.t.object, r);
    case "object_or_vehicle": {
      if (!r) return "";
      const s = slug(r, "");
      if (ctx.t.object.has(s) || ctx.t.vehicle.has(s)) return s;
      if (s && ctx.t.object.ids.some((id) => id.startsWith(`${s}_`))) return s;
      return ctx.t.object.resolve(r, undefined, 0.6) || ctx.t.vehicle.resolve(r) || s;
    }
    default:
      return ctx.t[kind].resolve(r);
  }
}

function pickKey(keys: string[], r: string): string {
  if (!r.trim()) return "";
  const s = slug(r, "");
  if (keys.includes(s)) return s;
  return keys.find((k) => s.includes(k)) ?? keys.find((k) => k.includes(s)) ?? "";
}

function closestKey(keys: string[], r: string): string {
  const s = slug(r, "");
  if (!s) return "";
  return keys.find((k) => s.includes(k) || k.includes(s)) ?? "";
}

const ACTION_REF: Record<string, RefKind> = {
  set_flag: "flag", clear_flag: "flag", set_var: "var", add_var: "var",
  give_item: "item", take_item: "item", spawn_item: "item", spawn_enemy: "any_enemy",
  open: "object", close: "object", reveal: "object",
  start_quest: "quest", advance_quest: "quest", start_dialogue: "dialogue",
  set_music: "mood", set_weather: "weather", set_lighting: "lighting", teleport: "region",
  grant_ability: "ability", grant_upgrade: "upgrade",
  add_rep: "faction", give_vehicle: "vehicle", spawn_vehicle: "vehicle", unlock_recipe: "recipe", fail_quest: "quest",
  call: "npc", set_ending: "ending",
  recruit: "npc", world_event: "world_event", give_property: "property",
  scar: "scar", regard: "npc",
};
const ACTION_OPTIONAL_REF: Record<string, RefKind> = { dismiss: "npc" };
const ACTION_NEEDS_TEXT = new Set(["toast", "banner", "hint", "win", "lose", "call"]);
const ACTION_N: Record<string, [number, number, number]> = {
  give_item: [1, 1, 99], take_item: [1, 1, 99], spawn_enemy: [1, 1, 8], heal: [50, 1, 100], hurt: [20, 1, 100],
  shake: [2, 1, 5], slow_time: [1, 0.2, 5], buff_enemies: [25, 1, 200], add_var: [1, -999, 999], set_var: [0, -9999, 9999],
  add_wanted: [1, -5, 5], add_rep: [1, -3, 3], regard: [1, -3, 3], give_money: [1, -5, 5], spawn_vehicle: [1, 1, 4],
};
const WHOLE_N = new Set(["regard", "add_wanted", "add_rep", "give_money", "spawn_vehicle", "set_time"]);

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

const COND_REF: Record<string, RefKind> = {
  flag: "flag", var: "var", has_item: "item", quest: "quest", in_region: "region", has_ability: "ability",
  hp_pct: "none", chance: "none",
  rep: "faction", knows_recipe: "recipe", wanted: "none", hour: "none", night: "none",
  owns: "property", act: "none", regard: "npc", scarred: "scar", tally: "tally",
};
const COND_OPTIONAL_REF: Record<string, RefKind> = { has_companion: "npc" };
const COMPARE_OPS = ["eq", "ne", "lt", "le", "gt", "ge"];

export function normCond(c: unknown, ctx: Ctx): Cond | null {
  const x = (c ?? {}) as Record<string, unknown>;
  const test = slug(x.test, "");
  if (!isIn(CONDITIONS, test)) return null;
  const refKind = COND_REF[test] ?? "none";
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
    case "tally":
    case "regard":
      if (!COMPARE_OPS.includes(op)) op = "ge";
      n = test === "regard" ? clamp(Math.round(n), -3, 3) : clamp(Math.round(n), 0, 9999);
      break;
    case "scarred":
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
  vehicle_entered: { kind: "vehicle", required: false },
  vehicle_wrecked: { kind: "vehicle", required: false },
  crime: { kind: "crime", required: false },
  crafted: { kind: "item", required: false },
  block_mined: { kind: "block", required: false },
  block_placed: { kind: "block", required: false },
  mission_failed: { kind: "quest", required: false },
  rep_reached: { kind: "faction", required: true },
  tamed: { kind: "creature", required: false },
  scarred: { kind: "scar", required: false },
  regard_reached: { kind: "npc", required: true },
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
  if (kind === "regard_reached") nn = clamp(Math.round(nn), -3, 3);
  if (kind === "power_used") nn = clamp(Math.round(nn), 0, 99);
  if (kind === "rep_reached") nn = clamp(Math.round(nn), -100, 100);
  return { on: kind, ref: r, n: nn };
}

const OBJ_REF: Record<string, RefKind> = {
  reach: "region_or_landmark", defeat: "enemy_or_boss", collect: "item", talk: "npc", deliver: "item",
  activate: "object", survive: "none", choice: "flag", defend: "object", clear: "region",
  chase: "vehicle_or_enemy", race: "landmark", escort: "npc", steal: "vehicle", destroy: "object_or_vehicle",
  gather: "item", craft: "item",
  tail: "npc",
};
const OBJ_OPTIONAL_REF: Record<string, RefKind> = { escape: "faction", build: "block", drive: "vehicle_kind", tame: "creature", job: "job", buy: "property", discover: "discover" };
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

function fromBlock(type: string, x: Record<string, unknown>, ctx: Ctx): Objective | null {
  if (type !== "destroy" && type !== "gather") return null;
  const r = str(x.ref).trim();
  if (!r) return null;
  if (type === "gather" && ctx.t.item.resolve(r, undefined, 1.01)) return null;
  const n = clamp(Math.round(num(x.n, 1)) || 1, 1, 99);
  const id = ctx.t.block.resolve(r, undefined, 0.75);
  const b = id ? ctx.blocks!.get(id) : undefined;
  if (!b) {
    const drops = [...new Set([...ctx.blocks!.values()].map((x) => x.drop).filter(Boolean))];
    const drop = type === "gather" ? ctx.t.item.resolve(r, drops) : "";
    return drop ? { type: "gather", ref: drop, to: "", n } : null;
  }
  if (b.kind === "seal") return b.region ? { type: "reach", ref: b.region, to: "", n: 1 } : null;
  return b.drop ? { type: "gather", ref: b.drop, to: "", n } : null;
}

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
