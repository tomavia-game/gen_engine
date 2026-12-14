/**
 * Final-choice probe (issue #36): play every option of a `choice` stage of the winning
 * quest in the simulation and record what each leads to.
 *
 * From a situation where the quest stands at the choice stage, the conversation is
 * opened at the choice's node (a copy of the dialogue whose only start is that node,
 * opened by a game_start rule in a private copy of the spec), the option is picked and
 * the game runs on for a few seconds. A choice whose options were meant to matter (they
 * set different outcome flags) must give at least two distinct outcomes; when every
 * option ends the same way the choice decides nothing.
 *
 * Not yet called from the playtest stage (stream G owns dynamic/playtest.ts): see the
 * README's "Choices" note for the one call it needs.
 */
import type { BuiltWorld, GameSpec, InputFrame, Injection, Issue, SimMode, UiCommand } from "@gen/spec";
import { createSim } from "@gen/sim";
import { stageChoices, type StageChoice } from "../choices";
import { issue } from "./shared";

export interface ChoiceOutcome {
  option: number;
  text: string;
  /** "won", "lost", or "playing" (the game went on). */
  mode: SimMode;
  /** The quest's stage index after the pick (-1 done). */
  stage: number;
}

const idle = (ui?: UiCommand): InputFrame => ({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...(ui ? { ui } : {}) });
const PROBE_DIALOGUE = "__choice_probe";
const TICKS_AFTER = 180;

/** Play each option of one stage choice; `at` places the player (the bot's own snapshot when there is one). */
export function probeChoice(spec: GameSpec, world: BuiltWorld, seed: number, c: StageChoice, at: Injection = {}): ChoiceOutcome[] {
  const src = spec.dialogues[c.dialogueIndex]!;
  const probe: GameSpec = structuredClone(spec);
  probe.dialogues.push({ id: PROBE_DIALOGUE, starts: [{ node: c.node, if: [] }], nodes: structuredClone(src.nodes) });
  probe.rules.push({ id: "__choice_probe_open", on: "game_start", ref: "", n: 0, if: [], do: [{ do: "start_dialogue", ref: PROBE_DIALOGUE, n: 0, at: "", text: "" }], once: true });
  return c.options.map((o) => {
    const sim = createSim({ spec: probe, world, seed, autostart: true });
    sim.inject({ godMode: true, ...at, quests: { ...(at.quests ?? {}), [c.quest]: c.stageIndex } });
    const node = src.nodes[c.nodeIndex]!;
    // Advance to the choice if the opening line is shown first, then pick.
    for (let i = 0; i < 5 && sim.state.dialogue && sim.state.dialogue.text !== node.text; i++) sim.step(idle({ type: "dialogue_advance" }));
    sim.step(idle({ type: "dialogue_choice", index: o.index }));
    for (let t = 0; t < TICKS_AFTER && sim.state.mode !== "won" && sim.state.mode !== "lost"; t++) {
      sim.step(idle(sim.state.mode === "dialogue" ? { type: "dialogue_advance" } : undefined));
    }
    const qv = sim.state.quests.find((q) => q.id === c.quest);
    return { option: o.index, text: o.text, mode: sim.state.mode, stage: qv ? (qv.state === "done" ? -1 : qv.stage) : -2 };
  });
}

const outcomeKey = (o: ChoiceOutcome) => (o.mode === "won" || o.mode === "lost" ? o.mode : `stage ${o.stage}`);

/** Every meant choice of the winning quest, played option by option; issues for those with one outcome. */
export function probeChoices(spec: GameSpec, world: BuiltWorld, seed: number, at: Injection = {}): { issues: Issue[]; outcomes: { choice: StageChoice; outcomes: ChoiceOutcome[] }[] } {
  const issues: Issue[] = [];
  const outcomes: { choice: StageChoice; outcomes: ChoiceOutcome[] }[] = [];
  for (const c of stageChoices(spec)) {
    if (!c.meant) continue;
    const res = probeChoice(spec, world, seed, c, at);
    outcomes.push({ choice: c, outcomes: res });
    if (new Set(res.map(outcomeKey)).size < 2) {
      issues.push(issue("choice.decides_nothing", `quests[${c.questIndex}].stages[${c.stageIndex}].objective`,
        `Played every option of the choice in dialogue ${c.dialogue}: all of them end the same way (${outcomeKey(res[0]!)}).`,
        `Give each wrong option a { do: "lose", text: "<what went wrong, then what to try>" } and remove its set_flag "${c.flag}".`));
    }
  }
  return { issues, outcomes };
}
