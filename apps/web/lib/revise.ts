/**
 * Pure logic of the creator's Revise panel (docs/feedback/streams/e-revise.md, "The play
 * page"): the count of edits left in words, what to say when a revision ends, the tab
 * title while a finished edit waits to be seen, and when to send a browser notification.
 * Free of React and the DOM so it can be unit tested.
 */
import { ApiError } from "./api";
import { REVISION_LIMITS, revisionCounts, type Job, type RevisionEntry, type RevisionInfo, type RevisionOutcome } from "@gen/spec";

/** What the panel shows when the server sent no `revisions` (an older server, or none used yet). */
export function revisionInfoOrEmpty(info: RevisionInfo | undefined): RevisionInfo {
  return info ?? { used: 0, limit: REVISION_LIMITS.perGame, history: [] };
}

/**
 * Whether the creator area (the "Edit game" button and drawer) is shown: only to the holder
 * of the edit token, and only once the server sent `revisions` for the game. A server with
 * editing switched off (REVISIONS=0) sends none, so the area stays hidden.
 */
export function creatorAreaShown(editToken: string | undefined, info: RevisionInfo | undefined): boolean {
  return !!editToken && !!info;
}

/** Error codes after which the request form stays disabled: editing this game cannot go on. */
export const FORM_CLOSED_CODES: readonly string[] = ["revision_broken", "revisions_off"];

export function editsLeft(info: Pick<RevisionInfo, "used" | "limit">): number {
  return Math.max(0, info.limit - info.used);
}

/**
 * "3 of 3 edits left", "1 of 3 edits left", "You have used all 3 edits for this game."
 * `used` is edit prompts used (design-review-1 ruling 17): every request that started a
 * revision and ended published, unproven or unchanged.
 */
export function editsLeftText(info: Pick<RevisionInfo, "used" | "limit">): string {
  const left = editsLeft(info);
  const noun = info.limit === 1 ? "edit" : "edits";
  if (left === 0) return info.limit === 1 ? "You have used the 1 edit for this game." : `You have used all ${info.limit} edits for this game.`;
  return `${left} of ${info.limit} ${noun} left`;
}

/** The small tag on the bar button: "2 left", "none left". */
export function editsTag(info: Pick<RevisionInfo, "used" | "limit" | "attempts" | "attemptLimit">): string {
  // No attempt left: nothing more can be asked, whatever edits are left.
  const left = attemptsLeft(info) === 0 ? 0 : editsLeft(info);
  return left === 0 ? "none left" : `${left} left`;
}

/** Why the request box cannot be sent as it is, in plain words; undefined when it can. */
export function promptProblem(text: string): string | undefined {
  const t = text.trim();
  if (!t) return "Write what you want to change first.";
  if (t.length > REVISION_LIMITS.promptChars) return `Keep it under ${REVISION_LIMITS.promptChars} characters: you have ${t.length}.`;
  return undefined;
}

/** "123 / 400" under the box. */
export function charCount(text: string): string {
  return `${text.trim().length} / ${REVISION_LIMITS.promptChars}`;
}

/** Example requests shown as hints under the box. */
export const REVISE_EXAMPLES = ["Make the last boss easier", "Rename the shopkeeper to Maro", "Add a second kind of enemy to the caves"] as const;

/** Said next to the submit button before anything is sent: only a published edit uses one (the one rule, 2026-12-14). */
export const USES_ONE_EDIT = `If this edit is published it uses one of your ${REVISION_LIMITS.perGame} edits.`;

/** Attempts are shown beside edits once this few remain (code review 6, item 6). */
export const ATTEMPTS_SHOWN_AT = 3;

/**
 * Edit attempts left for the game, published or not (RevisionInfo.attempts / attemptLimit), or
 * undefined when the server did not say. The server refuses an attempt once none are left, whatever
 * edits are left, so the page never offers one then.
 */
export function attemptsLeft(info: Pick<RevisionInfo, "attempts" | "attemptLimit">): number | undefined {
  if (info.attemptLimit === undefined || info.attempts === undefined) return undefined;
  return Math.max(0, info.attemptLimit - info.attempts);
}

/** The server's own sentence once no attempt is left (route answer `revision_broken`). */
export const ATTEMPTS_USED_TEXT = `This game has had the most edit attempts it allows. Edits that were not published did not use your ${REVISION_LIMITS.perGame} edits, but every attempt counts toward this limit.`;

/** "2 attempts left for this game" when few remain, the server's sentence when none do, else undefined. */
export function attemptsLeftText(info: Pick<RevisionInfo, "used" | "limit" | "attempts" | "attemptLimit">): string | undefined {
  const a = attemptsLeft(info);
  if (a === undefined || editsLeft(info) === 0 || a > ATTEMPTS_SHOWN_AT) return undefined;
  if (a === 0) return ATTEMPTS_USED_TEXT;
  return `${a} attempt${a === 1 ? "" : "s"} left for this game`;
}

/** Whether the request box may be offered: an edit and an attempt are both left. */
export function canAsk(info: Pick<RevisionInfo, "used" | "limit" | "attempts" | "attemptLimit">): boolean {
  return editsLeft(info) > 0 && attemptsLeft(info) !== 0;
}

/**
 * What a new version does to players' progress, said next to the submit button before the
 * creator confirms (ruling 6). Open worlds save progress in the browser, and a save is
 * loaded only into the same spec and seed (packages/runtime/src/player/saves.ts), so a
 * revision's saves start over. Regional games keep no progress between visits, so there is
 * nothing to lose and nothing alarming to say.
 */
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

/** The outcome of an ended revision job. A done job without one counts as published (the contract's only done outcome). */
export function revisionOutcome(job: Pick<Job, "status" | "revision">): RevisionOutcome | undefined {
  if (!revisionEnded(job)) return undefined;
  return job.revision?.outcome ?? (job.status === "done" ? "published" : "failed");
}

/** What the creator is told when a revision ends. */
export interface RevisionNotice {
  published: boolean;
  /** The headline: "Your edit is done." or "Your edit could not be made." */
  title: string;
  /** Plain reason (job.error) when it did not publish. */
  reason?: string;
  /** What changed (published) or nothing. */
  changes: string[];
  /** What the creator could ask for instead (not published). */
  suggestions: string[];
  /** Always true for anything but published: the game is as it was. */
  unchanged: boolean;
  /**
   * Whether it used one of the game's edits: the job's own answer (JobRevision.counted), else the
   * outcome. Only a published edit uses one (the one rule, 2026-12-14).
   */
  counted: boolean;
  /** For an edit that did not publish: whether it used one of the edits, in plain words. */
  countLine?: string;
  /** The version it made, when published. */
  version?: number;
}

/** Said after an edit that did not publish but used one: only an older job can say so (before the one rule of 2026-12-14). */
export const USED_ONE = "That used one of your edits. Your game is unchanged.";
/** Why an edit was not counted, in plain words: one true reason per way an edit ends without publishing. */
export const NOT_COUNTED_REASONS = {
  unsupported: "we could not do that kind of change",
  refused: "it was turned away by the content rules",
  unchanged: "we did not find a change to make for that request",
  // An edit ends unproven for many causes (a change outside the request, a fight that would be too hard, a rewrite
  // that failed, no time left, a lost playtest): the reason above this line is the pipeline's own for the cause, so
  // this line says only what is true of all of them.
  unproven: "the new version was not published",
  failed: "something went wrong on our side",
  superseded: "the game was changed somewhere else meanwhile",
} as const;

/** "That edit was not counted: <reason>." */
export function notCountedLine(job: Pick<Job, "revision">, outcome: RevisionOutcome): string {
  const why = job.revision?.superseded ? NOT_COUNTED_REASONS.superseded : outcome === "published" ? NOT_COUNTED_REASONS.failed : NOT_COUNTED_REASONS[outcome];
  return `That edit was not counted: ${why}.`;
}

/** A server reason without its "Your game is unchanged." sentence, which the notice says once itself. */
function withoutUnchanged(reason: string): string {
  return reason.replace(/\s*Your game is unchanged[.;,]?\s*/gi, " ").replace(/\s+/g, " ").trim();
}

/** The whole line about the count and the game under an edit that did not publish. */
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

/** Whether an ended revision used one of the game's edits: the job says so; jobs that ended before it did are read by outcome. */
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
      // An old private draft keeps version 0 and stays out of the gallery: say so, so "done" is not read as "published".
      title: job.revision?.version === 0 ? "Your edit is done. Your draft was changed. It is still private and not in the gallery." : "Your edit is done.",
      // The pipeline's list is capped once and may pass changeLines with lines never folded: kept up to the safety bound.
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
    // "Your game is unchanged." is said once, by the panel and the banner, next to whether an edit was used.
    reason: withoutUnchanged(job.error?.trim() || "") || OUTCOME_REASON[outcome],
    changes: [],
    suggestions: clean(job.revision?.suggestions).slice(0, 4),
    unchanged: true,
    counted,
    countLine: counted ? USED_ONE : notCountedLine(job, outcome),
  };
}

/** The tab title while a finished edit waits to be seen. */
export const DONE_TITLE_PREFIX = "Edit done · ";

export function doneTitle(base: string, pending: boolean): string {
  const clean = base.startsWith(DONE_TITLE_PREFIX) ? base.slice(DONE_TITLE_PREFIX.length) : base;
  return pending ? `${DONE_TITLE_PREFIX}${clean}` : clean;
}

/**
 * Whether to send a browser notification when a revision ends: only when the creator asked,
 * the browser granted it, and they are not already looking at the panel (the tab is hidden
 * or the drawer is closed).
 */
export function shouldNotify(o: { asked: boolean; permission: NotificationPermission | "unsupported"; hidden: boolean; drawerOpen: boolean }): boolean {
  return o.asked && o.permission === "granted" && (o.hidden || !o.drawerOpen);
}

/** What the checkbox says about notifications in this browser, when it cannot simply be ticked. */
export function notifyHelp(permission: NotificationPermission | "unsupported"): string | undefined {
  if (permission === "unsupported") return "This browser can't show notifications. Keep this tab open: the page itself will tell you when the edit is done.";
  if (permission === "denied") return "Notifications are blocked for this site, so the page itself will tell you when the edit is done.";
  return undefined;
}

/** The message shown next to the box when asking for a revision fails. */
export function postErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if ((err.status === 401 || err.status === 403) && !err.message) return "Only the game's creator can edit it, from the browser that made it.";
    // The server's message is already plain (limit used, another edit running, refused, too many tries, budget).
    if (err.message) return err.message;
  }
  return "We couldn't send your request. Please try again.";
}

/** How a counted edit ended, in plain words, for the history list. An entry without an outcome was published. */
export function historyOutcomeText(e: Pick<RevisionEntry, "outcome" | "version">): string {
  switch (e.outcome ?? "published") {
    case "published":
      return e.version === 0 ? "Changed your private draft. It is not in the gallery." : `Made version ${e.version}.`;
    // Only entries stored before 2026-12-14 can be unpublished; under today's rule they did not use an edit.
    case "unproven":
      return "Not made: our playtest bots could not finish the changed game. Your game is unchanged. This did not use an edit.";
    case "unchanged":
      return "Nothing changed: we did not find a change to make. This did not use an edit.";
    default:
      return "Not made. Your game is unchanged. This did not use an edit.";
  }
}

/** The history, newest first: published edits (entries stored before 2026-12-14 may also hold unpublished attempts). */
export function historyNewestFirst(info: Pick<RevisionInfo, "history"> | undefined): RevisionEntry[] {
  return [...(info?.history ?? [])].sort((a, b) => b.n - a.n || b.at - a.at);
}

/** "just now", "5 minutes ago", "3 hours ago", "yesterday", or a date. */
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

/**
 * What the creator is told when the last check of their game on a newer version of the engine
 * could not prove it (GameCheck.verdict "fails"); nothing for any other verdict. Plain, and
 * says what they can do. The codes are for operators and are not shown.
 */
export function checkLine(check: { verdict: string } | undefined): string | undefined {
  return check?.verdict === "fails"
    ? "This game was made on an older version of the engine, and our playtests can no longer finish it. It still opens, but players may get stuck. Describe a change below and we will rebuild and test it again."
    : undefined;
}
