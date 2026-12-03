/**
 * Needs (spec.open.needs): hunger and warmth, each 0 (empty) .. 1 (full).
 *
 * Hunger drains from full to empty over NEEDS.hungerSeconds by tier. Warmth drains over
 * NEEDS.warmthSeconds at night and in cold biomes, unless the player is near a light block
 * or a lamp (NEEDS.fireRadius) or indoors, where it comes back at the same rate. At
 * NEEDS.low the game warns once with what to do (the `need` event and a plain line); at
 * empty health drains slowly, NEEDS.starvePct of max per second, but never below
 * NEEDS.floorPct: needs never kill and never make the story unwinnable. While hunger is
 * above NEEDS.fed (and warmth, when on, is not empty) health slowly comes back.
 *
 * Eating (food items: the quick slot, the `eat` command) fills hunger by the item's tier
 * and heals a little. Cooking is an ordinary recipe at a station.
 */
import { NEEDS, districtAt, type Item } from "@gen/spec";
import type { Game } from "../../game";
import { indefinite } from "../../guide/words";
import { refreshQuickItem, takeItem } from "../../logic/items";
import { core, inLight } from "../core";
import { hasSurvival, scache } from "../survival/data";
import { nearCell } from "../survival/layer";
import { say, wd, wildSpec } from "./data";

const t5 = (arr: readonly number[], tier: number) => arr[Math.max(0, Math.min(arr.length - 1, Math.round(tier) - 1))]!;

/** Is the player warm here: indoors, or near a light block or a lamp? */
export function warmHere(g: Game): boolean {
  const a = g.area;
  if (!a.open) return true;
  const p = g.player;
  if (hasSurvival(g) && nearCell(g, scache(g).lights, p.x, p.y, NEEDS.fireRadius)) return true;
  return inLight(g, p.x, p.y);
}

/** Is it cold here now: night, or a cold biome? */
export function coldHere(g: Game): boolean {
  const a = g.area;
  if (!a.open) return false;
  if (core(g).phase === "night") return true;
  const region = g.spec.regions.find((r) => r.id === districtAt(a, g.player.x, g.player.y));
  return !!region && (NEEDS.coldBiomes as readonly string[]).includes(region.biome);
}

/** World hook: drain and refill the needs, warn, starve down to the floor, regain when fed. */
export function tickNeeds(g: Game): void {
  const w = wildSpec(g.spec);
  if (!w.hunger && !w.warmth) return;
  const d = wd(g);
  const p = g.player;
  const dt = g.dt;
  if (dt <= 0 || !p.alive || g.d.state.mode !== "playing") return;
  let empty = false;
  if (w.hunger) {
    d.hunger = Math.max(0, d.hunger - dt / t5(NEEDS.hungerSeconds, w.hunger));
    if (d.hunger <= 0) empty = true;
    announce(g, "hunger", d.hunger);
  }
  if (w.warmth) {
    const rate = dt / t5(NEEDS.warmthSeconds, w.warmth);
    if (coldHere(g) && !warmHere(g)) d.warmth = Math.max(0, d.warmth - rate);
    else d.warmth = Math.min(1, d.warmth + rate * 2);
    if (d.warmth <= 0) empty = true;
    announce(g, "warmth", d.warmth);
  }
  const floor = (p.maxHp * NEEDS.floorPct) / 100;
  if (empty) {
    // Slowly down to the floor, never further: a need can weaken the player, never kill them.
    if (p.hp > floor) p.hp = Math.max(floor, p.hp - (p.maxHp * NEEDS.starvePct * dt) / 100);
  } else if ((!w.hunger || d.hunger > NEEDS.fed) && p.hp < p.maxHp && p.hp > 0) {
    p.hp = Math.min(p.maxHp, p.hp + (p.maxHp * NEEDS.fedRegenPct * dt) / 100);
  }
}

function announce(g: Game, need: "hunger" | "warmth", v: number): void {
  const d = wd(g);
  const state = v <= 0 ? "empty" : v < NEEDS.low ? "low" : "ok";
  const was = d.said[need] ?? "ok";
  if (state === was) return;
  // Back to ok only once clearly above the warning line, so it does not flicker.
  if (state === "ok" && v < NEEDS.low + 0.05) return;
  d.said[need] = state;
  g.emit({ t: "need", need, state });
  if (state === "ok") return;
  g.emit({ t: "hint", about: `need:${need}`, text: needText(g, need, state) });
}

/** What the player reads when a need runs low or out: what it does and what to do. */
export function needText(g: Game, need: "hunger" | "warmth", state: "low" | "empty"): string {
  if (need === "warmth") {
    return state === "empty"
      ? "You are freezing and losing health. Stand by a fire or a torch, or go indoors."
      : "You are getting cold. Stand by a fire or a torch, or go indoors.";
  }
  const held = bestFood(g);
  const what = held ? `Eat your ${held.name} with {item}.` : `${foodHow(g)}, then eat it with {item}.`;
  return state === "empty" ? `You are starving and losing health. ${what}` : `You are hungry. ${what}`;
}

/** "Cook Raw Venison at a Campfire", "Pick Berries", "Find food": the first way to food the spec has. */
function foodHow(g: Game): string {
  const foods = new Set(g.spec.items.filter((i) => i.kind === "food").map((i) => i.id));
  const name = (id: string) => g.spec.items.find((i) => i.id === id)?.name ?? id;
  const r = (g.spec.recipes ?? []).find((x) => foods.has(x.item));
  if (r) {
    const st = r.station ? g.spec.blocks?.find((b) => b.id === r.station)?.name : "";
    return `Make ${name(r.item)}${st ? ` at ${indefinite(st)}` : ""}`;
  }
  const crop = (g.spec.blocks ?? []).find((b) => b.drops.some((x) => foods.has(x.item)));
  if (crop) return crop.kind === "crop" ? `Grow and harvest ${crop.name}` : `Pick food from ${indefinite(crop.name)}`;
  const c = (g.spec.creatures ?? []).find((x) => x.drops.some((dr) => foods.has(dr.item)));
  if (c) return c.kind === "fish" ? `Catch ${indefinite(c.name)} with a rod` : `Hunt ${indefinite(c.name)}`;
  return "Find food";
}

/** The food item held that fills the most, if any. */
export function bestFood(g: Game, want = 1): Item | undefined {
  const inv = g.d.state.player.inventory;
  let best: Item | undefined;
  for (const it of g.spec.items) {
    if (it.kind !== "food" || !(inv[it.id]! > 0)) continue;
    // Prefer the smallest that still fills what is missing; else the biggest.
    if (!best) best = it;
    else {
      const a = t5(NEEDS.food, it.n || 1);
      const b = t5(NEEDS.food, best.n || 1);
      if ((a >= want && (b < want || a < b)) || (b < want && a > b)) best = it;
    }
  }
  return best;
}

export type EatResult = "ate" | "full" | "none" | "not_food";

/**
 * Eat one of a food item ("" = the best food held for what is missing). Fills hunger by the
 * item's tier and heals NEEDS.foodHealPct of max health. Refuses when neither would change.
 */
export function eat(g: Game, id: string, take = true): EatResult {
  const w = wildSpec(g.spec);
  const d = wd(g);
  const p = g.player;
  const item = id ? g.spec.items.find((i) => i.id === id) : bestFood(g, 1 - d.hunger);
  if (!item) return "none";
  if (item.kind !== "food") return "not_food";
  if (!(g.d.state.player.inventory[item.id]! > 0)) return "none";
  const hungry = w.hunger > 0 && d.hunger < 0.98;
  if (!hungry && p.hp >= p.maxHp) {
    say(g, "eat", "You are not hungry.");
    return "full";
  }
  const tier = item.n || 1;
  if (w.hunger) d.hunger = Math.min(1, d.hunger + t5(NEEDS.food, tier));
  p.hp = Math.min(p.maxHp, p.hp + Math.max(1, (p.maxHp * t5(NEEDS.foodHealPct, tier)) / 100));
  g.d.state.player.hp = Math.ceil(p.hp);
  if (take) {
    takeItem(g, item.id, 1);
    refreshFood(g);
  }
  d.eaten[item.id] = (d.eaten[item.id] ?? 0) + 1;
  g.emit({ t: "eat", item: item.id });
  if (w.hunger) announce(g, "hunger", d.hunger);
  return "ate";
}

/** Keep a food in the quick slot while one is held and the slot has nothing else. */
export function refreshFood(g: Game): void {
  const pv = g.d.state.player;
  refreshQuickItem(g);
  if (pv.quickItem) return;
  const f = bestFood(g);
  if (f) pv.quickItem = f.id;
}

/** Injection.needs: set needs by id to 0..1. */
export function injectNeeds(g: Game, needs: Record<string, number>): void {
  const d = wd(g);
  for (const k of Object.keys(needs)) {
    const v = Math.max(0, Math.min(1, needs[k]!));
    if (k === "hunger") d.hunger = v;
    else if (k === "warmth") d.warmth = v;
    d.said[k] = v <= 0 ? "empty" : v < NEEDS.low ? "low" : "ok";
  }
}
