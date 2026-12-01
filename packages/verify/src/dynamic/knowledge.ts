/**
 * What a bot may know about a built world before playing it: where things are
 * placed (spawns, anchors, exits) and how areas connect. This is the map a
 * player would learn by exploring; the live state comes from the Sim.
 */
import type { Area, BuiltWorld, Exit, GameSpec, Spawn } from "@gen/spec";

export interface Placement {
  area: string;
  spawn: Spawn;
}

export interface GateRef {
  kind: string;
  ref: string;
  n: number;
}

export class WorldKnowledge {
  readonly byRef = new Map<string, Placement[]>();
  readonly chestsWith = new Map<string, Placement[]>();
  readonly regionArea = new Map<string, string>();

  constructor(readonly spec: GameSpec, readonly world: BuiltWorld) {
    for (const [id, a] of Object.entries(world.areas)) {
      if (!this.regionArea.has(a.regionId)) this.regionArea.set(a.regionId, id);
      for (const s of a.spawns) {
        const p = { area: id, spawn: s };
        push(this.byRef, s.ref, p);
        const item = s.props?.item ?? (s.kind === "object" ? spec.objects.find((o) => o.id === s.ref)?.item : undefined);
        if (item && s.kind === "object") push(this.chestsWith, item, p);
      }
    }
  }

  area(id: string): Area {
    const a = this.world.areas[id];
    if (!a) throw new Error(`bot: unknown area ${id}`);
    return a;
  }

  areaOfRegion(region: string): string | undefined {
    return this.regionArea.get(region) ?? (this.world.areas[region] ? region : undefined);
  }

  regionOf(area: string): string {
    return this.world.areas[area]?.regionId ?? area;
  }

  placements(ref: string, kind?: Spawn["kind"]): Placement[] {
    return (this.byRef.get(ref) ?? []).filter((p) => !kind || p.spawn.kind === kind);
  }

  /** Areas (and positions) where an anchor of this name exists. */
  anchor(name: string): { area: string; x: number; y: number }[] {
    const out: { area: string; x: number; y: number }[] = [];
    for (const [id, a] of Object.entries(this.world.areas)) {
      const p = a.anchors[name];
      if (p) out.push({ area: id, x: p.x, y: p.y });
    }
    return out;
  }

  /** The gate an object spawn carries (its own props, else its spec entry). */
  gateOf(s: Spawn): GateRef | undefined {
    const g = s.props?.gate ?? (s.kind === "object" && !s.objectType ? this.spec.objects.find((o) => o.id === s.ref)?.gate : undefined);
    return g ? { kind: g.kind, ref: g.ref ?? "", n: g.n ?? 1 } : undefined;
  }

  typeOf(s: Spawn): string {
    if (s.kind !== "object") return s.kind;
    return s.objectType ?? this.spec.objects.find((o) => o.id === s.ref)?.type ?? s.ref;
  }

  /**
   * Shortest chain of exits from one area to another (BFS by exit count).
   * `pass` says whether an exit may be used; exits it rejects are skipped.
   */
  route(from: string, to: string, pass: (e: Exit, area: string) => boolean = () => true): Exit[] | null {
    if (from === to) return [];
    const prev = new Map<string, { area: string; exit: Exit }>();
    const queue = [from];
    const seen = new Set([from]);
    while (queue.length) {
      const a = queue.shift()!;
      for (const e of this.world.areas[a]?.exits ?? []) {
        if (seen.has(e.toArea) || !this.world.areas[e.toArea] || !pass(e, a)) continue;
        seen.add(e.toArea);
        prev.set(e.toArea, { area: a, exit: e });
        if (e.toArea === to) {
          const out: Exit[] = [];
          for (let x = to; x !== from; x = prev.get(x)!.area) out.push(prev.get(x)!.exit);
          return out.reverse();
        }
        queue.push(e.toArea);
      }
    }
    return null;
  }
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
}
