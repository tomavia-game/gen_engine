import { createSim } from "@gen/sim";
import { Button, NO_INPUT, type GameSpec, type InputFrame, type UiCommand } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import type { FinalChoice } from "./choice-ends";

export interface PlayedOption {
  mode: string;
  ending: string;
  reply: string;
}

const LONGEST_TICKS = 1200;
const READ_TICKS = 30;

export function playFinalOption(spec: GameSpec, c: FinalChoice, option: number): PlayedOption {
  const world = buildWorld(spec, spec.meta.seed);
  const host = spec.npcs.find((n) => n.dialogue === c.dialogue)!;
  const area = Object.values(world.areas).find((a) => a.regionId === host.region)!;
  const sim = createSim({ spec, world, seed: spec.meta.seed, autostart: true });
  const frame = (ui?: UiCommand): InputFrame => ({ ...NO_INPUT, ...(ui ? { ui } : {}) });
  sim.inject({ area: area.id, quests: { [c.quest]: c.stageIndex }, clearEnemies: true, godMode: true });
  for (let i = 0; i < 2 * READ_TICKS; i++) sim.step(frame());
  const person = sim.state.entities.find((e) => e.kind === "npc" && e.ref === host.id)!;
  sim.inject({ pos: { x: person.x + 0.9, y: person.y + 0.1 } });
  const out: PlayedOption = { mode: "", ending: "", reply: "" };
  let picked = false;
  for (let i = 0; i < LONGEST_TICKS && sim.state.mode !== "won" && sim.state.mode !== "lost"; i++) {
    const d = sim.state.dialogue;
    const read = i % READ_TICKS === READ_TICKS - 1;
    if (!d) sim.step({ ...frame(), buttons: !picked && i % 8 < 4 ? Button.Interact : 0 });
    else if (d.choices.length) {
      sim.step(frame(read && !picked ? { type: "dialogue_choice", index: option } : undefined));
      picked ||= read;
    } else {
      if (picked) out.reply = d.text;
      sim.step(frame(read ? { type: "dialogue_advance" } : undefined));
    }
    for (const e of sim.drainEvents()) if (e.t === "end") out.ending = e.text;
  }
  out.mode = sim.state.mode;
  return out;
}
