/**
 * Coherence of the win and lose conditions that the search cannot judge.
 */
import type { Ctx } from "./context";

export const SURVIVE_WIN_MIN = 30;
export const SURVIVE_WIN_MAX = 1800;

export function checkWinLose(ctx: Ctx): void {
  const { spec } = ctx;
  const { win, lose } = spec;
  if (win.kind === "survive") {
    if (win.n <= 0) {
      ctx.add("win.survive_time", "win.n", `A survive win needs n > 0 seconds; it is ${win.n}.`, `Set win.n to about ${Math.round(spec.meta.minutes * 60)} (the intended length).`);
    } else if (win.n < SURVIVE_WIN_MIN || win.n > SURVIVE_WIN_MAX) {
      ctx.add("win.survive_time", "win.n", `Surviving ${win.n} seconds is outside the sensible ${SURVIVE_WIN_MIN}..${SURVIVE_WIN_MAX}s range.`,
        `Set win.n near ${Math.round(spec.meta.minutes * 60)} seconds.`, "warn");
    }
    if (lose.timeLimit > 0 && lose.timeLimit <= win.n) {
      ctx.add("lose.time_limit", "lose.timeLimit", `The ${lose.timeLimit}s time limit ends the game before the ${win.n}s survive win.`, `Remove the time limit (0) or raise it above win.n.`);
    }
    const threat = spec.regions.some((r) => r.enemies.length > 0) || spec.bosses.length > 0;
    if (!threat) {
      ctx.add("win.survive_time", "win", `The win is to survive, but no region has enemies.`, `Give the survival region an enemy mix and a waves beat.`, "warn");
    }
  } else if (lose.timeLimit > 0 && lose.timeLimit < spec.meta.minutes * 60 * 0.5) {
    ctx.add("lose.time_limit", "lose.timeLimit", `The ${lose.timeLimit}s time limit is under half the intended ${spec.meta.minutes} minutes of play.`,
      `Raise the time limit to at least ${spec.meta.minutes * 60} seconds or remove it.`, "warn");
  }
  if (win.kind !== "survive" && !win.ref) {
    ctx.add("ref.missing", "win.ref", `A ${win.kind} win must name its ${win.kind}.`, `Set win.ref.`);
  }
}
