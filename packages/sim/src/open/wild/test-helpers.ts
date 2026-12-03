/**
 * Shared helpers for V1's tests (not part of the public API): a copy of the survival
 * fixture with needs, food, crops, animals and fishing set, and an arena game.
 */
import { Block, Creature, Item, Recipe, Tile, Vehicle, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import { Game } from "../../game";
import { run } from "../../testing";
import { place, plain } from "../core/test-helpers";
import { valeSpec, valeWorld } from "../survival/test-helpers";
import { creatureDef } from "./data";
import { makeCreature } from "./creatures";

/** The survival fixture without quests, with every V1 field set (wave 2 adds them to the fixture itself). */
export function wildVale(mut?: (s: GameSpec) => void): GameSpec {
  return valeSpec((s) => {
    addWild(s);
    mut?.(s);
  });
}

/**
 * Add V1's fields to a copy of the survival fixture: hunger and warmth, food, cooking at a
 * campfire, a crop whose seeds tall grass also drops, animals of every kind, a rod and fish.
 */
export function addWild(s: GameSpec): void {
  {
    plain(s);
    s.open!.needs = { hunger: 3, warmth: 2 };
    s.items.push(
      Item.parse({ id: "raw_venison", name: "Raw Venison", kind: "food", look: { tags: "raw red meat" }, n: 1 }),
      Item.parse({ id: "roast_venison", name: "Roast Venison", kind: "food", look: { tags: "roasted meat on the bone" }, n: 3 }),
      Item.parse({ id: "hide", name: "Hide", kind: "material", look: { tags: "deer hide" } }),
      Item.parse({ id: "wheat", name: "Wheat", kind: "food", look: { tags: "bundle of wheat" }, n: 2 }),
      Item.parse({ id: "wheat_seeds", name: "Wheat Seeds", kind: "seed", look: { tags: "small pouch of seeds" }, ref: "wheat_crop" }),
      Item.parse({ id: "milk", name: "Milk", kind: "food", look: { tags: "pail of milk" }, n: 2 }),
      Item.parse({ id: "fishing_rod", name: "Fishing Rod", kind: "tool", look: { tags: "bamboo fishing rod" }, ref: "rod", n: 1 }),
      Item.parse({ id: "raw_trout", name: "Raw Trout", kind: "food", look: { tags: "silver trout" }, n: 1 }),
      Item.parse({ id: "campfire_item", name: "Campfire", kind: "block", look: { tags: "ring of stones with logs" }, ref: "campfire" }),
    );
    s.blocks!.push(
      Block.parse({ id: "wheat_crop", name: "Wheat", kind: "crop", look: { tags: "golden wheat" }, tool: "hand", hardness: 1, solid: false, grow: 1, drops: [{ item: "wheat", n: 2 }, { item: "wheat_seeds", n: 2 }] }),
      Block.parse({ id: "campfire", name: "Campfire", kind: "station", look: { tags: "crackling campfire" }, tool: "hand", hardness: 1, solid: false, light: true, item: "campfire_item", drops: [{ item: "campfire_item", n: 1 }] }),
    );
    s.recipes!.push(
      Recipe.parse({ id: "r_roast", item: "roast_venison", inputs: [{ item: "raw_venison", n: 1 }], station: "campfire" }),
      Recipe.parse({ id: "r_campfire", item: "campfire_item", inputs: [{ item: "oak_log", n: 2 }] }),
    );
    s.vehicles = [Vehicle.parse({ id: "pony", name: "Pony", kind: "mount", look: { tags: "shaggy brown pony" }, speed: 2, seats: 1 })];
    s.creatures = [
      Creature.parse({ id: "red_deer", name: "Red Deer", kind: "prey", look: { tags: "red deer" }, regions: ["greenhollow"], abundance: 3, hp: 1, drops: [{ item: "raw_venison", n: 2 }, { item: "hide", n: 1 }] }),
      Creature.parse({ id: "goat", name: "Ridge Goat", kind: "herd", look: { tags: "white goat" }, regions: ["greenhollow"], abundance: 2, hp: 2, food: "wheat", gives: "milk" }),
      Creature.parse({ id: "fox", name: "Fox Pup", kind: "pet", look: { tags: "orange fox pup" }, regions: ["greenhollow"], abundance: 1, hp: 1, food: "raw_venison", bite: 2 }),
      Creature.parse({ id: "wild_pony", name: "Wild Pony", kind: "steed", look: { tags: "shaggy pony" }, regions: ["greenhollow"], abundance: 1, hp: 1, food: "wheat", vehicle: "pony" }),
      Creature.parse({ id: "trout", name: "Trout", kind: "fish", look: { tags: "trout" }, abundance: 3, drops: [{ item: "raw_trout", n: 1 }] }),
      Creature.parse({ id: "night_owl", name: "Barn Owl", kind: "prey", look: { tags: "owl" }, regions: ["greenhollow"], abundance: 2, night: true, drops: [{ item: "hide", n: 1 }] }),
    ];
    const grass = s.blocks!.find((b) => b.id === "fiber_grass");
    if (grass) grass.drops.push({ item: "wheat_seeds", n: 1 });
  }
}

/**
 * A game whose player stands in the middle of a cleared square of open ground near home
 * (17 x 17 tiles, a pond of water `pond` tiles to the east when asked).
 */
export function wildArena(opts: { spec?: GameSpec; items?: Record<string, number>; pond?: boolean; seed?: number } = {}): { g: Game; cx: number; cy: number } {
  const spec = opts.spec ?? wildVale();
  const seed = opts.seed ?? 1;
  const world = valeWorld(spec, seed);
  const area = world.areas.open!;
  const home = area.anchors[spec.open!.home]!;
  const cx = Math.floor(home.x) + 14;
  const cy = Math.floor(home.y) + 14;
  const W = area.w;
  for (let y = cy - 8; y <= cy + 8; y++)
    for (let x = cx - 8; x <= cx + 8; x++) {
      area.tiles[y * W + x] = Tile.Empty;
      area.open!.block[y * W + x] = 0;
    }
  if (opts.pond) for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx + 3; x <= cx + 6; x++) area.tiles[y * W + x] = Tile.Water;
  const g = new Game({ spec, world, seed, autostart: true });
  place(g, cx + 0.5, cy + 0.5);
  for (const k of Object.keys(opts.items ?? {})) g.state.player.inventory[k] = opts.items![k]!;
  run(g, 2);
  return { g, cx, cy };
}

/** Put a wild animal at a point. */
export function addAnimal(g: Game, id: string, x: number, y: number): Entity {
  const c = creatureDef(g, id);
  if (!c) throw new Error(`no creature ${id}`);
  return makeCreature(g, c, x, y, `test:${id}:${x}:${y}`);
}

export const creatures = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "creature" && !e.gone);

/** Face a point. */
export function face(g: Game, x: number, y: number): void {
  g.player.dir = Math.atan2(y - g.player.y, x - g.player.x);
}

/** Press interact for one tick, then let a few ticks pass. */
export function interact(g: Game, wait = 4) {
  return [...run(g, 1, { buttons: 1 << 5 }), ...run(g, wait)];
}
