import type { VerifyReport } from "@gen/spec";
import { blocking, classify } from "./fixes";

export const ENGINE_FAULT = "engine.test_player_crashed";

export const ENGINE_FAULT_REASON = "Our own test player stopped working while it checked your game, so we could not find out whether the game can be finished, and we did not publish it. The fault is ours, not your idea's. Try the same idea again later; you do not need to change it.";

export function engineFault(report: VerifyReport): boolean {
  const stops = blocking(report);
  if (!stops.some((i) => classify(i) === "engine")) return false;
  const whole = report.playtests.filter((p) => !p.from && !p.profile);
  return stops.every((i) => classify(i) === "engine") || (whole.length > 0 && whole.every((p) => p.outcome === "error"));
}
