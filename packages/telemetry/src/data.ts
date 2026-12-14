/**
 * The committed telemetry files, for consumers that run where the repository is not on disk
 * (the Lambda bundle, the pipeline): imported as JSON so they are bundled with the code.
 * Not re-exported from the package index, so the browser bundle never carries them. Every
 * file goes through its `parse…`, so an empty or unreadable file is "no data", never an error.
 */
import {
  parseCalibration, parseLessons, parseTelemetryIndex,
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
  /** Objective types the game uses: objective lessons about other types are left out. */
  objectives?: readonly string[];
  difficulty?: "relaxed" | "standard" | "tough";
}

/**
 * The lessons that bear on a game being made: of its kind or of all kinds, confidence "ok"
 * only, objective lessons only for objective types it uses (when given), difficulty and boss
 * lessons only for its difficulty (when given). In the file's ranking, at most `max`.
 */
export function lessonsFor(q: LessonQuery, max: number, from: readonly Lesson[] = LESSONS.lessons): Lesson[] {
  const objectives = q.objectives ? new Set(q.objectives) : null;
  return from
    .filter((l) => l.confidence === "ok")
    .filter((l) => l.kind === q.kind || l.kind === "all")
    .filter((l) => l.topic !== "objective" || !objectives || objectives.has(l.subject))
    .filter((l) => (l.topic !== "difficulty" && l.topic !== "boss") || !q.difficulty || l.subject === q.difficulty)
    .slice(0, Math.max(0, max));
}
