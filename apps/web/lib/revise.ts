import { ApiError } from "./api";
import { REVISION_LIMITS, revisionCounts, type Job, type RevisionEntry, type RevisionInfo, type RevisionOutcome } from "@gen/spec";

export function revisionInfoOrEmpty(info: RevisionInfo | undefined): RevisionInfo {
  return info ?? { used: 0, limit: REVISION_LIMITS.perGame, history: [] };
}

export function creatorAreaShown(editToken: string | undefined, info: RevisionInfo | undefined): boolean {
  return !!editToken && !!info;
}

export const FORM_CLOSED_CODES: readonly string[] = ["revision_broken", "revisions_off"];

export function editsLeft(info: Pick<RevisionInfo, "used" | "limit">): number {
  return Math.max(0, info.limit - info.used);
}

export function editsLeftText(info: Pick<RevisionInfo, "used" | "limit">): string {
  const left = editsLeft(info);
  const noun = info.limit === 1 ? "edit" : "edits";
  if (left === 0) return info.limit === 1 ? "You have used the 1 edit for this game." : `You have used all ${info.limit} edits for this game.`;
  return `${left} of ${info.limit} ${noun} left`;
}

export function editsTag(info: Pick<RevisionInfo, "used" | "limit" | "attempts" | "attemptLimit">): string {
  const left = attemptsLeft(info) === 0 ? 0 : editsLeft(info);
  return left === 0 ? "none left" : `${left} left`;
}

export function promptProblem(text: string): string | undefined {
  const t = text.trim();
  if (!t) return "Write what you want to change first.";
  if (t.length > REVISION_LIMITS.promptChars) return `Keep it under ${REVISION_LIMITS.promptChars} characters: you have ${t.length}.`;
  return undefined;
}

export function charCount(text: string): string {
  return `${text.trim().length} / ${REVISION_LIMITS.promptChars}`;
}

export const REVISE_EXAMPLES = ["Make the last boss easier", "Rename the shopkeeper to Maro", "Add a second kind of enemy to the caves"] as const;

export const USES_ONE_EDIT = `If this edit is published it uses one of your ${REVISION_LIMITS.perGame} edits.`;

export const ATTEMPTS_SHOWN_AT = 3;

export function attemptsLeft(info: Pick<RevisionInfo, "attempts" | "attemptLimit">): number | undefined {
  if (info.attemptLimit === undefined || info.attempts === undefined) return undefined;
  return Math.max(0, info.attemptLimit - info.attempts);
}

export const ATTEMPTS_USED_TEXT = `This game has had the most edit attempts it allows. Every attempt counts toward this limit, including the ones that were not published and did not use one of your ${REVISION_LIMITS.perGame} edits.`;

export function attemptsLeftText(info: Pick<RevisionInfo, "used" | "limit" | "attempts" | "attemptLimit">): string | undefined {
  const a = attemptsLeft(info);
  if (a === undefined || editsLeft(info) === 0 || a > ATTEMPTS_SHOWN_AT) return undefined;
  if (a === 0) return ATTEMPTS_USED_TEXT;
  return `${a} attempt${a === 1 ? "" : "s"} left for this game`;
}

export function canAsk(info: Pick<RevisionInfo, "used" | "limit" | "attempts" | "attemptLimit">): boolean {
  return editsLeft(info) > 0 && attemptsLeft(info) !== 0;
}

export function freshStartText(open: boolean): string {
  return open
    ? "Players' saved progress in this game starts over with the new version: saves made in the current version are not loaded."
    : "Players get the new version the next time they open the game.";
}

export function isRevisionJob(job: Pick<Job, "revision"> | undefined): boolean {
  return !!job?.revision;
}

export function revisionEnded(job: Pick<Job, "status">): boolean {
  return job.status === "done" || job.status === "failed";
}

export function revisionOutcome(job: Pick<Job, "status" | "revision">): RevisionOutcome | undefined {
  if (!revisionEnded(job)) return undefined;
  return job.revision?.outcome ?? (job.status === "done" ? "published" : "failed");
}

export interface RevisionNotice {
  published: boolean;
  title: string;
  reason?: string;
  changes: string[];
  suggestions: string[];
  unchanged: boolean;
  counted: boolean;
  countLine?: string;
  version?: number;
}

export const USED_ONE = "That used one of your edits. Your game is unchanged.";
export const NOT_COUNTED_REASONS = {
  unsupported: "we could not do that kind of change",
  refused: "it was turned away by the content rules",
  unchanged: "we did not find a change to make for that request",
  unproven: "the new version was not published",
  failed: "something went wrong on our side",
  superseded: "the game was changed somewhere else meanwhile",
} as const;

export function notCountedLine(job: Pick<Job, "revision">, outcome: RevisionOutcome): string {
  const why = job.revision?.superseded ? NOT_COUNTED_REASONS.superseded : outcome === "published" ? NOT_COUNTED_REASONS.failed : NOT_COUNTED_REASONS[outcome];
  return `That edit was not counted: ${why}.`;
}

function withoutUnchanged(reason: string): string {
  return reason.replace(/\s*Your game is unchanged[.;,]?\s*/gi, " ").replace(/\s+/g, " ").trim();
}

export function unchangedLine(n: Pick<RevisionNotice, "counted" | "countLine">): string {
  return n.counted ? (n.countLine ?? USED_ONE) : `Your game is unchanged. ${n.countLine ?? `That edit was not counted: ${NOT_COUNTED_REASONS.failed}.`}`;
}

const OUTCOME_REASON: Record<Exclude<RevisionOutcome, "published">, string> = {
  refused: "We can't add that to a game.",
  unsupported: "The engine can't make that change.",
  unchanged: "We did not find a change to make for that request, so nothing was changed.",
  unproven: "The new version could not be published, so we kept the version you have.",
  failed: "Something went wrong on our side while making the edit.",
};

export function revisionCounted(job: Pick<Job, "revision">, outcome: RevisionOutcome): boolean {
  return job.revision?.counted ?? revisionCounts(outcome);
}

export function revisionNotice(job: Pick<Job, "status" | "revision" | "error">): RevisionNotice | undefined {
  const outcome = revisionOutcome(job);
  if (!outcome) return undefined;
  const counted = revisionCounted(job, outcome);
  const clean = (xs: readonly string[] | undefined) => [...new Set((xs ?? []).map((x) => x.trim()).filter(Boolean))];
  if (outcome === "published") {
    return {
      published: true,
      title: job.revision?.version === 0 ? "Your edit is done. Your draft was changed. It is still private and not in the gallery." : "Your edit is done.",
      changes: clean(job.revision?.changes).slice(0, REVISION_LIMITS.changeLinesMax),
      suggestions: [],
      unchanged: false,
      counted: true,
      ...(job.revision?.version !== undefined ? { version: job.revision.version } : {}),
    };
  }
  return {
    published: false,
    title: "Your edit could not be made.",
    reason: withoutUnchanged(job.error?.trim() || "") || OUTCOME_REASON[outcome],
    changes: [],
    suggestions: clean(job.revision?.suggestions).slice(0, 4),
    unchanged: true,
    counted,
    countLine: counted ? USED_ONE : notCountedLine(job, outcome),
  };
}

export const DONE_TITLE_PREFIX = "Edit done · ";

export function doneTitle(base: string, pending: boolean): string {
  const clean = base.startsWith(DONE_TITLE_PREFIX) ? base.slice(DONE_TITLE_PREFIX.length) : base;
  return pending ? `${DONE_TITLE_PREFIX}${clean}` : clean;
}

export function shouldNotify(o: { asked: boolean; permission: NotificationPermission | "unsupported"; hidden: boolean; drawerOpen: boolean }): boolean {
  return o.asked && o.permission === "granted" && (o.hidden || !o.drawerOpen);
}

export function notifyHelp(permission: NotificationPermission | "unsupported"): string | undefined {
  if (permission === "unsupported") return "This browser can't show notifications. Keep this tab open: the page itself will tell you when the edit is done.";
  if (permission === "denied") return "Notifications are blocked for this site, so the page itself will tell you when the edit is done.";
  return undefined;
}

export function postErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if ((err.status === 401 || err.status === 403) && !err.message) return "Only the game's creator can edit it, from the browser that made it.";
    if (err.message) return err.message;
  }
  return "We couldn't send your request. Please try again.";
}

export function historyOutcomeText(e: Pick<RevisionEntry, "outcome" | "version">): string {
  switch (e.outcome ?? "published") {
    case "published":
      return e.version === 0 ? "Changed your private draft. It is not in the gallery." : `Made version ${e.version}.`;
    case "unproven":
      return "We did not make this change, because our playtest bots could not finish the changed game. Your game is unchanged, and this did not use an edit.";
    case "unchanged":
      return "We found nothing to change, so your game is the same as before. This did not use an edit.";
    default:
      return "We did not make this change. Your game is unchanged, and this did not use an edit.";
  }
}

export function historyNewestFirst(info: Pick<RevisionInfo, "history"> | undefined): RevisionEntry[] {
  return [...(info?.history ?? [])].sort((a, b) => b.n - a.n || b.at - a.at);
}

export function whenText(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function checkLine(check: { verdict: string } | undefined): string | undefined {
  return check?.verdict === "fails"
    ? "This game was made on an older version of the engine, and our playtests can no longer finish it. It still opens, but players may get stuck. Describe a change below and we will rebuild and test it again."
    : undefined;
}
