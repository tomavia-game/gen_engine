import { GEN_FIGHT_PLACES, type GameSpec, type Region, type Rule } from "@gen/spec";

const FIGHT_LAYOUTS = new Set(["top_arena", "side_arena"]);
const FIGHT_BEATS = new Set(["waves", "boss", "miniboss", "ambush", "combat_room", "gauntlet"]);
const FIGHT_TRIGGERS = new Set<Rule["on"]>(["timer", "at_time", "wave_cleared", "boss_phase", "room_cleared", "enemy_defeated", "player_hp_below", "var_reached"]);

export const hostsFights = (spec: GameSpec): boolean => !spec.open && (spec.meta.gen ?? 1) >= GEN_FIGHT_PLACES;

export interface FightPlace { id: string; sends: boolean }

export const fightBeat = (region: Region): number => region.beats.findIndex((b) => FIGHT_BEATS.has(b.beat));

export function fightPlaces(spec: GameSpec, region: Region): FightPlace[] {
  if (spec.open || !FIGHT_LAYOUTS.has(region.layout) || fightBeat(region) < 0) return [];
  const sent = spec.rules.filter((r) => FIGHT_TRIGGERS.has(r.on)).flatMap((r) => r.do).filter((a) => a.do === "spawn_enemy" || a.do === "spawn_item");
  const awaited = new Set(spec.quests.flatMap((q) => q.stages).flatMap((s) => [s.objective.ref, s.objective.to]));
  const locked = region.beats.some((b) => b.beat === "key_door") || spec.objects.some((o) => o.region === region.id && o.type === "door" && !!o.gate);
  return region.landmarks.flatMap((l) => {
    const here = sent.filter((a) => a.at === l.id);
    if (!here.length || spec.npcs.some((n) => n.at === l.id && awaited.has(n.id))) return [];
    if (locked && spec.objects.some((o) => o.at === l.id && (!!o.item || !!o.flag || o.type === "door"))) return [];
    return [{ id: l.id, sends: here.some((a) => a.do === "spawn_enemy") }];
  });
}
