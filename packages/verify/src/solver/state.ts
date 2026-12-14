/**
 * One abstract game state: what the player has reached, holds and has done.
 * Positions inside regions are derived (see positions()), not stored.
 */
export class S {
  regions = new Set<string>();
  items = new Map<string, number>();
  abilities = new Set<string>();
  flags = new Set<string>();
  vars = new Map<string, number>();
  /** Quest id to current stage index; stages.length means done; absent means not started. */
  quests = new Map<string, number>();
  bosses = new Set<string>();
  spawned = new Set<string>();
  opened = new Set<string>();
  /** One-shot sources already taken and one-shot occasions already fired. */
  used = new Set<string>();
  fired = new Set<string>();
  revealed = new Set<string>();
  /* Open world (V1). Always empty in other games. */
  /** Unknown recipes the player has learned (unlock_recipe, blueprints). */
  recipes = new Set<string>();
  /** Vehicles the player owns (start vehicle, give_vehicle); vehicle items held count too. */
  vehicles = new Set<string>();
  /** Vehicles spawned by stage begin actions (steal and chase targets). */
  spawnedVehicles = new Set<string>();
  /** Reputation points per tracked faction (only factions some gate, condition or trigger reads). */
  rep = new Map<string, number>();
  /** Items handed in per deliver stage (`quest#stage`), early ones included, as the sim's `q.got`. */
  got = new Map<string, number>();
  /** 0 playing, 1 won by the win condition, 2 won by a win action before the condition held. */
  won: 0 | 1 | 2 = 0;
  lost = false;

  clone(): S {
    const s = new S();
    s.regions = new Set(this.regions);
    s.items = new Map(this.items);
    s.abilities = new Set(this.abilities);
    s.flags = new Set(this.flags);
    s.vars = new Map(this.vars);
    s.quests = new Map(this.quests);
    s.bosses = new Set(this.bosses);
    s.spawned = new Set(this.spawned);
    s.opened = new Set(this.opened);
    s.used = new Set(this.used);
    s.fired = new Set(this.fired);
    s.revealed = new Set(this.revealed);
    s.recipes = new Set(this.recipes);
    s.vehicles = new Set(this.vehicles);
    s.spawnedVehicles = new Set(this.spawnedVehicles);
    s.rep = new Map(this.rep);
    s.got = new Map(this.got);
    s.won = this.won;
    s.lost = this.lost;
    return s;
  }

  count(item: string): number {
    return this.items.get(item) ?? 0;
  }

  key(): string {
    return [
      setKey(this.regions), mapKey(this.items, false), setKey(this.abilities), setKey(this.flags), mapKey(this.vars, false),
      mapKey(this.quests, true), setKey(this.bosses), setKey(this.spawned), setKey(this.opened), setKey(this.used),
      setKey(this.fired), setKey(this.revealed), this.won, this.lost ? 1 : 0,
      setKey(this.recipes), setKey(this.vehicles), setKey(this.spawnedVehicles), mapKey(this.rep, true), mapKey(this.got, false),
    ].join("|");
  }
}

function setKey(x: Set<string>): string {
  if (x.size === 0) return "";
  if (x.size === 1) return x.values().next().value!;
  return Array.from(x).sort().join(",");
}

function mapKey(x: Map<string, number>, keepZero: boolean): string {
  if (x.size === 0) return "";
  const parts: string[] = [];
  for (const [k, v] of x) if (keepZero || v !== 0) parts.push(`${k}=${v}`);
  return parts.length > 1 ? parts.sort().join(",") : (parts[0] ?? "");
}
