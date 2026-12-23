import type { BriefPlace, FindingKind } from "@gen/spec";
import { UNKNOWN } from "./text";

const REPRO = "pnpm --filter @gen/telemetry repro";
const NO_BOT = new Set<FindingKind>(["performance", "transport", "unused"]);

export interface ReproPlace {
  quest: string;
  stage: number;
  area?: string;
  x?: number;
  y?: number;
}

export function reproCommand(game: string, p: ReproPlace | null): string {
  if (!p) return `${REPRO} ${game}`;
  const at = p.area && p.x !== undefined && p.y !== undefined ? ` --area ${p.area} --at ${p.x},${p.y}` : "";
  return `${REPRO} ${game} --quest ${p.quest} --stage ${p.stage}${at}`;
}

export function reproFor(game: string, kind: FindingKind, place: BriefPlace): string[] {
  if (game === UNKNOWN) return [];
  if (kind === "transport") return ["scripts/heavy.sh --browser node apps/web/scripts/telemetry-e2e.mjs"];
  if (NO_BOT.has(kind)) return [];
  const known = place.quest !== undefined && place.quest !== UNKNOWN && place.stage !== undefined;
  if (!known) return [reproCommand(game, null)];
  const at = place.area && place.area !== UNKNOWN && place.x !== undefined && place.y !== undefined ? { area: place.area, x: place.x, y: place.y } : {};
  const here = reproCommand(game, { quest: place.quest!, stage: place.stage!, ...at });
  const fromStart = reproCommand(game, { quest: place.quest!, stage: place.stage! });
  return here === fromStart ? [here] : [here, fromStart];
}
