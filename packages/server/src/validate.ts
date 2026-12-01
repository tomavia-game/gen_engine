import type { OnboardingQuestion, Shot } from "@gen/spec";
import { badRequest } from "./errors";

export const SHOT_LIMITS = {
  maxShots: 6,
  /** Each shot is stored as one DynamoDB item (400 KB max), so keep a margin. */
  maxDataUrlChars: 390_000,
  maxLabelChars: 32,
};

export function parsePrompt(value: unknown, maxChars: number): string {
  if (typeof value !== "string") throw badRequest("Please describe the game you want.");
  // Strip control characters other than newline and tab; collapse runs of whitespace.
  const prompt = value.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/[ \t]+/g, " ").trim();
  if (prompt.length < 3) throw badRequest("Please describe the game you want in a few words.");
  if (prompt.length > maxChars) throw badRequest(`Please keep your idea under ${maxChars} characters.`);
  return prompt;
}

/**
 * Checks answers against the job's questions. Unknown questions or options are
 * rejected; unanswered questions take their default.
 */
export function parseAnswers(value: unknown, questions: OnboardingQuestion[]): Record<string, string> {
  if (value === undefined || value === null) value = {};
  if (typeof value !== "object" || Array.isArray(value)) throw badRequest("answers must be an object of question id to option id.");
  const given = value as Record<string, unknown>;
  const byId = new Map(questions.map((q) => [q.id, q]));
  for (const key of Object.keys(given)) {
    if (!byId.has(key)) throw badRequest(`Unknown question "${key.slice(0, 40)}".`);
  }
  const answers: Record<string, string> = {};
  for (const q of questions) {
    const a = given[q.id];
    if (a === undefined || a === null || a === "") {
      answers[q.id] = q.default;
      continue;
    }
    if (typeof a !== "string" || !q.options.some((o) => o.id === a)) {
      throw badRequest(`"${String(a).slice(0, 40)}" is not an option for question "${q.id}".`);
    }
    answers[q.id] = a;
  }
  return answers;
}

const DATA_URL_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/;

export function parseShots(value: unknown): Shot[] {
  // An empty list is valid: it is how the client says "I could not render screenshots", and lets
  // the pipeline skip the visual check at once instead of waiting out the timeout.
  if (!Array.isArray(value)) throw badRequest("shots must be an array.");
  if (value.length > SHOT_LIMITS.maxShots) throw badRequest(`At most ${SHOT_LIMITS.maxShots} screenshots.`);
  return value.map((s, i) => {
    if (!s || typeof s !== "object") throw badRequest(`shots[${i}] must be an object.`);
    const { label, dataUrl } = s as Record<string, unknown>;
    if (typeof label !== "string" || label.length === 0 || label.length > SHOT_LIMITS.maxLabelChars) {
      throw badRequest(`shots[${i}].label must be a short string.`);
    }
    if (typeof dataUrl !== "string" || dataUrl.length > SHOT_LIMITS.maxDataUrlChars) {
      throw badRequest(`shots[${i}].dataUrl must be an image data URL under about 290 KB.`);
    }
    if (!DATA_URL_RE.test(dataUrl)) throw badRequest(`shots[${i}].dataUrl must be a base64 webp, jpeg or png data URL.`);
    return { label, dataUrl };
  });
}

/** `mature` on POST /api/jobs/:id/start: absent or a boolean. Whether it counts is decided against the job (mature.ts). */
export function parseMature(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value !== "boolean") throw badRequest("mature must be true or false.");
  return value;
}

export function parseLimit(raw: string | null): number {
  if (raw === null || raw === "") return 20;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 50) throw badRequest("limit must be an integer from 1 to 50.");
  return n;
}
