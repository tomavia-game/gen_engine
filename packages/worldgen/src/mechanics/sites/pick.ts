import type { GameSpec, PowerId, SiteRole } from "@gen/spec";
import type { Rng } from "../../rng";
import { Cut, type Kind } from "./cut";
import { siteEnv } from "./env";
import { GRAVITY_KINDS } from "./kinds/gravity";
import { RECALL_KINDS } from "./kinds/recall";
import { SIZE_KINDS } from "./kinds/size";
import { SWAP_KINDS } from "./kinds/swap";
import { TIME_KINDS } from "./kinds/time";

export const KINDS: readonly Kind[] = [...GRAVITY_KINDS, ...TIME_KINDS, ...RECALL_KINDS, ...SWAP_KINDS, ...SIZE_KINDS];

const TRIES = 4;

export interface Asked {
  power: PowerId;
  region: string;
  role: SiteRole;
  rng: Rng;
  turn: number;
  not?: ReadonlySet<string>;
}

export function buildSite(spec: GameSpec, o: Asked): Cut | null {
  const e = siteEnv(spec, o);
  const fit = KINDS.filter((k) => k.power === o.power && k.views.includes(e.view) && k.uses.includes(e.use) && (e.twist !== "reversed" || k.both));
  const calm = o.role === "teach" ? fit.filter((k) => k.calm) : fit;
  const from = calm.length ? calm : fit;
  if (!from.length) return null;
  const turned = from.map((_, i) => from[(i + o.turn) % from.length]!);
  const order = [...turned.filter((k) => !o.not?.has(k.id)), ...turned.filter((k) => o.not?.has(k.id)), ...fit.filter((k) => !from.includes(k))];
  for (const k of order)
    for (let n = 0; n < TRIES; n++) {
      const cut = k.build({ ...e, rng: o.rng.fork(k.id, n) });
      if (cut) return cut;
    }
  return null;
}
