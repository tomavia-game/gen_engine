/**
 * Removing a stage from a mission, in one place (code review 5, e9 and e10). Compile, the static repairs and
 * the open repair ladder all drop stages: a stage met before it begins, one that repeats the stage before it, one
 * that cannot be played. Two things must follow every such drop:
 *
 * - Rules that name a stage. A rule on `quest_stage` fires when stage n (1-based) of a quest completes. Once a
 *   stage before it is gone, n names the wrong stage, and a rule for the last stage names one that no longer
 *   exists and never fires. `stageRemoved` and `stagesSplit` renumber them.
 * - What the dropped stage did. Its begin actions ran when it began, which for a stage that passed at once (or
 *   is gone) is when the stage after it begins: they become that stage's begin actions, where what they spawn is
 *   owned by a stage that is active when it appears (the sim tags spawns to the stage whose begin made them:
 *   `tagged` in @gen/sim open/missions). Its completion actions ran when it was done, which is when the stage
 *   before it was done (or, for a first stage, as the mission began). Nothing is lost without a fix line.
 */
import type { Action, Quest, QuestStage, Rule } from "@gen/spec";

type Fix = (m: string) => void;
const world = (a: Action) => a.do !== "call";
/** Begin actions that make something for the stage (and are owned by it in the sim). */
const SPAWNS = new Set(["spawn_enemy", "spawn_vehicle", "spawn_item", "mark"]);

/**
 * Stage `k` (0-based) of quest `quest` is gone. `when` says when its completion now happens:
 * - "before": with the stage before it (the stage passed the moment it began, or is skipped): a rule on its
 *   completion fires when the stage before it completes, or, for a first stage, when the quest starts;
 * - "with_next": with the stage that took its place (two stages merged into one).
 * Rules on later stages move down by one. Returns a line per rule changed.
 */
export function stageRemoved(rules: Rule[] | undefined, quest: string, k: number, when: "before" | "with_next"): string[] {
  const out: string[] = [];
  for (const r of rules ?? []) {
    if (r.on !== "quest_stage" || r.ref !== quest) continue;
    const n = Math.round(r.n);
    if (n > k + 1) {
      r.n = n - 1;
      out.push(`rule ${r.id}: now waits on stage ${r.n} of ${quest} (a stage before it was removed)`);
    } else if (n === k + 1 && when === "before") {
      if (k === 0) {
        r.on = "quest_started";
        r.n = 0;
        out.push(`rule ${r.id}: stage 1 of ${quest} was removed; it fires when ${quest} starts`);
      } else {
        r.n = k;
        out.push(`rule ${r.id}: stage ${k + 1} of ${quest} was removed; it fires when stage ${k} completes`);
      }
    }
  }
  return out;
}

/** Stage `k` of `quest` became `parts` stages in a row: a rule on its completion waits for the last of them. */
export function stagesSplit(rules: Rule[] | undefined, quest: string, k: number, parts: number): string[] {
  const out: string[] = [];
  if (parts <= 1) return out;
  for (const r of rules ?? []) {
    if (r.on !== "quest_stage" || r.ref !== quest) continue;
    const n = Math.round(r.n);
    if (n < k + 1) continue;
    r.n = n + parts - 1;
    out.push(`rule ${r.id}: now waits on stage ${r.n} of ${quest} (a stage before it became ${parts})`);
  }
  return out;
}

/**
 * Two talks with one person in a row, where the second asks nothing the first did not: no begin actions but a
 * call, no fail condition, no timer, and its line says no more than "talk to them" (or the same as the first). Each talk
 * in a mission is a conversation of its own (the stage rule), so a second talk that says something new ("Ask
 * Dr. Varga about the Vault", "Bring June her cash") is a step of its own and stays.
 */
export function talkAddsNothing(a: QuestStage, b: QuestStage): boolean {
  if (a.objective.type !== "talk" || b.objective.type !== "talk" || a.objective.ref !== b.objective.ref) return false;
  // A call rides along with whichever stage begins (it is a line on screen, not a step); world actions are a step.
  if ((b.begin ?? []).some(world) || (b.fail ?? []).length || b.timer) return false;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  return norm(a.text) === norm(b.text) || /^(talk|speak) (to|with) /.test(norm(b.text)) || !norm(b.text);
}

/** Two stages asking for the same single act (a talk that adds nothing, a reach): a count to collect or foes to beat twice is meant twice. */
const sameAsk = (a: QuestStage, b: QuestStage) =>
  a.objective.type === "reach" ? b.objective.type === "reach" && a.objective.ref === b.objective.ref && a.objective.to === b.objective.to && a.objective.n === b.objective.n
    : talkAddsNothing(a, b);

/** Actions that do no harm run twice: `begin` runs again on every retry of its stage (QuestStage.begin's contract). */
const SAFE_TWICE = new Set(["set_flag", "call", "spawn_item", "spawn_enemy", "spawn_vehicle", "give_vehicle"]);

/**
 * What a dropped FIRST stage did when it was done (it was done as the mission was taken) goes to the new first
 * stage. Only what that stage needs to be playable and is safe to run twice moves to its `begin` (a spawn, a flag,
 * a call, an item a remaining stage hands over or asks for), because `begin` runs again on every retry. Whatever
 * must happen once (money or items given or taken, a quest started, reputation, a toast) stays in `then`, where it
 * runs once when that stage is done (code review 5, e1 and B2: a payment moved into `begin` was paid on every retry).
 */
export function moveFirstDone(done: Action[], next: QuestStage, stages: readonly QuestStage[]): void {
  const needed = new Set(stages.map((x) => x.objective).filter((o) => o.type === "deliver" || o.type === "collect").map((o) => o.ref));
  const early = done.filter((a) => SAFE_TWICE.has(a.do) || (a.do === "give_item" && needed.has(a.ref)));
  const once = done.filter((a) => !early.includes(a));
  if (early.length) next.begin = [...early, ...(next.begin ?? [])];
  if (once.length) next.then = [...once, ...next.then];
}

export interface DropOpts {
  /** The spec's rules, renumbered to follow the drop. */
  rules?: Rule[];
  /** Begin actions to carry (default all); the caller says in its own fix line why the others go. */
  keepBegin?: (a: Action) => boolean;
  /** Lines for what moved or went, besides the caller's own line. */
  fix?: Fix;
}

/**
 * Remove stage `si` of a mission whose act is already done when it begins (or that is skipped). Its begin
 * actions go to the stage after it, all of them (they ran as it began, which is when that stage begins now); a
 * call goes along when that stage makes none of its own. Its completion actions go to the stage before it, or
 * for a first stage to the begin of the new first stage (they ran as the mission was taken: code review 5, e1).
 * When the last stage goes, its begin actions that change the world run when the stage before it is done, and
 * what it spawned for itself (foes, a vehicle, an item, a marker) goes with it, each with a fix line.
 * Rules on its stage numbers follow. The stages either side that now ask for the same thing are merged.
 */
export function dropStage(q: Quest, si: number, opts: DropOpts = {}): void {
  const fix = opts.fix ?? (() => {});
  const [st] = q.stages.splice(si, 1);
  if (!st) return;
  for (const m of stageRemoved(opts.rules, q.id, si, "before")) fix(m);
  const next = q.stages[si];
  const prev = q.stages[si - 1];
  const keep = opts.keepBegin ?? (() => true);
  const carry = (st.begin ?? []).filter((a) => world(a) && keep(a));
  if (carry.length) {
    if (next) next.begin = [...carry, ...(next.begin ?? [])];
    else if (prev) {
      const lost = carry.filter((a) => SPAWNS.has(a.do));
      const moved = carry.filter((a) => !SPAWNS.has(a.do));
      if (moved.length) prev.then = [...prev.then, ...moved];
      for (const a of lost) fix(`mission ${q.id}: ${a.do} ${a.ref} was for its removed last stage (${st.objective.type} ${st.objective.ref || st.objective.to}); dropped`);
    }
  }
  // A call the dropped stage made rides along with the stage that now begins in its place.
  const calls = (st.begin ?? []).filter((a) => a.do === "call");
  if (calls.length) {
    if (next && !(next.begin ?? []).some((a) => a.do === "call")) next.begin = [...calls.slice(0, 1), ...(next.begin ?? [])];
    else fix(`mission ${q.id}: the call from ${calls[0]!.ref} for the removed stage (${st.objective.type} ${st.objective.ref || st.objective.to}) went with it`);
  }
  if (st.then.length) {
    // What the dropped stage did when it was done still happens at the same moment: for a stage in the middle,
    // when the stage before it is done; for a first stage (done as the mission was taken), when the new first
    // stage begins, not when it ends (code review 5, e1: a package handed over by "go to the garage" arrived
    // after the stage that delivers it).
    if (prev) prev.then = [...prev.then, ...st.then];
    else if (next) moveFirstDone(st.then, next, q.stages);
  }
  if ((st.fail ?? []).length || st.timer) fix(`mission ${q.id}: the removed stage's ${[...(st.fail ?? []).map((f) => `${f.kind} fail`), ...(st.timer ? ["timer"] : [])].join(", ")} went with it`);
  // The stages either side now ask for the same thing twice in a row ("Talk to Pip", "Talk to Pip"): one asks it.
  if (prev && next && sameAsk(prev, next) && !next.timer && !(next.fail ?? []).length && !(next.begin ?? []).some(world)) {
    prev.then = [...prev.then, ...next.then];
    if ((next.begin ?? []).length) {
      if (!(prev.begin ?? []).some((a) => a.do === "call")) prev.begin = [...(prev.begin ?? []), ...next.begin!];
      else fix(`mission ${q.id}: the call for stage ${si + 1}, merged into stage ${si}, went (stage ${si} makes its own)`);
    }
    q.stages.splice(si, 1);
    for (const m of stageRemoved(opts.rules, q.id, si, "before")) fix(m);
    fix(`mission ${q.id}: stages ${si} and ${si + 1} asked for the same ${prev.objective.type}; they are one stage`);
  }
}
