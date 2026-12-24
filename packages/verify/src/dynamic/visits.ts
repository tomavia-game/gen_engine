import { Button, NO_INPUT, type BuiltWorld, type GameSpec, type Injection, type InputFrame, type Sim, type UiCommand } from "@gen/spec";
import { createSim } from "@gen/sim";

export interface Heard { lines: string[]; toasts: string[] }

const ui = (command: UiCommand): InputFrame => ({ ...NO_INPUT, ui: command });
const MOST_LINES = 40;
const SETTLE_TICKS = 40;
const PAUSE_TICKS = 30;

function visit(sim: Sim, npc: string, pick: number): Heard {
  const out: Heard = { lines: [], toasts: [] };
  const note = () => { for (const e of sim.drainEvents()) if (e.t === "toast") out.toasts.push(e.text); };
  for (let i = 0; i < SETTLE_TICKS && sim.state.mode !== "playing"; i++) sim.step(ui({ type: sim.state.mode === "dialogue" ? "dialogue_advance" : "start" }));
  const who = sim.state.entities.find((e) => e.kind === "npc" && e.ref === npc);
  if (!who) return out;
  sim.inject({ pos: { x: who.x, y: who.y } });
  for (let i = 0; i < PAUSE_TICKS; i++) sim.step(NO_INPUT);
  note();
  sim.step({ ...NO_INPUT, buttons: Button.Interact });
  for (let i = 0; i < MOST_LINES && sim.state.dialogue; i++) {
    const d = sim.state.dialogue;
    if (out.lines.at(-1) !== d.text) out.lines.push(d.text);
    sim.step(d.choices.length ? ui({ type: "dialogue_choice", index: pick }) : ui({ type: "dialogue_advance" }));
    sim.step(NO_INPUT);
  }
  note();
  return out;
}

export function visitsTo(spec: GameSpec, world: BuiltWorld, seed: number, npc: string, picks: readonly number[], at: Injection = {}): Heard[] {
  const sim = createSim({ spec, world, seed, autostart: true });
  const area = Object.values(world.areas).find((a) => a.spawns.some((s) => s.ref === npc));
  sim.inject({ godMode: true, ...(area ? { area: area.id } : {}), ...at });
  return picks.map((pick) => visit(sim, npc, pick));
}
