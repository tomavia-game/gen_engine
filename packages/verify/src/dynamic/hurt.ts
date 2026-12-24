import { Flag, HAZARD_EASE, HUMAN_PASS, SIM_HAZARD_EASE, Tile, type EntityView, type GameSpec, type Sim, type SimEvent } from "@gen/spec";
import { hurtSource, type HurtSource } from "./human/split";
import type { RegionStats } from "./types";

export type HazardKind = "spikes" | "pits" | "traps";

export interface Fall {
  enemies: number;
  by: Record<string, number>;
  hazard?: HazardKind;
  fight: boolean;
}

export interface RegionHurt {
  enemies: Record<string, number>;
  hazards: Partial<Record<HazardKind, number>>;
  boss: number;
  other: number;
  falls: Fall[];
}

interface Hit {
  dmg: number;
  enemy?: string;
  hazard?: HazardKind;
  boss?: boolean;
}

const newHurt = (): RegionHurt => ({ enemies: {}, hazards: {}, boss: 0, other: 0, falls: [] });
const add = <K extends string>(m: Partial<Record<K, number>>, k: K, n: number) => { m[k] = (m[k] ?? 0) + n; };
const sum = (m: Partial<Record<string, number>>) => Object.values(m).reduce<number>((a, b) => a + (b ?? 0), 0);

export function regionTally(sim: Sim): { take: (ev: readonly SimEvent[]) => void; attach: (regions: Record<string, RegionStats>) => void } {
  const of = hurtSource(sim);
  const regions = new Map<string, RegionHurt>();
  let life: Hit[] = [];
  let lastOwner: HurtSource = { by: "world", ref: "" };

  const ground = (x: number, y: number, me: EntityView | undefined): HazardKind | undefined => {
    const a = sim.world.areas[sim.state.areaId];
    if (!a) return undefined;
    if (a.view === "side" && y > a.h) return "pits";
    const at = (cx: number, cy: number) => (cx < 0 || cy < 0 || cx >= a.w || cy >= a.h ? Tile.Empty : a.tiles[cy * a.w + cx]);
    if (a.view !== "side" && (at(Math.floor(x), Math.floor(y)) === Tile.Pit || at(Math.floor(x), Math.floor(y)) === Tile.Water)) return "pits";
    const w = (me?.w ?? 0.8) / 2;
    const h = (me?.h ?? 0.8) / 2;
    for (let cy = Math.floor(y - h); cy <= Math.floor(y + h); cy++) for (let cx = Math.floor(x - w); cx <= Math.floor(x + w); cx++) if (at(cx, cy) === Tile.Hazard) return "spikes";
    return undefined;
  };

  const hitOf = (e: Extract<SimEvent, { t: "player_hurt" }>): Hit => {
    const me = sim.state.entities.find((x) => x.id === sim.state.player.entity);
    let k: HurtSource = { by: "world", ref: "" };
    if (e.src) k = lastOwner = of(e.src);
    else {
      const g = ground(e.x, e.y, me);
      if (g) return { dmg: e.dmg, hazard: g };
      if (me && (me.flags & (Flag.Burning | Flag.Poisoned))) k = lastOwner;
      else return { dmg: e.dmg };
    }
    if (k.by === "arena") return { dmg: e.dmg, enemy: k.ref };
    if (k.by === "boss" || k.by === "summons") return { dmg: e.dmg, boss: true };
    return k.object ? { dmg: e.dmg, hazard: "traps" } : { dmg: e.dmg };
  };

  const fallOf = (): Fall => {
    let left = Math.max(1, sim.state.player.maxHp);
    const by: Record<string, number> = {};
    const hazards: Partial<Record<HazardKind, number>> = {};
    let total = 0;
    for (let i = life.length - 1; i >= 0 && left > 0; i--) {
      const h = life[i]!;
      const n = Math.min(left, h.dmg);
      left -= n;
      total += n;
      if (h.enemy) add(by, h.enemy, n);
      if (h.hazard) add(hazards, h.hazard, n);
    }
    const foes = sum(by);
    const worst = (Object.entries(hazards) as [HazardKind, number][]).sort((a, b) => b[1] - a[1])[0];
    const share = total ? foes / total : 0;
    return { enemies: share, by, fight: !!sim.state.boss, ...(worst && sum(hazards) > foes && sum(hazards) * 2 >= total ? { hazard: worst[0] } : {}) };
  };

  const take = (ev: readonly SimEvent[]) => {
    for (const e of ev) {
      if (e.t === "spawn") {
        if (e.kind === "enemy") of(e.id, e.ref);
        else if (e.kind === "boss") of(e.id);
        continue;
      }
      const died = e.t === "death" && e.kind === "player";
      if (e.t !== "player_hurt" && !died) continue;
      const id = sim.world.areas[sim.state.areaId]?.regionId ?? sim.state.areaId;
      let r = regions.get(id);
      if (!r) regions.set(id, (r = newHurt()));
      if (e.t === "player_hurt") {
        const h = hitOf(e);
        life.push(h);
        if (h.enemy) add(r.enemies, h.enemy, h.dmg);
        else if (h.hazard) add(r.hazards, h.hazard, h.dmg);
        else if (h.boss) r.boss += h.dmg;
        else r.other += h.dmg;
      } else {
        r.falls.push(fallOf());
        life = [];
      }
    }
  };
  return { take, attach: (stats) => { for (const [id, s] of Object.entries(stats)) s.hurt = regions.get(id) ?? newHurt(); } };
}

export const ENEMY_FALL = 0.5;

export interface EnemyCost {
  falls: number;
  damage: number;
  fell: Set<string>;
  hurt: Set<string>;
}

export function enemyCost(r: RegionStats, mix: readonly string[], opts: { least?: number; rooms?: boolean } = {}): EnemyCost {
  if (!r.hurt) return { falls: r.deaths, damage: r.damage, fell: new Set(mix), hurt: new Set(mix) };
  const least = opts.least ?? ENEMY_FALL;
  const falls = r.hurt.falls.filter((f) => f.enemies > 0 && f.enemies >= least && !(opts.rooms && f.fight));
  return {
    falls: falls.length,
    damage: sum(r.hurt.enemies),
    fell: new Set(falls.flatMap((f) => Object.keys(f.by))),
    hurt: new Set(Object.keys(r.hurt.enemies)),
  };
}

export function hazardFalls(r: RegionStats): Partial<Record<HazardKind, number>> {
  const out: Partial<Record<HazardKind, number>> = {};
  for (const f of r.hurt?.falls ?? []) if (f.hazard && !f.fight) add(out, f.hazard, 1);
  return out;
}

export const fallsAllowed = (spec: GameSpec): number => (spec.lose.death === "permadeath" ? 0 : HUMAN_PASS[spec.meta.difficulty ?? "standard"].regionFalls);

export function easeHazards(spec: GameSpec, falls: number, h: Partial<Record<HazardKind, number>>, was: number): number {
  const over = Math.min(falls - fallsAllowed(spec), sum(h));
  if ((spec.meta.sim ?? 1) < SIM_HAZARD_EASE || over <= 0) return was;
  const next = Math.max(HAZARD_EASE.floor, was * Math.min(HAZARD_EASE.least, 1 / (1 + over)));
  return Math.min(was, Math.round(next * 100) / 100);
}

const PLACE: Record<HazardKind, string> = { spikes: "on spikes", pits: "into pits", traps: "to traps" };

export function hazardWords(h: Partial<Record<HazardKind, number>>): string {
  const xs = (Object.keys(PLACE) as HazardKind[]).filter((k) => h[k]).map((k) => `${h[k]} ${PLACE[k]}`);
  return xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs.join("");
}

export function fellWords(falls: number, h: Partial<Record<HazardKind, number>>): string {
  const times = `${falls} ${falls === 1 ? "time" : "times"}`;
  const kinds = (Object.keys(PLACE) as HazardKind[]).filter((k) => h[k]);
  if (kinds.length === 1 && h[kinds[0]!] === falls) return `${times} ${PLACE[kinds[0]!]} in `;
  return `${times}${kinds.length ? ` (${hazardWords(h)})` : ""} in `;
}
