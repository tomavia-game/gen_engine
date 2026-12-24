import { GEN_FIGHT_PLACES, GEN_OPEN_SECRETS, GEN_PAID_MOVES, Tile, type BuiltWorld, type GameSpec, type Issue } from "@gen/spec";
import { copiesOf, everBreaksBlocks, fightPlaces, neededItems, oneCopySince, paymentFaults, progress, puzzlesOf, singleItems, type PlacedCopy } from "@gen/worldgen";
import { issue } from "./dynamic/shared";

export interface DoubledItem { item: string; copies: PlacedCopy[] }
export interface SealedItem { item: string; copy: PlacedCopy }

const applies = (spec: GameSpec) => !spec.open && spec.meta.view === "top";

export function doubledItems(spec: GameSpec, world: BuiltWorld): DoubledItem[] {
  if (spec.open) return [];
  return [...singleItems(spec, world)].map((item) => ({ item, copies: copiesOf(spec, world, item) })).filter((d) => d.copies.length > 1);
}

export function sealedItems(spec: GameSpec, world: BuiltWorld): SealedItem[] {
  if (!applies(spec) || everBreaksBlocks(spec)) return [];
  if (!Object.values(world.areas).some((a) => a.tiles.includes(Tile.Breakable))) return [];
  const open = progress(spec, world).touch;
  const held = progress(spec, world, { blocksHold: true }).touch;
  return [...neededItems(spec)].flatMap((item) => copiesOf(spec, world, item)
    .filter(({ area, spawn: s }) => held.has(area) && !held.get(area)!(s.x, s.y, false) && !!open.get(area)?.(s.x, s.y, false))
    .map((copy) => ({ item, copy })));
}

export interface MissingPuzzles { region: number; area: string; asked: number; built: number }

export function missingPuzzles(spec: GameSpec, world: BuiltWorld): MissingPuzzles[] {
  if (!applies(spec) || !spec.regions.some((r) => r.beats.some((b) => b.beat === "puzzle"))) return [];
  const built = puzzlesOf(spec, world);
  return spec.regions
    .map((r, region) => ({ region, area: r.id, asked: r.beats.filter((b) => b.beat === "puzzle").length, built: built.get(r.id) ?? 0 }))
    .filter((p) => world.areas[p.area] && p.built < p.asked);
}

export interface OutsidePlace { region: number; area: string; landmark: string; sends: boolean }

export function placesOutsideFight(spec: GameSpec, world: BuiltWorld): OutsidePlace[] {
  return spec.regions.flatMap((r, region) => {
    const area = world.areas[r.id];
    const rooms = area?.rooms.filter((x) => x.seal) ?? [];
    if (!area || !rooms.length) return [];
    return fightPlaces(spec, r)
      .filter(({ id }) => {
        const p = area.anchors[id];
        return !!p && !rooms.some(({ rect: q }) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
      })
      .map(({ id, sends }) => ({ region, area: r.id, landmark: id, sends }));
  });
}

const at = (c: PlacedCopy) => `${c.spawn.ref} in ${c.area} at ${c.spawn.x},${c.spawn.y}`;

function pathOf(spec: GameSpec, copy: PlacedCopy): string {
  const object = copy.written ? spec.objects.findIndex((o) => o.id === copy.spawn.ref) : -1;
  if (object >= 0) return `objects[${object}]`;
  const region = spec.regions.findIndex((r) => r.id === copy.area);
  return region >= 0 ? `regions[${region}]` : "";
}

export function placementIssues(spec: GameSpec, world: BuiltWorld, tag = ""): Issue[] {
  const severity = (since: number) => ((spec.meta.gen ?? 1) >= since ? "error" : "warn");
  return [
    ...doubledItems(spec, world).map(({ item, copies }) => issue("world.item_doubled", pathOf(spec, copies.find((c) => c.written) ?? copies[0]!),
      `${tag}The game needs ${item} once, but the built world holds ${copies.length}: ${copies.map(at).join("; ")}.`,
      `Keep one source of ${item}: one object or one treasure beat, in a place the player reaches before the gate it opens.`, severity(oneCopySince(spec)))),
    ...sealedItems(spec, world).map(({ item, copy }) => issue("world.item_sealed", pathOf(spec, copy),
      `${tag}${item} (${at(copy)}) lies behind blocks that only an attack breaks, and the player never has one.`,
      `Give the player a weapon that breaks blocks, or place ${item} where the player can walk.`, severity(GEN_OPEN_SECRETS))),
    ...paymentFaults(spec, world).map(({ payment: p, missing }) => issue("world.payer_behind_payment", `quests[${spec.quests.findIndex((q) => q.id === p.quest)}].stages[${p.stage}]`,
      `${tag}Step ${p.stage + 1} of ${p.quest} pays ${p.ability}, but the player cannot reach ${missing.join(", ")} without ${p.ability}.`,
      `Move ${p.payer} in front of the first place that needs ${p.ability}, or have an earlier step pay it.`, severity(GEN_PAID_MOVES))),
    ...placesOutsideFight(spec, world).map((p) => issue("world.fight_place_outside", `regions[${p.region}].landmarks`,
      `${tag}A rule sends ${p.sends ? "enemies" : "items"} to ${p.landmark} while the fight in ${p.area} runs, but the place lies outside the room that shuts for the fight.`,
      `Have the rule use a place inside the fight, or leave its place empty.`, severity(GEN_FIGHT_PLACES))),
    ...missingPuzzles(spec, world).map((p) => issue("world.puzzle_missing", `regions[${p.region}].beats`,
      `${tag}${p.area} asks for ${p.asked} puzzle${p.asked === 1 ? "" : "s"}, but the built world holds ${p.built} that the player can solve and that open${p.built === 1 ? "s" : ""} something.`,
      `Drop the puzzle beat of ${p.area}, or give the region a larger size or the layout top_dungeon.`, "warn")),
  ];
}
