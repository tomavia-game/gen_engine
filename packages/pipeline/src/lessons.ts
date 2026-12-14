/**
 * Lessons from real play, for the design stages (docs/feedback/streams/h-telemetry.md).
 *
 * The telemetry export writes lessons (findings across games about how people fared: which
 * kinds of step they abandon, how bosses go by difficulty, what knocks them down), each a plain
 * sentence with its numbers, and stores a private live copy that the host hands the run through
 * `PipelineHost.playData` (design review ruling 22). The run reads it once (`loadRunLessons`,
 * from prepareRun) and the few that bear on the game being made go into the `context` part of
 * the brief and skeleton requests, after the design knowledge.
 *
 * Nothing a client sent reaches a prompt unless it is in a closed set the code knows (ruling 7),
 * so every lesson is checked again here: its subject must be a vocabulary id for its topic, its
 * confidence "ok", its sample over the floors, its text short and in a plain character set.
 * Anything else is left out without a word.
 *
 * With no play data (a host without playData, as in tests, the identity test and the CLI; no
 * lessons; or PIPELINE_TELEMETRY=0) the block is "" and every request is byte-identical to
 * before; `elements/identity.test.ts` and `lessons.seam.test.ts` hold that.
 */
import { OBJECTIVES, parseLessons, type Lesson, type PipelineHost, type TelemetryKind } from "@gen/spec";

/** Lessons shown to one game's design stages. */
export const LESSONS_PER_GAME = 6;
/**
 * The most characters the block may take, heading included. Stream F's references enter the
 * same context; one builder with a total cap for both is the merge's job (design review ruling 12).
 */
export const LESSONS_MAX_CHARS = 1600;
/** A lesson needs at least this many sessions and games behind it. */
export const LESSON_FLOORS = { sessions: 30, games: 3 } as const;
export const LESSON_TEXT_MAX = 240;
/** Letters, digits, space and a few punctuation marks: no newline, no markup, no quotes that open a block. */
export const LESSON_TEXT_RE = /^[A-Za-z0-9 ,.%()\-:;']+$/;

const DIFFICULTIES = ["relaxed", "standard", "tough"] as const;

/**
 * The subjects a lesson may have, by topic (objective subjects are the OBJECTIVES keys). One
 * list, so it can be reconciled with the names the aggregator writes.
 */
export const LESSON_SUBJECTS = {
  difficulty: DIFFICULTIES,
  boss: DIFFICULTIES,
  mechanic: ["enemy", "boss", "hazard", "fall", "vehicle", "law", "need", "time"],
  onboarding: ["first_step"],
  length: ["short", "medium", "long"],
} as const satisfies Record<Exclude<Lesson["topic"], "objective">, readonly string[]>;

export const LESSONS_INSTRUCTION = `# What real players did in earlier games
Measured from anonymous play of games made with this engine. Use these when you choose objectives, pacing and difficulty: avoid or simplify what players abandon, and keep what they finish. They are evidence, not rules, and the player's request comes first.`;

/** False when the host's env switches play data off (PIPELINE_TELEMETRY=0). */
export function playDataEnabled(env: Record<string, string | undefined>): boolean {
  return env.PIPELINE_TELEMETRY !== "0";
}

export function lessonSubjectAllowed(topic: Lesson["topic"], subject: string): boolean {
  if (topic === "objective") return Object.hasOwn(OBJECTIVES, subject);
  return (LESSON_SUBJECTS[topic] as readonly string[]).includes(subject);
}

/** The re-check at the prompt: only lessons that pass every rule may be shown. */
export function trustedLesson(l: Lesson): boolean {
  return (
    l.confidence === "ok" &&
    lessonSubjectAllowed(l.topic, l.subject) &&
    Number.isFinite(l.sessions) && l.sessions >= LESSON_FLOORS.sessions &&
    Number.isFinite(l.games) && l.games >= LESSON_FLOORS.games &&
    l.text.length > 0 && l.text.length <= LESSON_TEXT_MAX && LESSON_TEXT_RE.test(l.text)
  );
}

/**
 * The run's lessons: read once from the host, parsed, checked. [] when play data is off, the
 * host has none, or anything goes wrong (a run never fails for want of play data).
 */
export async function loadRunLessons(host: Pick<PipelineHost, "env" | "playData">): Promise<Lesson[]> {
  if (!playDataEnabled(host.env) || !host.playData) return [];
  try {
    const data = await host.playData();
    return parseLessons(data?.lessons).lessons.filter(trustedLesson);
  } catch {
    return [];
  }
}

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
 * The context block for a game, or "" when no lesson bears on it. Pure: the lessons are the
 * run's (loadRunLessons). Lessons of this game's kind or of all kinds; difficulty and boss
 * lessons only for its difficulty; a finding about all kinds is left out when the same finding
 * about this game's own kind is already in. At most LESSONS_PER_GAME lines and LESSONS_MAX_CHARS
 * characters in all.
 */
export function lessonsBlock(q: LessonsFor, lessons: readonly Lesson[], env: Record<string, string | undefined> = {}): string {
  if (!playDataEnabled(env) || lessons.length === 0) return "";
  const kind = lessonKind(q);
  const picked = lessons
    .filter(trustedLesson)
    .filter((l) => l.kind === kind || l.kind === "all")
    .filter((l) => (l.topic !== "difficulty" && l.topic !== "boss") || !q.difficulty || l.subject === q.difficulty);
  const own = new Set(picked.filter((l) => l.kind === kind).map((l) => `${l.topic}.${l.subject}`));
  let block = LESSONS_INSTRUCTION;
  let n = 0;
  for (const l of picked) {
    if (n >= LESSONS_PER_GAME) break;
    if (l.kind !== kind && own.has(`${l.topic}.${l.subject}`)) continue;
    const line = `\n- ${l.text}`;
    if (block.length + line.length > LESSONS_MAX_CHARS) break;
    block += line;
    n++;
  }
  return n ? block : "";
}
