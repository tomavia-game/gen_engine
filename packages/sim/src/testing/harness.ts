import { NO_INPUT, type InputFrame, type Sim, type SimEvent } from "@gen/spec";

export function input(o: Partial<InputFrame> = {}): InputFrame {
  return { ...NO_INPUT, ...o };
}

export function run(sim: Sim, n: number, frame: Partial<InputFrame> = {}): SimEvent[] {
  const f = input(frame);
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    sim.step(f);
    for (const e of sim.drainEvents()) out.push(e);
  }
  return out;
}

export function until(sim: Sim, pred: (sim: Sim) => boolean, max: number, frame: Partial<InputFrame> | ((sim: Sim) => Partial<InputFrame>) = {}): number {
  for (let i = 0; i < max; i++) {
    if (pred(sim)) return i;
    sim.step(input(typeof frame === "function" ? frame(sim) : frame));
    sim.drainEvents();
  }
  return pred(sim) ? max : -1;
}

export function tap(sim: Sim, buttons: number, frame: Partial<InputFrame> = {}): SimEvent[] {
  const out = run(sim, 1, { ...frame, buttons });
  return out.concat(run(sim, 1, { ...frame, buttons: 0 }));
}

function fnv(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function stateHash(sim: Sim): number {
  return fnv(JSON.stringify(sim.state));
}

export function playHash(sim: Sim): number {
  return fnv(JSON.stringify(sim.state, (k, v) => (k === "brief" ? undefined : typeof v === "string" && /\s/.test(v) ? "" : v)));
}
