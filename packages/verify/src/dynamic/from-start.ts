import { HUMAN, TICK_HZ, type BuiltWorld, type GameSpec, type Sim, type SimEvent, type SimState } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { Bot } from "./bot";
import { OpenBot } from "./open/bot";
import { missionDirector } from "./open/director";
import { Human } from "./human/human";

export type TickWatcher = (state: SimState, events: SimEvent[]) => void;

function tap(inner: Sim, onTick: TickWatcher): Sim {
  let pending: SimEvent[] = [];
  return new Proxy(inner, {
    get(target, prop, receiver) {
      if (prop === "step") {
        return (input: Parameters<Sim["step"]>[0]) => {
          target.step(input);
          const ev = target.drainEvents();
          pending.push(...ev);
          onTick(target.state, ev);
        };
      }
      if (prop === "drainEvents") {
        return () => {
          const p = pending;
          pending = [];
          return p;
        };
      }
      const v = Reflect.get(target, prop, receiver);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

export interface FromStart {
  spec: GameSpec;
  world: BuiltWorld;
  ticks: number;
}

export function playFromStart(input: GameSpec, o: { seed?: number; seconds: number; human?: boolean }, onTick: TickWatcher): FromStart {
  const seed = o.seed ?? input.meta.seed;
  const st = runStatic(input, {});
  const spec = st.spec;
  const world = buildWorld(spec, seed);
  const cap = o.seconds;
  const watch: TickWatcher = (state, events) => {
    if (state.tick <= cap * TICK_HZ) onTick(state, events);
  };
  const sim = tap(createSim({ spec, world, seed, autostart: true }), watch);
  const human = o.human ? { human: new Human(HUMAN.newcomer, seed) } : {};
  if (spec.open) {
    const bot = new OpenBot(sim, spec, { seed, ...human });
    const story = spec.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale")).map((q) => q.id);
    const next = () => story.find((q) => sim.state.quests.find((x) => x.id === q)?.state !== "done") ?? "";
    const directors = new Map<string, ReturnType<typeof missionDirector>>();
    bot.director = (b) => {
      const q = next();
      if (!q) return { goal: { kind: "stuck", why: "done", note: "every story mission is done" }, label: "done" };
      let md = directors.get(q);
      if (!md) directors.set(q, (md = missionDirector(q)));
      return md(b);
    };
    bot.accept = (q) => q === next();
    bot.run(() => sim.state.tick >= cap * TICK_HZ, cap + 5);
  } else {
    new Bot(sim, spec, { seed, skill: "mid", maxSeconds: cap, hints: planHints({ static: st }), ...human }).run();
  }
  return { spec, world, ticks: sim.state.tick };
}
