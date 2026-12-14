/**
 * Hand-built states for the recorder's unit tests: the smallest SimState-shaped objects
 * the recorder reads, and a driver that steps "ticks" and feeds frames. Test-only; not
 * exported from the package.
 */
import { TICK_HZ, type BuiltWorld, type EntityView, type GameSpec, type InputFrame, type QuestView, type SimEvent, type SimState } from "@gen/spec";
import { createRecorder } from "./recorder";
import type { Recorder, SessionHeader } from "./types";

export const HEADER: SessionHeader = { s: "abcdefghijklmnop", g: "game0001", gv: 1, dev: "desktop", inp: "keyboard", kind: "top", diff: "standard", r: "2d" };

export function entity(p: Partial<EntityView> & { id: number }): EntityView {
  return {
    kind: "enemy", ref: "thing", x: 0, y: 0, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0, anim: "idle", animT: 0,
    hp: 1, maxHp: 1, flags: 0, hurtT: 99, scale: 1, telegraphs: [], variant: "", light: 0, ...p,
  };
}

export function quest(p: Partial<QuestView> & { id: string }): QuestView {
  return { title: "A Title With Spaces", state: "active", stage: 0, text: "Do the thing", progress: 0, goal: 1, main: true, instruction: "Go there.", target: null, ...p };
}

export function makeState(p: Partial<SimState> = {}): SimState {
  return {
    tick: 0, mode: "playing", areaId: "field", roomId: "",
    entities: [entity({ id: 1, kind: "player", ref: "player", x: 10, y: 10 })],
    player: {
      entity: 1, hp: 10, maxHp: 10, abilities: [], inventory: {}, weapons: { primary: "", secondary: "", special: "" },
      cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 10, upgrades: {}, quickItem: "",
    },
    quests: [], dialogue: null, draft: [], shop: null, boss: null,
    camera: { x: 0, y: 0, bounds: null }, flags: {}, vars: {}, wave: null, lighting: "", weather: "", music: "", timeScale: 1,
    stats: { ticks: 0, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
    timeLeft: -1, guide: { instruction: "Go to the well.", reason: "", target: { area: "field", x: 80, y: 40, label: "the well" } },
    ...p,
  };
}

/** A spec with just what the recorder reads: quests (with their objective types) and whether it is an open world. */
export function makeSpec(quests: { id: string; types: string[]; main?: boolean }[] = [], open = false): GameSpec {
  return {
    quests: quests.map((q) => ({ id: q.id, main: q.main ?? true, stages: q.types.map((type) => ({ text: "x", objective: { type, ref: "", to: "", n: 1 }, then: [] })) })),
    ...(open ? { open: {} } : {}),
  } as unknown as GameSpec;
}

export function makeWorld(areas: Record<string, { w: number; h: number; view?: "top" | "side"; tiles?: number[] }> = { field: { w: 100, h: 60 } }): BuiltWorld {
  const out: BuiltWorld["areas"] = {};
  for (const [id, a] of Object.entries(areas)) {
    out[id] = { id, regionId: id, view: a.view ?? "top", layout: "x", w: a.w, h: a.h, tiles: a.tiles ?? new Array(a.w * a.h).fill(0), mat: [], materials: [], safe: [] } as unknown as BuiltWorld["areas"][string];
  }
  return { seed: 1, areas: out, startArea: Object.keys(areas)[0]!, startAnchor: "start" };
}

/** Steps a hand-built state tick by tick and feeds the recorder one frame per tick. */
export class Driver {
  readonly rec: Recorder;
  constructor(readonly state: SimState, spec: GameSpec = makeSpec(), world: BuiltWorld = makeWorld()) {
    this.rec = createRecorder({ spec, world, header: HEADER });
  }

  get me(): EntityView {
    return this.state.entities.find((e) => e.id === this.state.player.entity)!;
  }

  /**
   * One tick with these events; when the mode is not "playing" the tick still advances (the sim
   * runs dialogue etc.). With `input`, the step's input is fed first, as a host does.
   */
  tick(events: SimEvent[] = [], input?: InputFrame): void {
    if (input) this.rec.input(input);
    this.state.tick++;
    this.rec.frame(this.state, events, 1000 / TICK_HZ);
  }

  /** `seconds` of ticks; `each` runs before every tick (move the player, ...). */
  run(seconds: number, each?: (tick: number) => void, input?: InputFrame): void {
    const n = Math.round(seconds * TICK_HZ);
    for (let i = 0; i < n; i++) {
      each?.(i);
      this.tick([], input);
    }
  }
}
