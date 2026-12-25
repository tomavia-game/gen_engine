import { Phase, Tile, type Area, type GameSpec } from "@gen/spec";
import { registerWorldMechanic } from "./systems";
import { powerOf } from "./sites";

const TURNS = [Phase.First, Phase.Second, Phase.Both] as const;

function hunted(spec: GameSpec): Set<string> {
  const told = JSON.stringify([spec.quests, spec.rules, spec.dialogues, spec.win]);
  const named = (id: string): boolean => told.includes(`"${id}"`);
  const any = spec.rules.some((r) => r.on === "enemy_defeated" && !r.ref);
  return new Set(spec.enemies.filter((e) => any || named(e.id) || e.drops.some((d) => named(d.item))).map((e) => e.id));
}

export function splitEnemies(area: Area, spec: GameSpec, first: number): Area {
  const wanted = hunted(spec);
  const shut = area.rooms.filter((r) => r.lock || r.seal).map((r) => r.rect);
  const phase = area.phase ?? new Array<number>(area.w * area.h).fill(Phase.Both);
  let n = first;
  for (const s of area.spawns) {
    if (s.kind !== "enemy" || wanted.has(s.ref) || shut.some((r) => s.x >= r.x && s.x < r.x + r.w && s.y >= r.y && s.y <= r.y + r.h)) continue;
    const i = Math.floor(area.view === "side" ? s.y - 0.5 : s.y) * area.w + Math.floor(s.x);
    if (area.tiles[i] !== Tile.Empty) continue;
    phase[i] = TURNS[n++ % TURNS.length]!;
  }
  if (n > first) area.phase = phase;
  return area;
}

registerWorldMechanic({
  id: "versions",
  order: 25,
  on: (spec) => !!spec.signature && !spec.open && [spec.signature.power, spec.signature.second?.power].includes("world_swap"),
  area: (area, { spec, plan, rng }) => (powerOf(spec, plan.region.id) === "world_swap" ? splitEnemies(area, spec, rng.int(0, 2)) : area),
});
