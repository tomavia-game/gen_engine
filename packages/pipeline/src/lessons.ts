import { LESSON_CAUSES, LESSON_LENGTHS, TELEMETRY_LIMITS, isLessonSubject, parseLessons, type Lesson, type PipelineHost, type TelemetryKind } from "@gen/spec";

export const LESSONS_PER_GAME = 6;
export const LESSONS_MAX_CHARS = 1600;
export const LESSON_FLOORS = { sessions: 30, games: TELEMETRY_LIMITS.minGamesForConfidence } as const;
export const LESSON_TEXT_MAX = 240;
export const LESSON_TEXT_RE = /^[A-Za-z0-9 ,.%()\-:;']+$/;

export const LESSON_SUBJECTS = {
  difficulty: ["relaxed", "standard", "tough"],
  boss: ["relaxed", "standard", "tough"],
  mechanic: LESSON_CAUSES,
  onboarding: ["first_step"],
  length: LESSON_LENGTHS,
} as const satisfies Record<Exclude<Lesson["topic"], "objective">, readonly string[]>;

export const LESSONS_INSTRUCTION = `# What real players did in earlier games
Measured from anonymous play of games made with this engine. Use these when you choose objectives, pacing and difficulty: avoid or simplify what players abandon, and keep what they finish. They are evidence, not rules, and the player's request comes first.`;

export function playDataEnabled(env: Record<string, string | undefined>): boolean {
  return env.PIPELINE_TELEMETRY !== "0";
}

export function lessonSubjectAllowed(topic: Lesson["topic"], subject: string): boolean {
  return isLessonSubject(topic, subject);
}

export function trustedLesson(l: Lesson): boolean {
  return (
    l.confidence === "ok" &&
    lessonSubjectAllowed(l.topic, l.subject) &&
    Number.isFinite(l.sessions) && l.sessions >= LESSON_FLOORS.sessions &&
    Number.isFinite(l.games) && l.games >= LESSON_FLOORS.games &&
    l.text.length > 0 && l.text.length <= LESSON_TEXT_MAX && LESSON_TEXT_RE.test(l.text)
  );
}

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
  open?: string;
  difficulty?: "relaxed" | "standard" | "tough";
}

export function lessonKind(q: LessonsFor): TelemetryKind {
  if (!q.open) return q.view;
  return q.open === "survival" ? "open_survival" : "open_city";
}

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
