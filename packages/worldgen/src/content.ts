import type { BeatRef, Enemy, GameSpec, Item, Npc, Region, WorldObject } from "@gen/spec";
import type { Rng } from "./rng";

export const SIZE_MUL = { S: 0.8, M: 1, L: 1.25 } as const;

export class Content {
  readonly enemies: Enemy[];
  readonly flyers: Enemy[];
  readonly grounded: Enemy[];
  constructor(readonly spec: GameSpec, readonly region: Region, private rng: Rng) {
    const byId = new Map(spec.enemies.map((e) => [e.id, e]));
    this.enemies = region.enemies.map((m) => byId.get(m.enemy)).filter((e): e is Enemy => !!e);
    this.flyers = this.enemies.filter(isFlying);
    this.grounded = this.enemies.filter((e) => !isFlying(e));
  }

  get difficulty(): number {
    return this.region.difficulty;
  }

  pickEnemy(filter?: (e: Enemy) => boolean): Enemy | undefined {
    const pool = this.region.enemies
      .map((m) => ({ m, e: this.spec.enemies.find((x) => x.id === m.enemy) }))
      .filter((p): p is { m: (typeof p)["m"]; e: Enemy } => !!p.e && (!filter || filter(p.e)));
    if (!pool.length) return undefined;
    const d = this.difficulty;
    return this.rng.weighted(pool, (p) => {
      const tough = (p.e.toughness + p.e.power) / 2;
      const shift = 1 + ((tough - 2.5) * (d - 5)) / 14;
      return p.m.weight * Math.max(0.15, shift);
    }).e;
  }

  toughest(): Enemy | undefined {
    return [...this.enemies].sort((a, b) => b.toughness + b.power - (a.toughness + a.power))[0];
  }

  count(base: number): number {
    if (!this.enemies.length || base <= 0) return 0;
    const d = this.difficulty;
    const f = (0.45 + d * 0.11) * SIZE_MUL[this.region.size];
    const v = base * f;
    const n = Math.floor(v) + (this.rng.chance(v - Math.floor(v)) ? 1 : 0);
    return Math.max(0, Math.min(10, n));
  }

  item(id: string): Item | undefined {
    return this.spec.items.find((i) => i.id === id);
  }

  treasureItem(beat: BeatRef): string | undefined {
    if (beat.ref && this.item(beat.ref)) return beat.ref;
    const prefs: Item["kind"][] = ["upgrade", "heal", "consumable", "collectible", "currency"];
    for (const k of prefs) {
      const c = this.spec.items.filter((i) => i.kind === k);
      if (c.length) return this.rng.pick(c).id;
    }
    return undefined;
  }

  secretItem(): string | undefined {
    for (const k of ["collectible", "currency", "heal", "upgrade", "consumable"] as Item["kind"][]) {
      const c = this.spec.items.filter((i) => i.kind === k);
      if (c.length) return this.rng.pick(c).id;
    }
    return undefined;
  }

  npcsHere(): Npc[] {
    return this.spec.npcs.filter((n) => n.region === this.region.id);
  }

  objectsHere(): WorldObject[] {
    return this.spec.objects.filter((o) => o.region === this.region.id);
  }

  npc(id: string): Npc | undefined {
    return this.spec.npcs.find((n) => n.id === id);
  }

  npcForBeat(beat: BeatRef, used: Set<string>): Npc | undefined {
    const ref = beat.ref ? this.npc(beat.ref) : undefined;
    if (ref) return ref;
    const free = this.npcsHere().filter((n) => !used.has(n.id) && !this.region.beats.some((b) => b.ref === n.id));
    if (beat.beat === "shop") return free.find((n) => n.shop.length) ?? free[0];
    return free.find((n) => !n.shop.length) ?? free[0];
  }

  hint(about: string): string | undefined {
    return this.spec.text.hints.find((h) => h.about === about)?.text;
  }

  keyFor(beatIndex: number, used: Set<string>): { item: string; placedEarlier: boolean } | undefined {
    const beats = this.region.beats;
    for (let i = beatIndex - 1; i >= 0; i--) {
      const b = beats[i]!;
      if (b.beat === "treasure" && b.ref && this.item(b.ref)?.kind === "key" && !used.has(b.ref)) return { item: b.ref, placedEarlier: true };
    }
    const keys = this.spec.items.filter((i) => i.kind === "key" && !used.has(i.id) && !isKeyUsedElsewhere(this.spec, i.id));
    if (keys.length) return { item: keys[0]!.id, placedEarlier: false };
    return undefined;
  }
}

export function isFlying(e: Enemy): boolean {
  return e.flying || e.archetype === "flyer" || e.archetype === "swarm" || e.archetype === "orbiter";
}

function isKeyUsedElsewhere(spec: GameSpec, id: string): boolean {
  for (const r of spec.regions) {
    if (r.beats.some((b) => b.ref === id)) return true;
    if (r.connections.some((c) => c.gate?.ref === id)) return true;
  }
  return spec.objects.some((o) => o.gate?.ref === id || o.item === id);
}

export const INDOOR = new Set([
  "cave", "crystal_cave", "dungeon", "crypt", "castle", "temple", "sewer", "factory", "lab", "space_station", "library",
]);

export const ORGANIC = new Set([
  "forest", "meadow", "autumn_woods", "jungle", "swamp", "beach", "farm", "alien", "candyland", "haunted", "underwater", "sky_islands", "village",
]);

export const isDark = (lighting: string) => lighting === "dark" || lighting === "night" || lighting === "eerie";
