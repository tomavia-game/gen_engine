/**
 * Normalising the flat logic records (actions, conditions, triggers,
 * objectives, gates): each kind knows which table its ref points into, refs
 * are resolved to the nearest valid id, numbers are clamped to sensible
 * ranges, and records whose required reference cannot be resolved are
 * dropped rather than shipped dangling.
 */
import {
  ABILITIES, ACTIONS, CONDITIONS, GATE_KINDS, LIGHTING, MUSIC_MOODS, OBJECTIVES, TRIGGERS, WEATHER, available,
  type Action, type Cond, type Gate, type Objective, type View,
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
}

export interface Ctx {
  view: View;
  t: Tables;
  repairs: string[];
  /** Flags some action, choice or object sets. Used to check that tested flags can become true. */
  flagsSet: Set<string>;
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
});

type RefKind = keyof Tables | "flag" | "var" | "ability" | "mood" | "weather" | "lighting" | "none" | "any_enemy" | "enemy_or_boss" | "region_or_landmark" | "npc_or_object";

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
      return ctx.t.enemy.resolve(r, undefined, 0.6) || ctx.t.boss.resolve(r) || ctx.t.enemy.resolve(r);
    case "region_or_landmark":
      return ctx.t.region.resolve(r, undefined, 0.6) || ctx.t.landmark.resolve(r) || ctx.t.region.resolve(r);
    case "npc_or_object":
      return ctx.t.npc.resolve(r, undefined, 0.6) || ctx.t.object.resolve(r) || ctx.t.npc.resolve(r);
    default:
      return ctx.t[kind].resolve(r);
  }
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
};
const ACTION_NEEDS_TEXT = new Set(["toast", "banner", "hint", "win", "lose"]);
const ACTION_N: Record<string, [number, number, number]> = {
  // [default, min, max]
  give_item: [1, 1, 99], take_item: [1, 1, 99], spawn_enemy: [1, 1, 8], heal: [50, 1, 100], hurt: [20, 1, 100],
  shake: [2, 1, 5], slow_time: [1, 0.2, 5], buff_enemies: [25, 1, 200], add_var: [1, -999, 999], set_var: [0, -9999, 9999],
};

export function normAction(a: unknown, ctx: Ctx, defaults: { winText?: string } = {}): Action | null {
  const x = (a ?? {}) as Record<string, unknown>;
  const kind = slug(x.do, "");
  if (!isIn(ACTIONS, kind)) return null;
  const refKind = ACTION_REF[kind] ?? "none";
  const ref = resolveRef(refKind, x.ref, ctx);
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
  let at = "";
  if (kind === "spawn_enemy" || kind === "spawn_item" || kind === "teleport") {
    at = ctx.t.landmark.resolve(x.at) || ctx.t.object.resolve(x.at);
  }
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
};
const COMPARE_OPS = ["eq", "ne", "lt", "le", "gt", "ge"];

export function normCond(c: unknown, ctx: Ctx): Cond | null {
  const x = (c ?? {}) as Record<string, unknown>;
  const test = slug(x.test, "");
  if (!isIn(CONDITIONS, test)) return null;
  const refKind = COND_REF[test] ?? "none";
  const ref = resolveRef(refKind, x.ref, ctx);
  if (refKind !== "none" && !ref) return null;
  let op = slug(x.op, "");
  let n = num(x.n, 0);
  switch (test) {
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
  if (kind === "boss_phase" || kind === "quest_stage") nn = clamp(Math.round(nn) || 1, 1, 8);
  if (kind === "wave_cleared") nn = clamp(Math.round(nn), 0, 30);
  return { on: kind, ref: r, n: nn };
}

/* -------------------------------------------------------------- objectives */

const OBJ_REF: Record<string, RefKind> = {
  reach: "region_or_landmark", defeat: "enemy_or_boss", collect: "item", talk: "npc", deliver: "item",
  activate: "object", survive: "none", choice: "flag", defend: "object", clear: "region",
};

export function normObjective(o: unknown, ctx: Ctx): Objective | null {
  const x = (o ?? {}) as Record<string, unknown>;
  const type = slug(x.type, "");
  if (!isIn(OBJECTIVES, type)) return null;
  const refKind = OBJ_REF[type] ?? "none";
  const ref = resolveRef(refKind, x.ref, ctx);
  if (refKind !== "none" && !ref) return null;
  let to = "";
  if (type === "deliver") {
    to = resolveRef("npc_or_object", x.to, ctx);
    if (!to) return null;
  }
  let n = Math.round(num(x.n, 1));
  if (type === "survive") n = clamp(n > 1 ? n : 60, 5, 3600);
  else if (type === "defend") n = clamp(n > 1 ? n : 30, 5, 600);
  else n = clamp(n, 1, 99);
  return { type: type as Objective["type"], ref, to, n };
}

/* ------------------------------------------------------------------- gates */

export function normGate(g: unknown, ctx: Ctx): Gate | undefined {
  const x = (g ?? {}) as Record<string, unknown>;
  const kind = slug(x.kind, "");
  if (!kind || kind === "none" || !isIn(GATE_KINDS, kind)) return undefined;
  const map: Record<string, RefKind> = { key: "item", ability: "ability", flag: "flag", quest: "quest", boss: "boss", items: "item", clear: "none" };
  const ref = resolveRef(map[kind] ?? "none", x.ref, ctx);
  if (kind !== "clear" && !ref) return undefined;
  const n = kind === "items" ? clamp(Math.round(num(x.n, 1)) || 1, 1, 99) : 1;
  return { kind: kind as Gate["kind"], ref, n };
}
