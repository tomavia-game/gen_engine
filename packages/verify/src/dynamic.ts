import type { VerifyStage } from "./pipeline";
import { worldStage } from "./dynamic/world";
import { playtestStage } from "./dynamic/playtest";
import { injectStage } from "./dynamic/inject";
import { balanceStage } from "./dynamic/balance";
import { choicesStage } from "./dynamic/choices";
import { humanStage } from "./dynamic/human/stage";
import { runsStage } from "./dynamic/runs";
import { signatureStage } from "./dynamic/sites/stage";

export const DYNAMIC_STAGES: VerifyStage[] = [worldStage, playtestStage, signatureStage, injectStage, choicesStage, balanceStage, humanStage, runsStage];

export function registerDynamicStage(stage: VerifyStage): void {
  if (stage.kind !== "dynamic") throw new Error(`registerDynamicStage: ${stage.name} must have kind "dynamic"`);
  const at = DYNAMIC_STAGES.findIndex((s) => s.name === stage.name);
  if (at >= 0) DYNAMIC_STAGES[at] = stage;
  else DYNAMIC_STAGES.push(stage);
}
