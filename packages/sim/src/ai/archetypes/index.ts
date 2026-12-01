/** The archetypes beyond the three kernel references, keyed by ENEMY_ARCHETYPES id. */
import type { Archetype } from "../registry";
import { charger } from "./charger";
import { hopper } from "./hopper";
import { flyer } from "./flyer";
import { turret } from "./turret";
import { lobber } from "./lobber";
import { exploder } from "./exploder";
import { shielded } from "./shielded";
import { ambusher } from "./ambusher";
import { spawner } from "./spawner";
import { splitter } from "./splitter";
import { brute } from "./brute";
import { sniper } from "./sniper";
import { teleporter } from "./teleporter";
import { swarm } from "./swarm";
import { healer } from "./healer";
import { orbiter } from "./orbiter";
import { guard } from "./guard";

export const MORE_ARCHETYPES: Record<string, Archetype> = {
  charger, hopper, flyer, turret, lobber, exploder, shielded, ambusher, spawner,
  splitter, brute, sniper, teleporter, swarm, healer, orbiter, guard,
};
