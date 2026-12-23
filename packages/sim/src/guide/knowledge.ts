/**
 * What the guide knows before looking at the live state: where every spawn of
 * the built world is, what each spec entry is called, and every way the spec
 * can hand out an item, an ability or a flag. Built once per Game from
 * (spec, world) and never saved: it is a pure function of both.
 */
import type {
  Action, Area, Boss, BuiltWorld, Dialogue, Enemy, GameSpec, Item, Landmark, Npc, Quest, Region, Spawn, Weapon, WorldObject,
} from "@gen/spec";
import { doorCells } from "./places";

export interface Placement {
  area: string;
  spawn: Spawn;
  /** Object type for object spawns ("chest", "switch"...), else the spawn kind. */
  type: string;
}

/** Where an action list runs. */
export type ActHome =
  | { type: "dialogue"; dialogue: string; node: string; /** -1 for the node's own actions. */ choice: number }
  | { type: "quest"; quest: string; /** -1 for the quest's rewards. */ stage: number }
  | { type: "rule"; rule: number };

export interface Act {
  home: ActHome;
  action: Action;
}

export interface Drop {
  enemy?: string;
  boss?: string;
  chance: number;
}

export class Knowledge {
  readonly npcs = new Map<string, Npc>();
  readonly items = new Map<string, Item>();
  readonly enemies = new Map<string, Enemy>();
  readonly bosses = new Map<string, Boss>();
  readonly objects = new Map<string, WorldObject>();
  readonly regions = new Map<string, Region>();
  readonly landmarks = new Map<string, Landmark & { region: string }>();
  readonly weapons = new Map<string, Weapon>();
  readonly quests = new Map<string, Quest>();
  readonly dialogues = new Map<string, Dialogue>();

  /** Spawns by ref (npc, enemy, boss and item ids, spec object ids, and object types for generated objects). */
  readonly byRef = new Map<string, Placement[]>();
  readonly pushBlocks = new Map<string, Placement[]>();
  /** Spawns that hand out an item: pickups, chests, breakables. */
  readonly itemSpots = new Map<string, Placement[]>();
  /** Objects that set a flag: switches, plates, torches. */
  readonly flagSpots = new Map<string, Placement[]>();
  readonly regionAreas = new Map<string, string[]>();
  /** Landmark anchors in the built world. */
  readonly landmarkAt = new Map<string, { area: string; x: number; y: number }>();

  readonly itemActs = new Map<string, Act[]>();
  readonly abilityActs = new Map<string, Act[]>();
  readonly flagActs = new Map<string, Act[]>();
  readonly questStartActs = new Map<string, Act[]>();
  readonly dialogueOwners = new Map<string, string[]>();
  readonly shops = new Map<string, { npc: string; price: number }[]>();
  readonly drops = new Map<string, Drop[]>();
  readonly abilityItems = new Map<string, string[]>();
  /** Quest id to the quests whose `next` starts it. */
  readonly startedBy = new Map<string, string[]>();
  readonly currency: string;

  constructor(readonly spec: GameSpec, readonly world: BuiltWorld) {
    for (const n of spec.npcs) this.npcs.set(n.id, n);
    for (const i of spec.items) this.items.set(i.id, i);
    for (const e of spec.enemies) this.enemies.set(e.id, e);
    for (const b of spec.bosses) this.bosses.set(b.id, b);
    for (const o of spec.objects) this.objects.set(o.id, o);
    for (const w of spec.weapons) this.weapons.set(w.id, w);
    for (const q of spec.quests) this.quests.set(q.id, q);
    for (const d of spec.dialogues) this.dialogues.set(d.id, d);
    for (const r of spec.regions) {
      this.regions.set(r.id, r);
      for (const l of r.landmarks) if (!this.landmarks.has(l.id)) this.landmarks.set(l.id, { ...l, region: r.id });
    }
    this.currency = spec.progression.currency || spec.items.find((i) => i.kind === "currency")?.id || "";

    for (const id of Object.keys(world.areas).sort()) {
      const a = world.areas[id]!;
      push(this.regionAreas, a.regionId, id);
      for (const name in a.anchors) if (this.landmarks.has(name) && !this.landmarkAt.has(name)) this.landmarkAt.set(name, { area: id, ...a.anchors[name]! });
      for (const s of a.spawns) {
        const type = this.typeOf(s);
        const p: Placement = { area: id, spawn: s, type };
        push(this.byRef, s.ref, p);
        if (type === "push_block") push(this.pushBlocks, id, p);
        if (s.objectType && s.objectType !== s.ref) push(this.byRef, s.objectType, p);
        if (s.kind === "pickup") push(this.itemSpots, s.ref, p);
        else if (s.kind === "object") {
          const def = this.objects.get(s.ref);
          const item = s.props?.item ?? def?.item ?? "";
          if (item && (type === "chest" || type === "pickup" || type === "breakable")) push(this.itemSpots, item, p);
          const flag = s.props?.flag ?? def?.flag ?? "";
          if (flag && (type === "switch" || type === "pressure_plate" || type === "torch")) push(this.flagSpots, flag, p);
        }
      }
    }

    for (const n of spec.npcs) {
      if (n.dialogue) push(this.dialogueOwners, n.dialogue, n.id);
      for (const s of n.shop) push(this.shops, s.item, { npc: n.id, price: s.price });
    }
    for (const e of spec.enemies) for (const d of e.drops) if (d.chance > 0) push(this.drops, d.item, { enemy: e.id, chance: d.chance });
    for (const b of spec.bosses) for (const d of b.drops) if (d.chance > 0) push(this.drops, d.item, { boss: b.id, chance: d.chance });
    for (const i of spec.items) if (i.kind === "ability" && i.ref) push(this.abilityItems, i.ref, i.id);
    for (const q of spec.quests) if (q.next) push(this.startedBy, q.next, q.id);

    const scan = (list: readonly Action[], home: ActHome) => {
      for (const action of list) {
        const act = { home, action };
        if ((action.do === "give_item" || action.do === "spawn_item") && action.ref) push(this.itemActs, action.ref, act);
        else if (action.do === "grant_ability" && action.ref) push(this.abilityActs, action.ref, act);
        else if (action.do === "set_flag" && action.ref) push(this.flagActs, action.ref, act);
        else if (action.do === "start_quest" && action.ref) push(this.questStartActs, action.ref, act);
      }
    };
    for (const q of spec.quests) {
      q.stages.forEach((s, i) => scan(s.then, { type: "quest", quest: q.id, stage: i }));
      scan(q.rewards, { type: "quest", quest: q.id, stage: -1 });
    }
    for (const d of spec.dialogues) {
      for (const n of d.nodes) {
        scan(n.do, { type: "dialogue", dialogue: d.id, node: n.id, choice: -1 });
        n.choices.forEach((c, ci) => scan(c.do, { type: "dialogue", dialogue: d.id, node: n.id, choice: ci }));
      }
    }
    spec.rules.forEach((r, i) => scan(r.do, { type: "rule", rule: i }));
  }

  typeOf(s: Spawn): string {
    if (s.kind !== "object") return s.kind;
    return s.objectType ?? this.objects.get(s.ref)?.type ?? s.ref;
  }

  placements(ref: string, kind?: Spawn["kind"]): Placement[] {
    const all = this.byRef.get(ref) ?? EMPTY;
    return kind ? all.filter((p) => p.spawn.kind === kind) : all;
  }

  area(id: string): Area | undefined {
    return this.world.areas[id];
  }

  regionOf(area: string): string {
    return this.world.areas[area]?.regionId ?? area;
  }

  regionName(region: string): string {
    return this.regions.get(region)?.name || region.replace(/_/g, " ");
  }

  /** Object display name: its spec name, else a readable form of its type. */
  objectName(p: { spawn: Spawn; type: string }): string {
    const def = p.spawn.kind === "object" ? this.objects.get(p.spawn.ref) : undefined;
    return def?.name || TYPE_NAMES[p.type] || p.type.replace(/_/g, " ");
  }

  /** Door spawns of an area and the cells each covers (index + 1, 0 for none). Cached. */
  doorGrid(area: string, side: boolean): { cells: Int32Array; doors: Placement[] } {
    const hit = this.doorGrids.get(area);
    if (hit) return hit;
    const a = this.world.areas[area]!;
    const cells = new Int32Array(a.w * a.h);
    const doors: Placement[] = [];
    for (const s of a.spawns) {
      if (s.kind !== "object" || this.typeOf(s) !== "door") continue;
      doors.push({ area, spawn: s, type: "door" });
      for (const c of doorCells(s, side, a.w, a.h)) cells[c] = doors.length;
    }
    const out = { cells, doors };
    this.doorGrids.set(area, out);
    return out;
  }
  private doorGrids = new Map<string, { cells: Int32Array; doors: Placement[] }>();

  /** The gate an object spawn carries (its own props, else its spec entry). */
  gateOf(s: Spawn): { kind: string; ref: string; n: number } | undefined {
    const g = s.props?.gate ?? (s.kind === "object" ? this.objects.get(s.ref)?.gate : undefined);
    return g ? { kind: g.kind, ref: g.ref ?? "", n: g.n ?? 1 } : undefined;
  }
}

/** Readable names for object types that have no spec name. */
export const TYPE_NAMES: Record<string, string> = {
  chest: "chest", door: "door", switch: "switch", pressure_plate: "pressure plate", push_block: "block", breakable: "cracked block",
  checkpoint: "checkpoint", sign: "sign", portal: "portal", pickup: "item", altar: "altar", torch: "torch", spikes: "spikes",
  saw: "saw", flame_jet: "flame jet", crusher: "crusher", laser_gate: "laser gate", moving_platform: "moving platform",
  falling_platform: "falling platform", bounce_pad: "bounce pad", ladder: "ladder", pylon: "pylon", campfire: "campfire",
};

const EMPTY: Placement[] = [];

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
}
