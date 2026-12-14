/**
 * Mission stages that make sense as played (study round A, 2026-12-14). Each settles in code a stage the
 * models wrote that the sim would play in a way the line does not mean:
 * - `splitSiblingActivates` (issue #84): "Ring the 3 Calm Bells" written as one bell used three times while
 *   its lettered siblings stand beside it becomes one stage per bell;
 * - `dropRouteToGiver` (issue #78): a mission that opens by driving to (or reaching) the place its giver
 *   stands, where the player is when they accept it, loses that stage;
 * - `settleHeldCollects` (issue #83): a collect stage of the currency, or of a starting item nothing can use
 *   up, is met before it begins and is dropped; a reward the mission's own stage already handed over is not
 *   given a second time.
 * Every change is a `fix(...)` line. Games whose stages already make sense are left exactly as they are.
 */
import type { Action, GameSpec, Quest, QuestStage } from "@gen/spec";
import { clip } from "../../util/text";

type Fix = (m: string) => void;
type Objects = GameSpec["objects"];

/** Most stages a quest may have (spec limit). */
const MAX_STAGES = 8;
const world = (a: Action) => a.do !== "call";

/**
 * Remove stage `si` of a mission. Its world-changing begin actions move to the stage that takes its place when
 * there is room (two at most), its `then` actions to the stage before (else the one after); a call is chatter
 * about the step that is gone and goes with it.
 */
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

function dropStage(q: Quest, si: number, keepBegin: (a: Action) => boolean = () => true): void {
  const [st] = q.stages.splice(si, 1);
  if (!st) return;
  const next = q.stages[si];
  const carry = (st.begin ?? []).filter((a) => world(a) && keepBegin(a));
  if (next && carry.length) {
    const cur = next.begin ?? [];
    const room = 2 - cur.filter(world).length;
    if (room > 0) next.begin = [...carry.slice(0, room), ...cur];
  }
  // A call the dropped stage made rides along with the stage that now begins in its place.
  const calls = (st.begin ?? []).filter((a) => a.do === "call");
  if (next && calls.length && !(next.begin ?? []).some((a) => a.do === "call")) next.begin = [...calls.slice(0, 1), ...(next.begin ?? [])];
  if (st.then.length) {
    const prev = q.stages[si - 1];
    // What the dropped stage did when it was done still happens at the same moment: for a stage in the middle,
    // when the stage before it is done; for a first stage (done as the mission was taken), when the new first
    // stage begins, not when it ends (code review 5, e1: a package handed over by "go to the garage" arrived
    // after the stage that delivers it).
    if (prev) prev.then = [...prev.then, ...st.then];
    else if (next) moveFirstDone(st.then, next, q.stages);
  }
  // The stages either side now ask for the same thing twice in a row ("Talk to Pip", "Talk to Pip"): one asks it.
  const prev = q.stages[si - 1];
  if (prev && next && sameAsk(prev, next) && !next.timer && !(next.fail ?? []).length && !(next.begin ?? []).some(world)) {
    prev.then = [...prev.then, ...next.then];
    q.stages.splice(si, 1);
  }
}

/** Two stages asking for the same single act (a talk, a reach): a count to collect or foes to beat twice is meant twice. */
const sameAsk = (a: QuestStage, b: QuestStage) => (a.objective.type === "talk" || a.objective.type === "reach") &&
  a.objective.type === b.objective.type && a.objective.ref === b.objective.ref && a.objective.to === b.objective.to && a.objective.n === b.objective.n;

/* ------------------------------------------------------- sibling activates */

/** A stage line for one sibling: the line's own verb and place, the sibling's name ("Ring the Second Calm Bell at Thunder Peak"). */
function siblingLine(text: string, name: string): string {
  const verb = /^([A-Z][a-z]+)\s/.exec(text)?.[1] ?? "Use";
  const where = /\s((?:at|in|on|inside)\s(?:the\s)?[A-Z].*)$/.exec(text)?.[1] ?? "";
  const thing = /^the\s/i.test(name) ? name.replace(/^The\s/, "the ") : `the ${name}`;
  return clip(`${verb} ${thing}${where ? ` ${where}` : ""}`, 80);
}

/**
 * An `activate` stage with n > 1 whose object has lettered siblings of the same type in the same district
 * (calm_bell_a beside calm_bell_b and calm_bell_c) asks for each sibling once, in order: one stage per sibling,
 * as many as were asked for, exist and fit in the quest. The sim counts uses of the one object named, so a
 * switch "rung three times" passed the stage and the other bells were never needed. A switch with no sibling
 * keeps its count (pull the lever three times). Begin actions, timer and fails stay on the first stage, `then`
 * goes to the last.
 */
export function splitSiblingActivates(quests: Quest[], objects: Objects, fix: Fix): void {
  const siblings = (ref: string): Objects => {
    const one = objects.find((x) => x.id === ref);
    const m = /^(.+)_[a-z0-9]$/.exec(ref);
    if (!one || !m) return [];
    const kin = objects.filter((x) => x.id.startsWith(`${m[1]}_`) && /^[a-z0-9]$/.test(x.id.slice(m[1]!.length + 1)) && x.type === one.type && x.region === one.region);
    return kin.length > 1 ? [...kin].sort((a, b) => (a.id < b.id ? -1 : 1)) : [];
  };
  for (const q of quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const st = q.stages[si]!;
      const o = st.objective;
      if (o.type !== "activate" || o.n <= 1) continue;
      const kin = siblings(o.ref);
      if (!kin.length) continue;
      // The one named first, then its siblings after it in letter order, then those before it.
      const at = kin.findIndex((x) => x.id === o.ref);
      const order = [...kin.slice(at), ...kin.slice(0, at)];
      const room = MAX_STAGES - (q.stages.length - 1);
      const take = order.slice(0, Math.max(1, Math.min(o.n, room)));
      const parts: QuestStage[] = take.map((x, k) => {
        const part: QuestStage = { text: siblingLine(st.text, x.name), objective: { ...o, ref: x.id, n: 1 }, then: k === take.length - 1 ? st.then : [] };
        if (k === 0 && st.begin) part.begin = st.begin;
        if (k === 0 && st.timer !== undefined) part.timer = st.timer;
        if (k === 0 && st.fail) part.fail = st.fail;
        return part;
      });
      q.stages.splice(si, 1, ...parts);
      si += parts.length - 1;
      fix(`mission ${q.id} stage ${si - parts.length + 2}: used ${o.ref} ${o.n} times while its siblings stand beside it; now one stage for each of ${take.map((x) => x.id).join(", ")}`);
    }
  }
}

/* ------------------------------------------------------ route to the giver */

/**
 * A mission whose first stage is a drive to (or reaching) the place where it is offered: the giver's
 * landmark, the giver's district for a reach, or the mission's own place when it has no giver. The player
 * accepted it standing there, so the stage is over before it starts (a timed "Drive to the Signal Tower" from
 * the Signal Tower). Dropped when the mission has other stages; its world actions move on, its call goes.
 * Runs before closeMissions, so a talk with the giver that the drop brings to the front is dropped there too.
 */
export function dropRouteToGiver(quests: Quest[], s: Pick<GameSpec, "npcs" | "regions">, fix: Fix): void {
  const regionOf = (lm: string) => s.regions.find((r) => r.landmarks.some((l) => l.id === lm))?.id ?? "";
  for (const q of quests) {
    const m = q.mission;
    const st = q.stages[0];
    if (!m || !st || q.stages.length < 2) continue;
    const o = st.objective;
    const giver = s.npcs.find((n) => n.id === m.giver);
    const here = giver ? giver.at : m.at;
    const district = giver ? giver.region : regionOf(m.at) || (s.regions.some((r) => r.id === m.at) ? m.at : "");
    const dest = o.type === "drive" ? o.to : o.type === "reach" ? o.ref : "";
    if (!dest) continue;
    const there = (!!here && dest === here) || (o.type === "reach" && !!district && dest === district && s.regions.some((r) => r.id === dest));
    if (!there) continue;
    dropStage(q, 0);
    fix(`mission ${q.id}: its first stage went to ${dest}, where the mission is offered; dropped`);
  }
}

/* ------------------------------------------------------- held collects */

/** Item kinds the player can lose or use up: eaten, drunk, fired, placed, planted, spent. */
const USED_UP = new Set(["consumable", "heal", "food", "seed", "ammo", "block", "material", "currency"]);

/**
 * Whether the player keeps every copy of a starting item until a stage asks for it: nothing hands it in,
 * cooks it, opens a gate with it, tames with it or sells it back, and it is not a kind that gets used up.
 */
function keptForever(spec: GameSpec, item: string): boolean {
  const it = spec.items.find((x) => x.id === item);
  if (!it || USED_UP.has(it.kind)) return false;
  if (spec.quests.some((q) => q.stages.some((st) => st.objective.type === "deliver" && st.objective.ref === item))) return false;
  if ((spec.recipes ?? []).some((r) => r.inputs.some((x) => x.item === item))) return false;
  if ((spec.creatures ?? []).some((c) => c.food === item)) return false;
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((x) => x.gate)];
  return !gates.some((g) => g && (g.kind === "key" || g.kind === "items") && g.ref === item);
}

/**
 * A mission's collect stage that the player meets before it begins: a count of the game's currency (held by
 * the hundred once missions pay; "Find 3 Wool Tufts" in a game paid in Wool Tufts), or of an item the player
 * starts with at least that many of and can never lose. The sim's collect counts what is held, so the stage
 * passed in its first tick. Such a stage is dropped (a currency the stage put down goes with it); a mission
 * that is only that stage becomes a talk with its giver. A count of something the player may have used up
 * stays: telling "picked up since the stage began" from "held" needs a counter in the sim (see the report).
 *
 * Also: a reward that one of the mission's own stages already handed over (the same item, given again on
 * completion) is dropped from the rewards.
 */
export function settleHeldCollects(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const cur = spec.progression.currency;
  const start = new Map<string, number>();
  for (const x of spec.player.items) start.set(x.item, (start.get(x.item) ?? 0) + x.n);
  for (const q of spec.quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const o = q.stages[si]!.objective;
      if (o.type !== "collect" || !o.ref) continue;
      // Only a count the player is sure to hold when the stage begins: the starting amount covers it. "Earn 500
      // coins" in a game that starts with none is a real stage and stays (code review 5, e7); a count the story's
      // pay may or may not have covered by then is left to the playtest, which reports a stage that was already met.
      const money = !!cur && o.ref === cur && (start.get(o.ref) ?? 0) >= Math.max(1, o.n);
      const held = !money && o.ref !== cur && (start.get(o.ref) ?? 0) >= Math.max(1, o.n) && keptForever(spec, o.ref);
      if (!money && !held) continue;
      const why = money ? `the player starts with ${start.get(o.ref)} ${o.ref}, the game's currency` : `the player starts with ${start.get(o.ref)} ${o.ref} and never loses them`;
      if (q.stages.length > 1) {
        dropStage(q, si, (a) => !((a.do === "spawn_item" || a.do === "give_item") && a.ref === o.ref));
        si--;
        fix(`mission ${q.id} stage ${si + 2}: collect ${o.n} ${o.ref} was met before it began (${why}); dropped`);
      } else if (q.mission.giver) {
        const st = q.stages[0]!;
        st.objective = { type: "talk", ref: q.mission.giver, to: "", n: 1 };
        st.begin = (st.begin ?? []).filter((a) => !((a.do === "spawn_item" || a.do === "give_item") && a.ref === o.ref));
        if (!st.begin.length) delete st.begin;
        const name = spec.npcs.find((n) => n.id === q.mission!.giver)?.name ?? q.mission.giver;
        st.text = clip(`Talk to ${name}`, 80);
        fix(`mission ${q.id}: its only stage, collect ${o.n} ${o.ref}, was met before it began (${why}); it is a talk with ${q.mission.giver}`);
      }
    }
    // The same item handed over by a stage and again as the reward: once is what the mission means.
    const given = new Set(q.stages.flatMap((st) => st.then).filter((a) => a.do === "give_item").map((a) => a.ref));
    const n = q.rewards.length;
    q.rewards = q.rewards.filter((a) => a.do !== "give_item" || !given.has(a.ref));
    if (q.rewards.length < n) fix(`mission ${q.id}: a reward its own stage already gave was dropped`);
  }
}
