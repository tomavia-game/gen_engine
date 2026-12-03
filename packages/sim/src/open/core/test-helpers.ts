/** Shared helpers for the open core's tests (not part of the public API). */
import { Quest, Rule, type BuiltWorld, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Game } from "../../game";
import type { Entity } from "../../entity";
import { openTestWorld, type TestWorldOptions } from "./testworld";

export const OPEN_IDS = Object.keys(OPEN_FIXTURES);

/** A copy of an open fixture, optionally without its rules, quests and intro. */
export function openSpec(id: string, bare = false, mut?: (s: GameSpec) => void): GameSpec {
  const s = structuredClone(OPEN_FIXTURES[id]!);
  if (bare) {
    s.rules = [];
    s.quests = [];
    s.text.intro = [];
    s.win = { kind: "flag", ref: "never", n: 0, text: "won" };
  }
  mut?.(s);
  return s;
}

/** Item kinds only the fleshing-out systems use. */
const FLESH_ITEMS = new Set(["armor", "food", "seed", "collectible", "note"]);

/**
 * Take a copy of a reference game back to one made before the fleshing-out systems
 * (docs/FLESHOUT.md): no exploration, life, needs or story blocks, no side jobs, property,
 * armour, animals, crops, fishing rods or campfires (nor the places for jobs, property and
 * fishing), no barks or bystander lines, and no
 * climb, vault or sneak. For tests of the systems that predate them (which arrests, needs
 * or barks would disturb) and for tests that add their own copy of that content.
 */
export function plain(s: GameSpec): void {
  const o = s.open;
  if (o) {
    delete o.explore;
    delete o.life;
    delete o.needs;
    delete o.story;
  }
  s.jobs = [];
  s.properties = [];
  s.creatures = [];
  // Their places: job boards, properties for sale, fishing spots.
  const places = new Set(["job", "property", "fishing"]);
  for (const r of s.regions) r.landmarks = r.landmarks.filter((l) => !places.has(l.poi ?? ""));
  const extra = new Set(s.items.filter((i) => FLESH_ITEMS.has(i.kind) || (i.kind === "tool" && i.ref === "rod")).map((i) => i.id));
  // Crops, and stations that only cook (every recipe made at them is food).
  const food = new Set(s.items.filter((i) => i.kind === "food").map((i) => i.id));
  const cooks = (id: string) => {
    const at = (s.recipes ?? []).filter((r) => r.station === id);
    return at.length > 0 && at.every((r) => food.has(r.item));
  };
  const blocks = new Set((s.blocks ?? []).filter((b) => b.kind === "crop" || (b.kind === "station" && cooks(b.id))).map((b) => b.id));
  for (const i of s.items) if (i.kind === "block" && blocks.has(i.ref)) extra.add(i.id);
  s.items = s.items.filter((i) => !extra.has(i.id));
  if (s.blocks) {
    s.blocks = s.blocks.filter((b) => !blocks.has(b.id));
    for (const b of s.blocks) if (b.drops) b.drops = b.drops.filter((d) => !extra.has(d.item));
  }
  if (s.recipes) s.recipes = s.recipes.filter((r) => !extra.has(r.item) && !r.inputs.some((i) => extra.has(i.item)) && !blocks.has(r.station ?? ""));
  if (s.vehicles) s.vehicles = s.vehicles.filter((v) => v.kind !== "mount");
  for (const n of s.npcs) {
    n.shop = n.shop.filter((x) => !extra.has(x.item));
    delete n.barks;
  }
  for (const p of s.peds ?? []) {
    delete p.lines;
    delete p.nerve;
  }
  s.player.abilities = s.player.abilities.filter((a) => a !== "climb" && a !== "vault" && a !== "sneak");
}

export function openGame(spec: GameSpec, opts: TestWorldOptions = {}, seed = 1, world?: BuiltWorld): Game {
  return new Game({ spec, world: world ?? openTestWorld(spec, seed, opts), seed, autostart: true });
}

/** Deterministic pseudo-random inputs for long runs. */
export function inputs(seed: number): (tick: number) => { moveX: number; moveY: number; buttons: number } {
  let s = seed | 0 || 1;
  let cur = { moveX: 0, moveY: 0, buttons: 0 };
  return (tick) => {
    if (tick % 45 === 0) {
      s = (Math.imul(s, 1103515245) + 12345) | 0;
      const a = ((s >>> 8) & 1023) / 1023;
      s = (Math.imul(s, 1103515245) + 12345) | 0;
      const b = ((s >>> 8) & 1023) / 1023;
      s = (Math.imul(s, 1103515245) + 12345) | 0;
      cur = { moveX: a * 2 - 1, moveY: b * 2 - 1, buttons: (s >>> 20) & 1 ? 2 : 0 };
    }
    return cur;
  };
}

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Move the player to a point directly (as driving would), keeping velocities at zero. */
export function place(g: Game, x: number, y: number): void {
  g.player.x = x;
  g.player.y = y;
  g.player.vx = g.player.vy = 0;
}

export const live = (g: Game) => g.state.entities as Entity[];

/** A rule or quest with every default filled in. */
export const rule = (r: Record<string, unknown>): Rule => Rule.parse(r);
export const quest = (q: Record<string, unknown>): Quest => Quest.parse(q);
