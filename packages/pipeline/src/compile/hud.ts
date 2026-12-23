import { chooseHud, hudOf } from "@gen/design";
import type { GameSpec, HudSpec } from "@gen/spec";

export function settleHud(spec: GameSpec, o: { genre?: string | undefined; mature?: boolean | undefined; kit?: string | undefined; stored?: HudSpec | null | undefined }): void {
  if (o.stored === null) delete spec.meta.hud;
  else spec.meta.hud = o.stored ?? { kit: chooseHud(spec, { genre: o.genre, mature: o.mature, kit: o.kit }).kit };
}

export function keepHud(stored: GameSpec, edited: GameSpec): void {
  if (stored.meta.hud) edited.meta.hud = stored.meta.hud;
  else if (hudOf(edited).kit === hudOf(stored).kit) delete edited.meta.hud;
  else edited.meta.hud = { kit: hudOf(stored).kit };
}
