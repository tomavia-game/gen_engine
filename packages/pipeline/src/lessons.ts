/**
 * Lessons from real play, for the design stages (docs/feedback/streams/h-telemetry.md).
 *
 * The telemetry export writes `telemetry/lessons.json`: findings across games about how
 * people fared (which kinds of step they abandon, how bosses go by difficulty, what knocks
 * them down), each a plain sentence with its numbers. The few that bear on the game being
 * made go into the `context` part of the brief and skeleton requests, after the design
 * knowledge. With no lessons (the file as committed before any play data, or
 * PIPELINE_LESSONS=0) the block is "" and every request is byte-identical to before;
 * `elements/identity.test.ts` holds that.
 */
import type { Lesson, TelemetryKind } from "@gen/spec";
import { LESSONS, lessonsFor } from "@gen/telemetry/data";

/** Lessons shown to one game's design stages. */
export const LESSONS_PER_GAME = 6;

export const LESSONS_INSTRUCTION = `# What real players did in earlier games
Measured from anonymous play of games made with this engine. Use these when you choose objectives, pacing and difficulty: avoid or simplify what players abandon, and keep what they finish. They are evidence, not rules, and the player's request comes first.`;

export interface LessonsFor {
  view: "side" | "top";
  /** The open-world family, when the game is one. */
  open?: string;
  difficulty?: "relaxed" | "standard" | "tough";
}

export function lessonKind(q: LessonsFor): TelemetryKind {
  if (!q.open) return q.view;
  return q.open === "survival" ? "open_survival" : "open_city";
}

/**
 * The context block for a game, or "" when no lesson bears on it. A finding about all kinds
 * of game is left out when the same finding about this game's own kind is already in.
 */
export function lessonsBlock(q: LessonsFor, env: Record<string, string | undefined> = {}, from: readonly Lesson[] = LESSONS.lessons): string {
  if (env.PIPELINE_LESSONS === "0" || from.length === 0) return "";
  const kind = lessonKind(q);
  const picked = lessonsFor({ kind, ...(q.difficulty ? { difficulty: q.difficulty } : {}) }, from.length, from);
  const own = new Set(picked.filter((l) => l.kind === kind).map((l) => `${l.topic}.${l.subject}`));
  const lines = picked
    .filter((l) => l.kind === kind || !own.has(`${l.topic}.${l.subject}`))
    .slice(0, LESSONS_PER_GAME)
    .map((l) => `- ${l.text}`);
  return lines.length ? `${LESSONS_INSTRUCTION}\n${lines.join("\n")}` : "";
}
