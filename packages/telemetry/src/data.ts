import {
  LESSON_TEXT, isLessonSubject, parseCalibration, parseLessons, parseTelemetryIndex,
  type Calibration, type Lesson, type TelemetryIndex, type TelemetryKind,
} from "@gen/spec";
import calibrationJson from "../../../telemetry/calibration.json";
import indexJson from "../../../telemetry/index.json";
import lessonsJson from "../../../telemetry/lessons.json";

export const CALIBRATION: Calibration = parseCalibration(calibrationJson);
export const TELEMETRY_INDEX: TelemetryIndex = parseTelemetryIndex(indexJson);
export const LESSONS = parseLessons(lessonsJson);

export interface LessonQuery {
  kind: TelemetryKind;
  objectives?: readonly string[];
  difficulty?: "relaxed" | "standard" | "tough";
}

export function lessonsFor(q: LessonQuery, max: number, from: readonly Lesson[]): Lesson[] {
  const objectives = q.objectives ? new Set(q.objectives) : null;
  return from
    .filter((l) => isLessonSubject(l.topic, l.subject) && LESSON_TEXT.test(l.text))
    .filter((l) => l.confidence === "ok")
    .filter((l) => l.kind === q.kind || l.kind === "all")
    .filter((l) => l.topic !== "objective" || !objectives || objectives.has(l.subject))
    .filter((l) => (l.topic !== "difficulty" && l.topic !== "boss") || !q.difficulty || l.subject === q.difficulty)
    .slice(0, Math.max(0, max));
}
