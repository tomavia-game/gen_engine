/** Boss patterns beyond the two kernel references, keyed by BOSS_PATTERNS id. */
import type { BossPatternModule } from "../registry";
import { slam } from "./slam";
import { ring } from "./ring";
import { spiral } from "./spiral";
import { aimed_burst } from "./aimed_burst";
import { rain } from "./rain";
import { summon } from "./summon";
import { laser_sweep } from "./laser_sweep";
import { leap } from "./leap";
import { teleport_strike } from "./teleport_strike";
import { wall } from "./wall";
import { spikes } from "./spikes";
import { shield_phase } from "./shield_phase";
import { bomb_lob } from "./bomb_lob";
import { sweep_melee } from "./sweep_melee";
import { dash_combo } from "./dash_combo";
import { enrage } from "./enrage";

export const MORE_PATTERNS: Record<string, BossPatternModule> = {
  slam, ring, spiral, aimed_burst, rain, summon, laser_sweep, leap, teleport_strike, wall, spikes,
  shield_phase, bomb_lob, sweep_melee, dash_combo, enrage,
};
