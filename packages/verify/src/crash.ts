import type { EngineCrash, PlaytestResult } from "@gen/spec";

const MESSAGE_MAX = 300;
const FRAMES_MAX = 6;
const FRAME = /^\s*at /;

function crash(stage: string, text: string, seed?: number): EngineCrash {
  const lines = text.split("\n");
  return {
    stage,
    ...(seed !== undefined ? { seed } : {}),
    message: lines.filter((l) => !FRAME.test(l)).join(" ").trim().slice(0, MESSAGE_MAX),
    frames: lines.filter((l) => FRAME.test(l)).slice(0, FRAMES_MAX).map((l) => l.trim()),
  };
}

export function stageCrash(stage: string, err: unknown): EngineCrash {
  if (!(err instanceof Error)) return crash(stage, String(err));
  const frames = (err.stack ?? "").split("\n").filter((l) => FRAME.test(l));
  return crash(stage, [err.message, ...frames].join("\n"));
}

export const playtestCrashes = (playtests: readonly PlaytestResult[]): EngineCrash[] =>
  playtests.filter((p) => p.outcome === "error").map((p) => crash("playtest", p.error ?? "no message", p.seed));
