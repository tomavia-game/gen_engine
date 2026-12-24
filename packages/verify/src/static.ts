/**
 * staticCheck: code-first fixes, then every static analysis, in a fixed order.
 *
 * Fix passes run first and edit a private copy of the spec; analysis passes
 * run on the fixed copy, so their paths point into the returned spec.
 */
import type { GameSpec, StaticCheck } from "@gen/spec";
import { Ctx, type StaticOptions } from "./context";
import { fixDuplicateIds } from "./ids";
import { checkView, fixView } from "./view";
import { checkRefs, fixRefs } from "./refs";
import { checkStructure, fixStructure } from "./structure";
import { checkDialogue, fixDialogue } from "./dialogue";
import { checkFairness, fixBossPhases } from "./fairness";
import { checkWaves, fixWaveText } from "./waves";
import { checkQuests } from "./quests";
import { checkChoices } from "./choices";
import { checkAfterWin } from "./afterwin";
import { checkChoiceEnds } from "./choice-ends";
import { checkSpentAdvances } from "./spent";
import { checkChests } from "./chests";
import { checkPeaceEnemies } from "./peace-enemies";
import { checkStoryDoors } from "./storydoors";
import { checkFinale } from "./finale";
import { checkGifts } from "./gifts";
import { checkUnshownClues } from "./clues";
import { checkUnneededAbilities } from "./unneeded";
import { checkShieldElsewhere } from "./shield";
import { checkRules } from "./rules";
import { checkPlainTextRules, checkTextRules } from "./text";
import { checkPromises } from "./promises";
import { checkProgress } from "./progress";
import { checkWinLose } from "./winlose";
import { evaluateChecklist } from "./checklist";
import { checkContentLimits, checkOpen, checkOpenProgress } from "./open";
import { fixDifficultySteps } from "./ramp";
import { checkVisualStates } from "./visuals/check";

export interface Pass {
  name: string;
  run(ctx: Ctx): void;
}

export const FIX_PASSES: Pass[] = [
  { name: "ids", run: fixDuplicateIds },
  { name: "view", run: fixView },
  { name: "refs", run: fixRefs },
  { name: "structure", run: fixStructure },
  { name: "dialogue", run: fixDialogue },
  { name: "bosses", run: fixBossPhases },
  { name: "ramp", run: fixDifficultySteps },
  { name: "wave_text", run: fixWaveText },
  { name: "cleanup", run: cleanupEmpty },
];

export const CHECK_PASSES: Pass[] = [
  { name: "refs", run: checkRefs },
  { name: "view", run: checkView },
  { name: "structure", run: checkStructure },
  { name: "text", run: checkTextRules },
  { name: "limits", run: checkContentLimits },
  { name: "dialogue", run: checkDialogue },
  { name: "quests", run: checkQuests },
  { name: "choices", run: checkChoices },
  { name: "choice_ends", run: checkChoiceEnds },
  { name: "after_win", run: checkAfterWin },
  { name: "spent", run: checkSpentAdvances },
  { name: "chests", run: checkChests },
  { name: "peace_enemies", run: checkPeaceEnemies },
  { name: "story_doors", run: checkStoryDoors },
  { name: "finale", run: checkFinale },
  { name: "gifts", run: checkGifts },
  { name: "clues", run: checkUnshownClues },
  { name: "unneeded", run: checkUnneededAbilities },
  { name: "shield", run: checkShieldElsewhere },
  { name: "waves", run: checkWaves },
  { name: "rules", run: checkRules },
  { name: "open", run: checkOpen },
  { name: "fairness", run: checkFairness },
  { name: "winlose", run: checkWinLose },
  { name: "progress", run: checkProgress },
  { name: "open_progress", run: checkOpenProgress },
  { name: "checklist", run: checklistIssues },
  { name: "promises", run: checkPromises },
  { name: "visuals", run: checkVisualStates },
  // Last, so its warnings on stage text never stand in for a progress finding on the same stage.
  { name: "plain_text", run: checkPlainTextRules },
];

/** Run the static passes and return the context (spec, issues and notes such as the search result). */
export function runStatic(spec: GameSpec, options: StaticOptions = {}): Ctx {
  const ctx = new Ctx(structuredClone(spec), options);
  for (const p of FIX_PASSES) { p.run(ctx); ctx.invalidate(); }
  for (const p of CHECK_PASSES) p.run(ctx);
  return ctx;
}

export function createStaticCheck(options: StaticOptions = {}): StaticCheck {
  return (spec) => {
    const ctx = runStatic(spec, options);
    return { spec: ctx.spec, issues: ctx.issues };
  };
}

export const staticCheck: StaticCheck = createStaticCheck();

/** Rules emptied by fixes are removed; a rule with no actions is invalid. */
function cleanupEmpty(ctx: Ctx): void {
  const rules = ctx.spec.rules;
  for (let i = rules.length - 1; i >= 0; i--) {
    if (rules[i]!.do.length === 0) {
      ctx.fixed("rule.empty", `rules[${i}]`, `Rule ${rules[i]!.id} lost all its actions to reference fixes and was removed.`,
        `Recreate it with valid actions if it mattered.`);
      rules.splice(i, 1);
    }
  }
  ctx.spec.player.items = ctx.spec.player.items.filter((it, i) => {
    if (it.n > 0) return true;
    ctx.fixed("cleanup.empty", `player.items[${i}]`, `Start item ${it.item} had count ${it.n}; removed.`, undefined, "info");
    return false;
  });
}

function checklistIssues(ctx: Ctx): void {
  const results = evaluateChecklist(ctx.spec);
  results.forEach((r, i) => {
    if (r.pass) return;
    const c = ctx.spec.brief.checklist[i]!;
    ctx.add("checklist.fail", `brief.checklist[${i}]`, `Brief requirement "${c.text}" is not met: ${r.note}.`,
      `Change the game so that ${c.check}${c.ref ? ` ${c.ref}` : ""}${c.n ? ` (n ${c.n})` : ""} holds, or revise the requirement.`);
  });
  ctx.notes.set("checklist", results);
}
