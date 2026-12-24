import type { Job, Reveal, StageStatus } from "@gen/spec";
import { UNREACHABLE, type ApiError } from "./api";
import { NOTE_GROUP_CAP, noteLines } from "./notes";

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

export function isRefusal(job: Pick<Job, "status" | "stages" | "answers">): boolean {
  if (job.status !== "failed") return false;
  if (job.answers && Object.keys(job.answers).length > 0) return false;
  return job.stages.every((s) => s.id === "intake" || s.status === "pending" || s.status === "skipped");
}

export function nextPollDelay(job: Pick<Job, "status"> | undefined, consecutiveErrors: number, outside = false): number | null {
  if (job && isTerminal(job)) return null;
  if (job?.status === "questions" || job?.status === "review") return null;
  if (consecutiveErrors <= 0) return 1_000;
  return Math.min(outside ? 30_000 : 10_000, 1_000 * 2 ** Math.min(consecutiveErrors, 5));
}

export function pollNotice(error: Pick<ApiError, "message" | "outside">, building: boolean): string {
  if (!error.outside) return `${error.message} Retrying…`;
  return `${UNREACHABLE} ${building ? "The build goes on without this page. " : ""}This page keeps trying; you can also reload it.`;
}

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

export function displayPct(prev: number, serverPct: number, dtMs: number, done: boolean): number {
  if (done) return 100;
  const target = Math.max(0, Math.min(99, serverPct));
  const base = Math.max(prev, 0);
  if (base < target) {
    const k = 1 - Math.pow(0.1, dtMs / 1000);
    const next = base + (target - base) * k;
    return Math.min(target, target - next < 0.05 ? target : next);
  }
  const ceiling = Math.min(99, target + 2);
  if (base >= ceiling) return base;
  return Math.min(ceiling, base + (ceiling - base) * (1 - Math.pow(0.85, dtMs / 1000)) * 0.15);
}

export interface StageRow extends StageStatus {
  current: boolean;
}

export function stageRows(stages: readonly StageStatus[]): StageRow[] {
  const visible = stages.filter((s) => !(s.id === "repair" && (s.status === "pending" || s.status === "skipped")));
  let currentIdx = visible.findIndex((s) => s.status === "running");
  if (currentIdx < 0) currentIdx = visible.findIndex((s) => s.status === "failed");
  if (currentIdx < 0) currentIdx = visible.findIndex((s) => s.status === "pending");
  return visible.map((s, i) => ({ ...s, current: i === currentIdx }));
}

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

export const CHANGES_SHOWN = NOTE_GROUP_CAP - 1;

export function buildChanges(job: Pick<Job, "status" | "changes">): string[] {
  return noteLines(job as Job, "changes");
}

export function opensGameItself(job: Pick<Job, "status" | "gameId" | "changes">): boolean {
  return job.status === "done" && !!job.gameId && buildChanges(job).length === 0;
}

export const REUSE_SHOWN = NOTE_GROUP_CAP;

export function reuseLines(job: Pick<Job, "status" | "reuse">): string[] {
  return noteLines(job as Job, "reuse");
}
