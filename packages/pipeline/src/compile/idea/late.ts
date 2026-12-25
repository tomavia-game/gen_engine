import * as design from "@gen/design";
import * as specModule from "@gen/spec";
import type { Drawing, GameSpec, HudDesign, PowerId, PowerLimit, PowerUse, QuestStage, SignatureTwist } from "@gen/spec";

interface Late {
  applyShape?: (spec: GameSpec, finale?: readonly QuestStage[]) => GameSpec;
  shapeFlags?: (spec: Pick<GameSpec, "shape">) => string[];
  usesFor?: (power: PowerId) => readonly PowerUse[];
  limitsFor?: (power: PowerId, use: PowerUse) => readonly PowerLimit[];
  twistsFor?: (power: PowerId) => readonly SignatureTwist[];
  DRAWING_GUIDE?: string;
  drawingIssues?: (d: Drawing) => readonly (string | { message: string })[];
  designHud?: (spec: GameSpec) => HudDesign;
  repairHudDesign?: (raw: unknown, spec: GameSpec) => HudDesign;
}

export const late: Late = { ...(specModule as unknown as Late), ...(design as unknown as Late) };
