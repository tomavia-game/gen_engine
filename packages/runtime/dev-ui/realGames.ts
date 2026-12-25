import { NO_INPUT, type BuiltWorld, type GameSpec, type InputFrame, type Sim, type SimEvent, type SimState, type UiCommand } from "@gen/spec";
import { shapeFixtures, type ShapeFixture } from "@gen/spec/fixtures/shapes";
import { designHud } from "@gen/design";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import type { HudStore } from "../src/contracts";
import { HudStoreImpl } from "../src/player/hudStore";

export interface RealGame {
  spec: GameSpec;
  state: SimState;
  events: SimEvent[];
  paused: boolean;
  sim: Sim;
  world: BuiltWorld;
}

interface Stage {
  sim: Sim;
  world: BuiltWorld;
  tell(ui: UiCommand): void;
  wait(seconds: number): void;
  stand(ref: string, dy?: number): void;
  know(...flags: string[]): void;
}

type Moment = (s: Stage) => void;

const SEED = 1;

function placeOf(world: BuiltWorld, ref: string): { area: string; x: number; y: number } {
  for (const [area, a] of Object.entries(world.areas)) {
    const at = a.spawns.find((s) => s.ref === ref) ?? a.anchors[ref] ?? a.pads?.find((p) => p.id === ref);
    if (at) return { area, x: at.x, y: at.y };
  }
  throw new Error(`nothing called ${ref} in the world`);
}

const padsOf = (s: Stage) => Object.values(s.world.areas).flatMap((a) => a.pads ?? []);

const CLUES = ["clean_cut", "card_table", "late_lamps", "stamped_knife", "double_pay"].map((c) => `case_clue_${c}`);

const MOMENTS: Record<string, Record<string, Moment>> = {
  heist: {
    start: () => undefined,
    scouted: (s) => s.know("heist_know_guard_rounds", "heist_know_coal_delivery"),
    ask: (s) => {
      const e = Object.values(s.world.areas).flatMap((a) => a.exits.map((x) => ({ a, x }))).find(({ x }) => x.id === "way_coal_hatch")!;
      const mouth = e.a.anchors["way:coal_hatch"]!;
      const cx = e.x.rect.x + e.x.rect.w / 2, cy = e.x.rect.y + e.x.rect.h / 2;
      s.sim.inject({ area: e.a.id, pos: { x: cx + (mouth.x - cx) * 0.35, y: cy + (mouth.y - cy) * 0.35 } });
    },
    job: (s) => s.tell({ type: "approach", id: "coal_hatch" }),
    out: (s) => {
      s.tell({ type: "approach", id: "coal_hatch" });
      s.stand("strongbox", 1);
      s.sim.inject({ items: { ledger: 1 } });
    },
  },
  clock: {
    start: () => undefined,
    late: (s) => {
      s.know("school_dry");
      s.wait(65);
    },
  },
  case: {
    start: () => undefined,
    some: (s) => s.know(...CLUES.slice(0, 2)),
    ready: (s) => {
      s.know(...CLUES, "case_ready");
      s.stand("brandt", 1);
    },
  },
  hold: {
    start: (s) => s.stand(padsOf(s)[0]!.id),
    built: (s) => {
      s.sim.inject({ items: { plank: 20 } });
      ["palisade", "bolt_thrower", "tar_lamp"].forEach((build, i) => {
        const pad = padsOf(s)[i]!;
        s.stand(pad.id);
        s.tell({ type: "raise", pad: pad.id, build });
      });
    },
    menu: (s) => {
      s.stand(padsOf(s)[0]!.id);
      s.sim.inject({ items: { plank: 4 } });
      s.sim.step({ ...NO_INPUT, buttons: 1 << 5 });
    },
    attack: (s) => {
      s.stand(padsOf(s)[0]!.id);
      s.tell({ type: "begin_round" });
      s.wait(6);
    },
  },
};

function dressed(spec: GameSpec): GameSpec {
  const design = designHud(spec);
  return { ...spec, meta: { ...spec.meta, hud: { kit: "made", accent: design.accent, design } } };
}

export function realGame(name: string | null, moment: string | null): RealGame | null {
  if (!name || !(name in shapeFixtures)) return null;
  const spec = dressed(shapeFixtures[name as ShapeFixture]());
  const world = buildWorld(spec, SEED);
  const sim = createSim({ spec, world, seed: SEED, autostart: true });
  const idle = (frame: InputFrame, n: number) => { for (let i = 0; i < n; i++) sim.step(frame); };
  const stage: Stage = {
    sim, world,
    tell: (ui) => sim.step({ ...NO_INPUT, ui }),
    wait: (seconds) => idle(NO_INPUT, Math.round(seconds * 60)),
    stand: (ref, dy = 0) => {
      const at = placeOf(world, ref);
      sim.inject({ area: at.area, pos: { x: at.x, y: at.y + dy } });
      idle(NO_INPUT, 12);
    },
    know: (...flags) => sim.inject({ flags: Object.fromEntries(flags.map((f) => [f, true])) }),
  };
  stage.wait(0.3);
  MOMENTS[spec.shape!.kind]![moment ?? "start"]!(stage);
  stage.wait(0.3);
  return { spec, sim, world, state: sim.state, events: sim.drainEvents().slice(-6), paused: false };
}

export class RealSim {
  readonly store: HudStore;
  readonly log: unknown[] = [];
  private readonly live: HudStoreImpl;

  constructor(private readonly game: RealGame) {
    this.live = new HudStoreImpl(game.state);
    this.store = this.live;
    this.live.publish(game.state, game.events, true);
  }

  get state(): SimState {
    return this.game.sim.state;
  }

  step(frame: InputFrame): void {
    if (frame.ui) this.log.push(frame.ui);
    this.game.sim.step(frame);
    this.live.publish(this.game.sim.state, this.game.sim.drainEvents(), !!frame.ui);
  }

  patch(patch: Partial<SimState>): void {
    Object.assign(this.game.sim.state, patch);
    this.live.publish(this.game.sim.state, [], true);
  }
}
