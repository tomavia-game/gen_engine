import { parseSpec, type GameSpec } from "@gen/spec";
import { sideTwoCourts } from "./side_two_courts";
import { sideUndercroft } from "./side_undercroft";
import { topQuietWard } from "./top_quiet_ward";

export const POWER_GAMES: Record<string, GameSpec> = {
  side_undercroft: parseSpec(sideUndercroft),
  side_two_courts: parseSpec(sideTwoCourts),
  top_quiet_ward: parseSpec(topQuietWard),
};
