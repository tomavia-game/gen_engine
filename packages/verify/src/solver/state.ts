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
    s.won = this.won;
    s.lost = this.lost;
    return s;
  }

  count(item: string): number {
    return this.items.get(item) ?? 0;
  }

  key(): string {
    const set = (x: Set<string>) => [...x].sort().join(",");
    const map = (x: Map<string, number>, keepZero = false) => [...x].filter(([, v]) => keepZero || v !== 0).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join(",");
    return [
      set(this.regions), map(this.items), set(this.abilities), set(this.flags), map(this.vars), map(this.quests, true),
      set(this.bosses), set(this.spawned), set(this.opened), set(this.used), set(this.fired), set(this.revealed),
      this.won, this.lost ? 1 : 0,
    ].join("|");
  }
}
