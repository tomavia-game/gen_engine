import { errorClass, errorReason } from "../providers/router";
import { RefusalError, isConnectionError } from "../util/retry";
import type { Run } from "../stages/context";

export const SPRITE_CALL_MS = 70_000;
export const SPRITE_MARGIN_MS = 20_000;

export const spriteTimeout = (run: Pick<Run, "deadline">): number => run.deadline.callTimeout(SPRITE_CALL_MS, SPRITE_MARGIN_MS);

export function endedUnanswered(err: unknown): boolean {
  if (err instanceof RefusalError || errorReason(err).status !== undefined) return false;
  const e = err as { usage?: unknown; error?: unknown } | undefined;
  if (e?.usage || e?.error) return false;
  return errorClass(err) === "timeout" || isConnectionError(err);
}

export function mayAskAgain(run: Pick<Run, "deadline" | "meter">, key: string, err: unknown): boolean {
  if (key !== "player" || !endedUnanswered(err)) return false;
  const asked = run.meter.calls.filter((c) => c.kind === "image" && c.label === `sprite:${key}`).length;
  return asked <= 1 && spriteTimeout(run) >= SPRITE_CALL_MS * run.deadline.callScale;
}

export class GaveUpImage extends Error {
  constructor() {
    super("its image went to the hero's second try");
    this.name = "GaveUpImage";
  }
}
