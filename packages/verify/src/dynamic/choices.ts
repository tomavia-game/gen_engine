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
 * Runs as its own dynamic stage ("choices", after inject) from the situation the main
 * playthrough recorded when the choice stage began, so it needs no change to the bot or
 * the playtest stage. Choices the static check already reported are not reported twice,
 * and a choice is judged only when every pick took effect (an option disabled by its
 * condition proves nothing).
 */
import type { BuiltWorld, GameSpec, InputFrame, Injection, Issue, SimMode, UiCommand } from "@gen/spec";
import { createSim } from "@gen/sim";
import { decidesNothingHint, isDecidedFate, stageChoices, type StageChoice } from "../choices";
import { dyn, issue, timed, worldFor } from "./shared";
import type { VerifyStage } from "../pipeline";

export interface ChoiceOutcome {
  option: number;
  text: string;
  /** "won", "lost", or "playing" (the game went on). */
  mode: SimMode;
  /** The quest's stage index after the pick (-1 done). */
  stage: number;
  ending?: string;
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
    const end = sim.drainEvents().find((e) => e.t === "end");
    return { option: o.index, text: o.text, mode: sim.state.mode, ...(end?.t === "end" ? { ending: end.text } : {}), stage: qv ? (qv.state === "done" ? -1 : qv.stage) : -2 };
  });
}

/** The pick did something: the game ended or the quest moved past the choice stage. */
const tookEffect = (o: ChoiceOutcome, stage: number) => o.mode === "won" || o.mode === "lost" || o.stage === -1 || o.stage > stage;

const outcomeKey = (o: ChoiceOutcome) => (o.mode === "won" ? `won: ${o.ending ?? ""}` : o.mode === "lost" ? "lost" : `stage ${o.stage}`);

const endsLater = (spec: GameSpec, c: StageChoice) => spec.rules.some((r) => r.do.some((a) => a.do === "win")
  && r.if.some((x) => x.test === "flag" && c.options.some((o) => o.finishes && o.outcomeFlags.includes(x.ref))));

/** One choice played option by option; an issue when every pick took effect and all end the same way. */
export function judgeChoice(spec: GameSpec, world: BuiltWorld, seed: number, c: StageChoice, at: Injection = {}): { outcomes: ChoiceOutcome[]; issue?: Issue } {
  const outcomes = probeChoice(spec, world, seed, c, at);
  if (endsLater(spec, c) && outcomes.every((o) => o.mode !== "won" && o.mode !== "lost")) return { outcomes };
  if (isDecidedFate(c) || !outcomes.every((o) => tookEffect(o, c.stageIndex)) || new Set(outcomes.map(outcomeKey)).size > 1) return { outcomes };
  return {
    outcomes,
    issue: issue("choice.decides_nothing", `quests[${c.questIndex}].stages[${c.stageIndex}].objective`,
      `Played every option of the choice in dialogue ${c.dialogue}: all of them end the same way (${outcomeKey(outcomes[0]!)}).`,
      decidesNothingHint(c)),
  };
}

/** Every meant choice of the winning quest, played option by option; issues for those with one outcome. */
export function probeChoices(spec: GameSpec, world: BuiltWorld, seed: number, at: Injection = {}): { issues: Issue[]; outcomes: { choice: StageChoice; outcomes: ChoiceOutcome[] }[] } {
  const issues: Issue[] = [];
  const outcomes: { choice: StageChoice; outcomes: ChoiceOutcome[] }[] = [];
  for (const c of stageChoices(spec)) {
    if (!c.meant) continue;
    const r = judgeChoice(spec, world, seed, c, at);
    outcomes.push({ choice: c, outcomes: r.outcomes });
    if (r.issue) issues.push(r.issue);
  }
  return { issues, outcomes };
}

/** The probe as a dynamic stage, from the main playthrough's own situation at the choice stage. */
export const choicesStage: VerifyStage = {
  name: "choices",
  kind: "dynamic",
  run(ctx) {
    if (ctx.spec.open) return;
    timed(ctx, "choices", () => {
      const main = dyn(ctx).main;
      if (!main) return;
      const path = (c: StageChoice) => `quests[${c.questIndex}].stages[${c.stageIndex}].objective`;
      const reported = new Set(ctx.report.issues.filter((i) => i.code === "choice.decides_nothing").map((i) => i.path));
      const meant = stageChoices(ctx.spec).filter((c) => c.meant && !reported.has(path(c)));
      if (!meant.length) return;
      const world = worldFor(ctx, main.seed);
      for (const c of meant) {
        const start = main.bot.stageStarts.find((s) => s.quest === c.quest && s.stage === c.stageIndex);
        const r = judgeChoice(ctx.spec, world, main.seed, c, start?.at ?? {});
        if (r.issue) ctx.report.issues.push(r.issue);
      }
    });
  },
};
