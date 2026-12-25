import { parseSpec, type GameSpec } from "@gen/spec";
import { sideLowWater } from "./side_low_water";
import { topFireSeason } from "./top_fire_season";

export const POUR_GAMES: Record<string, GameSpec> = {
  side_low_water: parseSpec(sideLowWater),
  top_fire_season: parseSpec(topFireSeason),
};
