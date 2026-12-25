import * as design from "@gen/design";
import * as specModule from "@gen/spec";
import type { GameSpec, HudDesign, PowerId, PowerLimit, PowerUse, SignatureTwist } from "@gen/spec";

interface Late {
  usesFor?: (power: PowerId) => readonly PowerUse[];
  limitsFor?: (power: PowerId, use: PowerUse) => readonly PowerLimit[];
  twistsFor?: (power: PowerId) => readonly SignatureTwist[];
  designHud?: (spec: GameSpec) => HudDesign;
  repairHudDesign?: (raw: unknown, spec: GameSpec) => HudDesign;
}

export const late: Late = { ...(specModule as unknown as Late), ...(design as unknown as Late) };
