import { MODEL_CHOICES, REVISION_LIMITS, type ModelChoice, type OnboardingQuestion, type Shot, CONTROL_ACTIONS, ControlsSpec, controlIssues, controlKindOfAnswers, controlsEmpty, sparseControls, type ControlKind } from "@gen/spec";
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

/** Free text from a creator: control characters stripped, runs of spaces collapsed, trimmed, at most `max` characters. */
export function parseText(value: unknown, max: number, what: string): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw badRequest(`${what} must be text.`);
  const text = value.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length > max) throw badRequest(`Please keep ${what} under ${max} characters.`);
  return text;
}

/**
 * Checks answers against the job's questions, by kind (docs/FLESHOUT.md, O1):
 *   one  (default): an option id; missing or "" takes the default.
 *   many: option ids joined with commas, each an option, at most `max`; "" means none,
 *         missing takes the default. Stored de-duplicated in option order.
 *   text: trimmed text of at most `max` characters; missing means "".
 * Unknown questions or options are rejected.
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
    const kind = q.kind ?? "one";
    if (kind === "text") {
      answers[q.id] = parseText(a, q.max ?? 600, "your note");
      continue;
    }
    if (kind === "many") {
      if (a === undefined || a === null) {
        answers[q.id] = q.default;
        continue;
      }
      if (typeof a !== "string") throw badRequest(`The answer to "${q.id}" must be option ids joined with commas.`);
      const ids = a.split(",").map((s) => s.trim()).filter(Boolean);
      for (const id of ids) {
        if (!q.options.some((o) => o.id === id)) throw badRequest(`"${id.slice(0, 40)}" is not an option for question "${q.id}".`);
      }
      const chosen = new Set(ids);
      if (q.max !== undefined && chosen.size > q.max) throw badRequest(`Pick at most ${q.max} for question "${q.id}".`);
      answers[q.id] = q.options.filter((o) => chosen.has(o.id)).map((o) => o.id).join(",");
      continue;
    }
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

/** `review` on POST /api/jobs/:id/start: absent (false) or a boolean. */
export function parseFlag(value: unknown, name: string): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value !== "boolean") throw badRequest(`${name} must be true or false.`);
  return value;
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

/** `model` on POST /api/jobs: absent, or one of MODEL_CHOICES. Whether the server offers it is decided in models.ts. */
export function parseModel(value: unknown): ModelChoice | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || !(MODEL_CHOICES as readonly string[]).includes(value)) {
    throw badRequest(`model must be one of: ${MODEL_CHOICES.join(", ")}.`);
  }
  return value as ModelChoice;
}

export function parseLimit(raw: string | null): number {
  if (raw === null || raw === "") return 20;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 50) throw badRequest("limit must be an integer from 1 to 50.");
  return n;
}

/** `before` on GET /api/games: a time in ms; the page holds games first published before it. Absent: the newest. */
export function parseBefore(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 1e14) throw badRequest("before must be a time in milliseconds.");
  return n;
}

/** `prompt` on POST /api/games/:id/revise: the creator's change, cleaned like any creator text, 3 to REVISION_LIMITS.promptChars characters. */
export function parseRevisionPrompt(value: unknown): string {
  if (value !== undefined && value !== null && typeof value !== "string") throw badRequest("Please describe the change you want.");
  const prompt = parseText(value, REVISION_LIMITS.promptChars, "your change");
  if (prompt.length < 3) throw badRequest("Please describe the change you want in a few words.");
  return prompt;
}

/** Largest `controls` value accepted, as JSON text: the whole action table rebound three times over fits well inside it. */
export const CONTROLS_MAX_CHARS = 8_000;

/** Shape checks shared by both entry points: absent is undefined, anything else must parse and stay small. */
function controlsShape(value: unknown): ControlsSpec | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) throw badRequest("controls must be an object of keyboard, gamepad and touch settings.");
  if (JSON.stringify(value).length > CONTROLS_MAX_CHARS) throw badRequest("Those controls are too long to save.");
  const parsed = ControlsSpec.strict().safeParse(value);
  if (!parsed.success) throw badRequest("Those controls could not be read. Reset them and try again.");
  for (const device of ["keyboard", "gamepad"] as const) {
    if (Object.keys(parsed.data[device] ?? {}).length > CONTROL_ACTIONS.length) throw badRequest("Those controls list more actions than a game has.");
  }
  return parsed.data;
}

/**
 * `controls` for a game of a known kind (docs/feedback/streams/d-controls.md): absent gives
 * undefined; it must parse as a ControlsSpec and raise no issue for the kind (400 with the
 * first issue in plain words). Returns what differs from the kind's defaults, or undefined
 * when nothing does.
 */
export function parseControls(value: unknown, kind: ControlKind): ControlsSpec | undefined {
  const controls = controlsShape(value);
  if (!controls) return undefined;
  const issues = controlIssues(kind, controls);
  if (issues.length) throw badRequest(issues[0]!.message);
  const sparse = sparseControls(kind, controls);
  return controlsEmpty(sparse) ? undefined : sparse;
}

/**
 * `controls` on POST /api/jobs/:id/start, checked against the kind the answers lead to
 * (`controlKindOfAnswers`, shared with the design sheet). The server cannot read a genre's
 * fixed view (that lives in @gen/design), so a regional set is accepted when it is clean for
 * the side view or the top view, the answers' reading first. The set is stored as sent, not
 * made sparse, because a set made sparse for the wrong view could lose an entry; compile fits
 * it to the kind of game that was built.
 */
export function parseStartControls(value: unknown, answers: Record<string, string>): ControlsSpec | undefined {
  const controls = controlsShape(value);
  if (!controls || controlsEmpty(controls)) return undefined;
  const read = controlKindOfAnswers(answers);
  const kinds: ControlKind[] = read === "open" ? ["open"] : read === "top" ? ["top", "side"] : ["side", "top"];
  const first = controlIssues(kinds[0]!, controls);
  if (!first.length) return controls;
  if (kinds.slice(1).some((k) => !controlIssues(k, controls).length)) return controls;
  throw badRequest(first[0]!.message);
}
