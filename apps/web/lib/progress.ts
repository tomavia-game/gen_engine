/**
 * Pure progress-screen logic: which screen a job belongs on, how to present
 * its stages and timing, what is newly revealed, and how often to poll.
 * Kept free of React and the DOM so it can be unit tested.
 */
import type { Job, Reveal, StageStatus } from "@gen/spec";

/** The end-to-end target the product promises: about six minutes from start to a playable game. */
export const TARGET_MS = 360_000;

export type Screen = "questions" | "review" | "progress" | "done" | "failed";

export function screenFor(job: Pick<Job, "status">): Screen {
  switch (job.status) {
    case "questions":
      return "questions";
    case "review":
      return "review";
    case "running":
    case "needs_shots":
      return "progress";
    case "done":
      return "done";
    case "failed":
      return "failed";
  }
}

export function isTerminal(job: Pick<Job, "status">): boolean {
  return job.status === "done" || job.status === "failed";
}

/** A refusal is a failure before the pipeline ever started (intake said no). */
export function isRefusal(job: Pick<Job, "status" | "stages" | "answers">): boolean {
  if (job.status !== "failed") return false;
  if (job.answers && Object.keys(job.answers).length > 0) return false;
  return job.stages.every((s) => s.id === "intake" || s.status === "pending" || s.status === "skipped");
}

/** Polling cadence: about once a second, backing off while the network is failing, never past 10 s. */
export function nextPollDelay(job: Pick<Job, "status"> | undefined, consecutiveErrors: number): number | null {
  if (job && isTerminal(job)) return null;
  // Waiting for the creator: nothing changes until they answer.
  if (job?.status === "questions" || job?.status === "review") return null;
  if (consecutiveErrors <= 0) return 1_000;
  return Math.min(10_000, 1_000 * 2 ** Math.min(consecutiveErrors, 4));
}

/** "1:07" style clock. Negative values clamp to zero. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatStageMs(ms: number | undefined): string {
  if (ms === undefined) return "";
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`;
  return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
}

export interface TimingView {
  elapsedMs: number;
  /** 0..1 of the six-minute target, clamped. */
  targetFraction: number;
  overTarget: boolean;
  label: string;
}

export function timing(startedAt: number, now: number): TimingView {
  const elapsedMs = Math.max(0, now - startedAt);
  return {
    elapsedMs,
    targetFraction: Math.min(1, elapsedMs / TARGET_MS),
    overTarget: elapsedMs > TARGET_MS,
    label: `${formatClock(elapsedMs)} / ${formatClock(TARGET_MS)}`,
  };
}

/**
 * Percentage shown on screen. Never goes backwards (the server's estimate can
 * dip when a repair round is added), eases toward the server value between
 * polls, and creeps slowly while a stage runs so the dial never looks frozen.
 * It holds below 100 until the job is actually done.
 */
export function displayPct(prev: number, serverPct: number, dtMs: number, done: boolean): number {
  if (done) return 100;
  const target = Math.max(0, Math.min(99, serverPct));
  const base = Math.max(prev, 0);
  if (base < target) {
    // Close ~90% of the gap per second.
    const k = 1 - Math.pow(0.1, dtMs / 1000);
    const next = base + (target - base) * k;
    return Math.min(target, target - next < 0.05 ? target : next);
  }
  // Ahead of or at the server: creep at most 2 points past it, slowing as it goes.
  const ceiling = Math.min(99, target + 2);
  if (base >= ceiling) return base;
  return Math.min(ceiling, base + (ceiling - base) * (1 - Math.pow(0.85, dtMs / 1000)) * 0.15);
}

export interface StageRow extends StageStatus {
  /** The row the eye should go to. */
  current: boolean;
}

/** Stage rows in server order, with the first running stage (or first pending) marked current. Repair is hidden unless it ran. */
export function stageRows(stages: readonly StageStatus[]): StageRow[] {
  const visible = stages.filter((s) => !(s.id === "repair" && (s.status === "pending" || s.status === "skipped")));
  let currentIdx = visible.findIndex((s) => s.status === "running");
  if (currentIdx < 0) currentIdx = visible.findIndex((s) => s.status === "failed");
  if (currentIdx < 0) currentIdx = visible.findIndex((s) => s.status === "pending");
  return visible.map((s, i) => ({ ...s, current: i === currentIdx }));
}

/** One sentence for screen readers and the header when the active stage changes. */
export function headline(job: Pick<Job, "status" | "stages" | "reveal">): string {
  if (job.status === "needs_shots") return "Taking test photographs of your game";
  if (job.status === "review") return "The plan is ready for you";
  if (job.status === "done") return "Your game is ready";
  if (job.status === "failed") return "The build stopped";
  const running = job.stages.filter((s) => s.status === "running");
  if (running.length === 0) return "Warming up the workshop";
  return running.map((s) => s.label).join(" and ");
}

export type RevealKey = "title" | "tagline" | "cast" | "regions" | "titleCardUrl" | "notes";

/** Which reveal fields arrived (or grew) between two polls, in display order. */
export function newReveals(prev: Reveal | undefined, next: Reveal): RevealKey[] {
  const p = prev ?? {};
  const out: RevealKey[] = [];
  const scalar: RevealKey[] = ["title", "tagline", "titleCardUrl"];
  for (const k of scalar) {
    if (next[k as "title"] && next[k as "title"] !== p[k as "title"]) out.push(k);
  }
  const lists: RevealKey[] = ["cast", "regions", "notes"];
  for (const k of lists) {
    const a = (p[k as "cast"] ?? []).length;
    const b = (next[k as "cast"] ?? []).length;
    if (b > a) out.push(k);
  }
  return out;
}

/**
 * Merge reveals so nothing that has appeared disappears again if a later
 * response omits it (for example a retried stage clearing its notes).
 */
export function mergeReveal(prev: Reveal | undefined, next: Reveal): Reveal {
  if (!prev) return { ...next };
  const pickList = (a?: string[], b?: string[]) => ((b?.length ?? 0) >= (a?.length ?? 0) ? b : a);
  return {
    title: next.title ?? prev.title,
    tagline: next.tagline ?? prev.tagline,
    titleCardUrl: next.titleCardUrl ?? prev.titleCardUrl,
    cast: pickList(prev.cast, next.cast),
    regions: pickList(prev.regions, next.regions),
    notes: pickList(prev.notes, next.notes),
  };
}

/* ------------------------------------------------------------ what the build changed */

/** At most this many change lines are shown; the rest are summed up in one more line. */
export const CHANGES_SHOWN = 8;

/**
 * What the build changed from the game as planned to make it playable (`Job.changes`: content the
 * prompt asked for that was cut, places and missions cut, missions made simpler), ready to list for
 * the creator once the game is done. Empty while the job runs and when nothing was changed.
 */
export function buildChanges(job: Pick<Job, "status" | "changes">): string[] {
  if (job.status !== "done") return [];
  const lines = [...new Set((job.changes ?? []).map((c) => c.trim()).filter(Boolean))];
  if (lines.length <= CHANGES_SHOWN) return lines;
  const more = lines.length - CHANGES_SHOWN;
  return [...lines.slice(0, CHANGES_SHOWN), `And ${more} more change${more === 1 ? "" : "s"} like these.`];
}

/**
 * A finished job opens its game by itself only when the build kept everything: when it had to cut or
 * simplify something, the creator stays on this screen to read what changed and opens the game with
 * the Play button.
 */
export function opensGameItself(job: Pick<Job, "status" | "gameId" | "changes">): boolean {
  return job.status === "done" && !!job.gameId && buildChanges(job).length === 0;
}

/* ------------------------------------------------------------ what the playtests found */

/**
 * The one plain sentence the playtests wrote for the chosen difficulty (`Job.playtest.line`, from the human
 * stage of verification), shown as is once the job has it; nothing when verification did not report one.
 */
export function playtestLine(job: Pick<Job, "playtest">): string | undefined {
  const line = job.playtest?.line?.trim();
  return line || undefined;
}

/** How long a finished job that opens its game by itself waits: long enough to read the playtest line when there is one. */
export function redirectDelay(job: Pick<Job, "playtest">, base: number): number {
  return playtestLine(job) ? base + 3_000 : base;
}
