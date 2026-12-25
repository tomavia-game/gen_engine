export class S {
  regions = new Set<string>();
  items = new Map<string, number>();
  abilities = new Set<string>();
  flags = new Set<string>();
  vars = new Map<string, number>();
  quests = new Map<string, number>();
  bosses = new Set<string>();
  spawned = new Set<string>();
  opened = new Set<string>();
  used = new Set<string>();
  fired = new Set<string>();
  revealed = new Set<string>();
  recipes = new Set<string>();
  vehicles = new Set<string>();
  spawnedVehicles = new Set<string>();
  rep = new Map<string, number>();
  got = new Map<string, number>();
  regard = new Map<string, number>();
  scars = new Set<string>();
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
    if (this.regard.size) s.regard = new Map(this.regard);
    if (this.scars.size) s.scars = new Set(this.scars);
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
      mapKey(this.regard, false), setKey(this.scars),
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
