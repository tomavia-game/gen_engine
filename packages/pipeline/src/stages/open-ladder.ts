/**
 * The repair ladder for open worlds (docs/OPENWORLD.md, "Risks and what to cut";
 * docs/PIPELINE.md). The regional ladder trims, opens gates, rewrites layouts and in
 * the end cuts a game to its spine; none of that helps a mission the bot cannot finish,
 * and the spine of an open world is its districts and story chain. So for open worlds:
 *
 * - A game passes only when every story mission and the finale were played and won on
 *   the final spec, with no blocking error (`openVerdict`). No playtests is never a pass.
 * - Each step acts on what failed, per mission, cheapest first:
 *   1. another world seed (a mission stuck on the generated world's shape);
 *   2. soften the failing stage: no timer, no fail conditions;
 *   3. a simpler objective that keeps the fantasy (a chase, race or escort becomes a
 *      drive to its destination, an escape stage is dropped, counts are halved, a
 *      boss is softened);
 *   4. a side mission or activity that still fails is cut;
 *   5. a story mission from the middle of the chain that still fails is cut and the
 *      chain reconnected around it.
 *   The home district, the districts and the finale are never cut.
 * The steps are pure functions of the spec and the report (tested in open-ladder.test.ts).
 */
import type { GameSpec, Issue, PlaytestResult, Quest, QuestStage, VerifyReport } from "@gen/spec";
import { settleFinale } from "../compile/open/seals";
import { finaleRegion } from "@gen/verify";
import { parseSpec, placeInSentence, plural } from "@gen/spec";
import { pruneDangling } from "../compile/prune";
import { breakStageCycles, breakToolCycles } from "../compile/open/closure";
import { alignToolLadder, minedLine, neededTools, toolLadder } from "../compile/open/tiers";
import { chaseStartPlace, fairChasePlace } from "../compile/open/missions";
import { askForOwnObject } from "../compile/open/met";
import { dropStage, stageRemoved } from "../compile/open/stagedrop";
import { obtainable } from "../compile/open/flesh/settle";
import { settleSources } from "../compile/open/sources";
import { reconcileQuests } from "../text/final";
import { blocking } from "./fixes";
import { raceWords } from "./consistency";
import { plainFinale, quietWorld } from "./open-optional";
import { dropUnreachableEndings } from "../compile/open/endings";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));

/** Keys in openStep's `tried` map for the once-only steps (no quest id has these characters). */
export const QUIET = "~quiet";
/** Key in `tried` counting the story missions cut so far. */
export const CUTS = "~cuts";
export const PLAIN = "~plain";

/** The missions a shipped open world must have been seen to finish: story missions and the finale. */
export function requiredMissions(spec: GameSpec): Quest[] {
  return spec.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale"));
}

/** Missions the playtests finished (a row per mission run; questsDone names the mission). */
export function provenMissions(playtests: readonly PlaytestResult[]): Set<string> {
  const out = new Set<string>();
  for (const p of playtests) if (p.outcome === "won") for (const q of p.questsDone) out.add(q);
  return out;
}

/** Whether an open world may ship: no blocking error and every story mission and the finale won by the bot. */
export function openVerdict(spec: GameSpec, report: VerifyReport): { pass: boolean; played: boolean; unproven: string[] } {
  const proven = provenMissions(report.playtests);
  const required = requiredMissions(spec);
  const unproven = required.filter((q) => !proven.has(q.id)).map((q) => q.id);
  const played = report.playtests.length > 0;
  return { pass: !blocking(report).length && required.length > 0 && !unproven.length, played, unproven };
}

/** A failing mission named by a playtest issue: the quest, and the stage when the issue says. */
export interface MissionFault {
  quest: string;
  stage: number;
  /** The boss the run lost to, when it did. */
  boss: string;
  code: string;
  /**
   * The run got stuck on the way somewhere (no headway, no walkable path, no way out of a building): a
   * navigation problem, not the mission's. Simplifying or cutting the mission does not fix it.
   */
  route: boolean;
}

/** Words of a stuck report that say the bot could not get somewhere (explain.ts and bot.ts in @gen/verify). */
const ROUTE = /no headway|no walkable path|cannot reach|no open way|exit toward|unreachable/;

/**
 * A boss fight lost: by the bot (playtest.open_mission_lost), or by the difficulty's human profile even after its
 * balance (human.boss_hard). Both are softened the same way. NOT here: human.boss_unmeasured, a boss the wall
 * clock cut before it could be fought. It is a warning and never leads to a repair, or what ships would depend on
 * how loaded the machine was (code review 5).
 */
const BOSS_LOST = new Set(["playtest.open_mission_lost", "human.boss_hard"]);

/** Missions the open playtest issues blame (codes playtest.open_mission_*; a lost boss fight names its mission in the message). */
export function missionFaults(spec: GameSpec, report: VerifyReport): MissionFault[] {
  const out: MissionFault[] = [];
  for (const i of blocking(report).concat(report.issues.filter((x) => x.severity === "warn" && x.code.startsWith("playtest.open_mission")))) {
    if (!i.code.startsWith("playtest.open_mission") && !BOSS_LOST.has(i.code)) continue;
    let quest = "";
    let stage = -1;
    let boss = "";
    const m = /^quests\[(\d+)\](?:\.stages\[(\d+)\])?/.exec(i.path);
    if (m) {
      quest = spec.quests[Number(m[1])]?.id ?? "";
      stage = m[2] !== undefined ? Number(m[2]) : -1;
    }
    const b = /^bosses\[(\d+)\]/.exec(i.path);
    if (b) boss = spec.bosses[Number(b[1])]?.id ?? "";
    if (!quest) quest = /\(([a-z0-9_]+), (?:story|side|activity|finale), seed/.exec(i.message)?.[1] ?? "";
    // A human.* boss issue names only the boss: its mission is the one that has it defeated.
    if (!quest && boss) quest = spec.quests.find((q) => q.mission && q.stages.some((x) => x.objective.type === "defeat" && x.objective.ref === boss))?.id ?? "";
    if (stage < 0 && quest) {
      const q = spec.quests.find((x) => x.id === quest);
      const sm = new RegExp(`${quest} stage (\\d+)`).exec(i.message);
      stage = sm ? Number(sm[1]) - 1 : q && boss ? q.stages.findIndex((s) => s.objective.type === "defeat" && s.objective.ref === boss) : -1;
    }
    // Stuck before the mission even began (on the way to its giver): nothing in its stages is at fault.
    const taking = /: take the mission\b/.test(i.message);
    if (taking) stage = -1;
    const route = (i.code === "playtest.open_mission_stuck" && ROUTE.test(i.message)) || taking;
    if (quest && !out.some((f) => f.quest === quest)) out.push({ quest, stage, boss, code: i.code, route });
  }
  return out;
}

export interface OpenStep {
  spec: GameSpec;
  changes: string[];
  /** The step's kind, for the ladder's record. */
  kind: "soften" | "simplify" | "boss" | "cut_side" | "quiet" | "plain" | "cut_story" | "strip" | "open" | "sure" | "home" | "none";
}

/**
 * A step's result, pruned, with the finale rules settled (see settleFinale); `plain` for the steps that open the way.
 * What healing the cuts took away (an ending whose choice went with a cut mission) is added to `changes`, so it
 * reaches the ladder's record and the creator's list of changes like every other cut.
 */
const finish = (spec: GameSpec, plain: boolean, changes: string[]): GameSpec => {
  let s = spec;
  const same = settleSamePlace(s);
  if (same.length) {
    // A race that became a drive stops saying "race" now: the rung may be the ladder's last (open.race_not_raced).
    const rw = raceWords(s);
    s = rw.spec;
    changes.push(...same, ...rw.changes);
  }
  pruneDangling(s, () => {});
  changes.push(...healCuts(s));
  settleFinale(s, { plain });
  return parseSpec(s);
};

/** Where a stage ends: the place its route or walk leads to ("" for a stage with no place of its own). */
function stageEnd(st: QuestStage): string {
  const o = st.objective;
  return o.type === "reach" ? o.ref : ["drive", "race", "chase", "escort", "steal", "tail"].includes(o.type) ? o.to : "";
}

/**
 * The guard after every rung (#269): no rung leaves a stage whose start and end are the same place. A race whose
 * two ends a rung moved to one landmark (the finale coming home moved both to the first giver's place) races "from
 * there to itself", which the static check refuses (open.stage_invalid). Such a stage takes the simpler form a race
 * always falls back to, a drive to its finish with no clock; when the player is already there as it begins (the
 * stage before ended there, or the mission is taken there), there is nothing left to play and it is dropped with
 * `dropStage` (a mission's only stage stays a drive). Stages are settled from the last up so earlier indices hold.
 */
export function settleSamePlace(s: GameSpec): string[] {
  const out: string[] = [];
  for (const q of s.quests) {
    if (!q.mission) continue;
    for (let k = q.stages.length - 1; k >= 0; k--) {
      const st = q.stages[k]!;
      const o = st.objective;
      if (o.type !== "race" || !o.ref || o.ref !== o.to) continue;
      const at = o.to;
      const prev = q.stages[k - 1];
      const there = prev ? stageEnd(prev) === at : missionPlace(s, q) === at;
      if (there && q.stages.length > 1) {
        const notes: string[] = [];
        dropStage(q, k, { rules: s.rules, fix: (m) => notes.push(m.replace(`mission ${q.id}: `, "")) });
        out.push(`mission ${q.id} stage ${k + 1}: the race started and ended at ${at}, where the player already is; dropped${notes.length ? ` (${notes.join("; ")})` : ""}`);
        continue;
      }
      Object.assign(o, { type: "drive", ref: "", to: at, n: 1 });
      st.fail = [];
      delete st.timer;
      st.begin = (st.begin ?? []).filter((a) => a.do === "give_vehicle" || a.do === "call");
      const name = s.regions.flatMap((r) => r.landmarks).find((l) => l.id === at)?.name ?? "";
      if (name) st.text = `Drive to ${placeInSentence(name)}`.slice(0, 80);
      out.push(`mission ${q.id} stage ${k + 1}: the race started and ended at ${at}; it is a drive to ${at}`);
    }
  }
  return out;
}

/**
 * What a cut story mission leaves behind that the static checks reject (open.story_act, life.ref: both were
 * left by the sure path on both reference games, so that last resort could not pass): an act with no story
 * mission goes and the acts after it move up, a companion who waited for a cut mission can be asked along
 * from the start, and an ending whose choice a cut mission held is dropped.
 */
function healCuts(s: GameSpec): string[] {
  const life = s.open?.life;
  for (const c of life?.companions ?? []) if (c.after && !s.quests.some((q) => q.id === c.after)) c.after = "";
  // An ending whose choice was in a cut mission can no longer show (open.ending_unreachable, issue #40).
  const out = dropUnreachableEndings(s);
  const acts = s.open?.story?.acts;
  if (!acts?.length) return out;
  const main = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";
  for (let n = acts.length; n >= 1; n--) {
    if (acts.length <= 1 || s.quests.some((q) => main(q) && q.mission!.act === n)) continue;
    acts.splice(n - 1, 1);
    for (const q of s.quests) {
      const m = q.mission;
      if (m?.act === undefined) continue;
      if (m.act > n) m.act--;
      else if (m.act === n) m.act = Math.min(n, acts.length);
    }
  }
  return out;
}

/** Is a landmark or region id somewhere in an open district (route objectives must end there)? */
function inOpen(spec: GameSpec, id: string): boolean {
  if (!id) return false;
  const r = spec.regions.find((x) => x.id === id || x.landmarks.some((l) => l.id === id));
  return !!r && r.layout === "top_open";
}

/** Step 2: the stage without its timer and fail conditions. */
function soften(st: QuestStage): string | null {
  if (!st.timer && !(st.fail ?? []).length) return null;
  delete st.timer;
  st.fail = [];
  return "no timer and no fail conditions";
}

/**
 * Step 1 for a chase that failed: the chase as written, made fair. The target starts a district away from where
 * the chase ends and from where the mission is taken (compile's rule, for a stage the model placed), and a
 * player whose own ride is slower than the target is handed the fastest vehicle anyone may drive (no siren) at
 * the mission's place. Only then softened, and only then a drive: the creator asked for a chase.
 */
function fairChase(spec: GameSpec, q: Quest, k: number): string | null {
  const st = q.stages[k]!;
  const o = st.objective;
  if (o.type !== "chase") return null;
  const done: string[] = [];
  const begin = st.begin ?? [];
  const sp = begin.find((a) => (a.do === "spawn_vehicle" || a.do === "spawn_enemy") && a.ref === o.ref);
  const home = spec.open?.home ?? "";
  if (sp && !fairChasePlace(spec, home, q, sp.at, o.to)) {
    const at = chaseStartPlace(spec, home, q, o.to);
    if (at) {
      sp.at = at;
      done.push(`the target starts at ${at}`);
    }
  }
  const target = spec.vehicles?.find((v) => v.id === o.ref);
  const own = spec.vehicles?.find((v) => v.id === spec.open?.startVehicle);
  const fastest = [...(spec.vehicles ?? [])].filter((v) => !v.siren && v.kind !== "boat" && v.id !== o.ref).sort((a, b) => b.speed - a.speed)[0];
  const at = missionPlace(spec, q);
  if (target && fastest && (!own || own.speed < target.speed) && fastest.speed > (own?.speed ?? 0) && !begin.some((a) => a.do === "give_vehicle") && at && inOpen(spec, at)) {
    st.begin = [...(st.begin ?? []), { do: "give_vehicle", ref: fastest.id, n: 0, at, text: "" }];
    done.push(`the stage gives ${fastest.id} at ${at}`);
  }
  return done.length ? `chase made fair: ${done.join("; ")}` : null;
}

/** Is the item only caught (a fish) or grown (a crop), so the bot may find no shore or garden for it? */
function caughtOnly(spec: GameSpec, item: string): boolean {
  const fish = (spec.creatures ?? []).some((c) => c.kind === "fish" && c.drops.some((d) => d.item === item));
  const crop = (spec.blocks ?? []).some((b) => b.kind === "crop" && b.drops.some((d) => d.item === item));
  return (fish || crop) && !obtainable(spec, true).has(item);
}

/** Where a mission's things are put down: its giver's spot, else its place, else home. */
function missionPlace(spec: GameSpec, q: Quest): string {
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
  return giver?.at || q.mission?.at || spec.open?.home || "";
}

/** Step 3: a simpler objective that keeps the stage's fantasy, or null when there is none. A boss is softened only after a lost fight. */
function simplify(spec: GameSpec, q: Quest, k: number, lost = true): string | null {
  const st = q.stages[k]!;
  const o = st.objective;
  // A catch or a crop the bot could not get: the stage puts it down where the mission is given (its line then says
  // to find it there, and the creator is told). Fishing still works for a player who prefers it.
  if ((o.type === "collect" || o.type === "deliver") && caughtOnly(spec, o.ref) && !(st.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === o.ref)) {
    const at = missionPlace(spec, q);
    if (at && inOpen(spec, at)) {
      st.begin = [...(st.begin ?? []), { do: "spawn_item", ref: o.ref, n: Math.max(1, o.n), at, text: "" }];
      return `${o.ref} is only caught or grown; the stage puts ${Math.max(1, o.n)} down at ${at}`;
    }
  }
  switch (o.type) {
    case "chase":
    case "race":
    case "escort":
    case "steal": {
      const to = inOpen(spec, o.to) ? o.to : "";
      if (!to) break;
      const was = o.type;
      Object.assign(o, { type: "drive", ref: "", to, n: 1 });
      st.fail = [];
      delete st.timer;
      st.begin = (st.begin ?? []).filter((a) => a.do === "give_vehicle");
      return `${was} became a drive to ${to}`;
    }
    case "tail": {
      // Following someone unseen is the hardest stage to prove: the mission keeps where it led, as a plain walk there.
      const to = inOpen(spec, o.to) ? o.to : "";
      if (!to) break;
      Object.assign(o, { type: "reach", ref: to, to: "", n: 1 });
      st.fail = [];
      delete st.timer;
      st.begin = (st.begin ?? []).filter((a) => a.do !== "spawn_vehicle");
      return `tail became a walk to ${to}`;
    }
    case "job":
    case "buy": {
      // The side job or the purchase becomes a visit to its place; a place to buy is handed over there.
      const at = o.type === "job" ? spec.jobs?.find((j) => j.id === o.ref)?.at : spec.properties?.find((x) => x.id === o.ref)?.at;
      if (!at || !inOpen(spec, at)) break;
      const was = o.type;
      if (was === "buy") st.then = [...(st.then ?? []), { do: "give_property", ref: o.ref, n: 0, at: "", text: "" }];
      Object.assign(o, { type: "reach", ref: at, to: "", n: 1 });
      st.fail = [];
      delete st.timer;
      return was === "buy" ? `buy became a visit to ${at}; the place is handed over` : `job became a visit to ${at}`;
    }
    case "deliver": {
      // Fewer first. Then handing it over becomes a talk with the person it was for: the story keeps its
      // meeting, and an item no player can be shown to hold by then (the first mission asking for money the
      // story has not paid yet) no longer blocks it.
      if (o.n > 1) {
        const was = o.n;
        o.n = Math.max(1, Math.floor(o.n / 2));
        return `deliver ${o.ref} ${was} -> ${o.n}`;
      }
      const to = o.to;
      if (!spec.npcs.some((n) => n.id === to)) break;
      Object.assign(o, { type: "talk", ref: to, to: "", n: 1 });
      st.fail = [];
      delete st.timer;
      return `deliver became a talk with ${to}`;
    }
    case "tame":
    case "discover":
      if (o.n > 1) {
        const was = o.n;
        o.n = Math.max(1, Math.floor(o.n / 2));
        return `${o.type} ${o.ref} ${was} -> ${o.n}`;
      }
      // One thing to find and the playtest still cannot (#290: a hidden stash the player could not get to). A
      // mission with other steps loses the step (below). A mission that is only this step keeps its place in the
      // story as a talk with its giver, as a stage that could not be played does (dropUnplayed): cutting the
      // mission would cost the chain a mission for one step.
      if (o.type === "discover" && q.stages.length < 2) {
        const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
        if (giver) {
          const what = `discover ${o.ref || "place"}`;
          st.objective = { type: "talk", ref: giver.id, to: "", n: 1 };
          st.text = `Talk to ${giver.name}`.slice(0, 80);
          delete st.timer;
          delete st.fail;
          return `${what}: its only stage could not be finished by the playtest; it is a talk with ${giver.id}`;
        }
      }
      break;
    case "escape":
      if (q.stages.length > 1) {
        keepWayOpeners(spec, st.then ?? [], q.stages[k === 0 ? 1 : k - 1]!);
        q.stages.splice(k, 1);
        stageRemoved(spec.rules, q.id, k, "before");
        return "escape stage dropped";
      }
      break;
    case "gather":
    case "craft":
    case "build":
    case "destroy":
    case "collect":
      if (o.n > 1) {
        const n = Math.max(1, Math.floor(o.n / 2));
        const was = o.n;
        o.n = n;
        return `${o.type} ${o.ref} ${was} -> ${n}`;
      }
      break;
    case "defeat":
      if (!lost && spec.bosses.some((b) => b.id === o.ref)) return null;
      if (spec.bosses.some((b) => b.id === o.ref)) {
        const b = spec.bosses.find((x) => x.id === o.ref)!;
        if (b.toughness > 1 || b.phases.some((p) => p.attacks.some((a) => a.power > 1))) {
          if (b.toughness > 1) b.toughness--;
          for (const p of b.phases) for (const a of p.attacks) a.power = Math.max(1, a.power - 1);
          return `boss ${b.id} softened (toughness ${b.toughness}, attacks one tier weaker)`;
        }
      }
      break;
    default:
      break;
  }
  // Nothing simpler of the same kind: a stage whose result nothing later needs is dropped (the mission keeps
  // its other stages). Collect and talk stay, and so does a hand-over to something that is not a person: later
  // stages and the story hang on them.
  if (q.stages.length > 1 && DROPPABLE.has(o.type) && !(PRODUCES.has(o.type) && usedLater(spec, o.ref))) {
    keepWayOpeners(spec, st.then ?? [], q.stages[k === 0 ? 1 : k - 1]!);
    q.stages.splice(k, 1);
    stageRemoved(spec.rules, q.id, k, "before");
    return `${o.type} stage dropped`;
  }
  return null;
}

/** Flags and items gates ask for (district crossings, doors, portals). */
function gateRefs(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  for (const g of [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)]) if (g?.ref) out.add(g.ref);
  return out;
}

/** Actions that open a way: set a flag or give an item some gate asks for. */
function opensWay(spec: GameSpec, a: QuestStage["then"][number]): boolean {
  return (a.do === "set_flag" || a.do === "give_item") && gateRefs(spec).has(a.ref);
}

/** A stage being dropped hands the actions that open a way (a flag a district crossing needs) to a stage that stays. */
function keepWayOpeners(spec: GameSpec, actions: QuestStage["then"], to: QuestStage): void {
  for (const a of actions) if (opensWay(spec, a)) to.then = [...(to.then ?? []), a];
}

/** Objectives whose result is an item the player keeps: dropped only when nothing else asks for that item. */
const PRODUCES = new Set(["gather", "craft"]);

/** Is an item asked for by a gate, a door, a recipe or any stage? */
function usedLater(spec: GameSpec, item: string): boolean {
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)];
  if (gates.some((g) => g && g.ref === item)) return true;
  if ((spec.recipes ?? []).some((r) => r.inputs.some((i) => i.item === item))) return true;
  return spec.quests.some((q) => q.stages.some((st) => st.objective.type !== "gather" && st.objective.type !== "craft" && st.objective.ref === item));
}

const DROPPABLE = new Set(["escape", "build", "gather", "craft", "reach", "drive", "destroy", "chase", "race", "escort", "steal", "tail", "tame", "discover", "job", "buy"]);

/**
 * Stages the open playtest saw pass in the moment they began (`playtest.open_stage_unplayed`: a talk with the
 * giver the player just took the mission from, a place the mission was already at) are dropped with
 * `dropStage` (compile/open/stagedrop.ts): what the stage did happens when it happened before. Its begin
 * actions ran as it began, which is when the stage after it begins: they become that stage's begin actions,
 * so what they spawn is owned by a stage that is active when it appears (code review 5, e10; moved to the
 * stage before's completion they spawned things no stage owned). Its completion actions go to the stage
 * before (for a first stage, to the new first stage's begin). Rules on the quest's stage numbers follow (e9).
 *
 * A mission whose only stage passed at once (code review 5, e2) keeps its place in the chain and its rewards:
 * the stage becomes a talk with its giver (as `settleHeldCollects` does in compile), which asks for a
 * conversation after the mission began, so it is played. Cutting the mission instead would cost the story a
 * mission, which the ladder does only as a later rung. A mission with no giver, or whose only stage is
 * already that talk, is left as it is and named in the returned changes. Paths index the spec the report
 * was made for, which `s` still is: stages are dropped from the last up, so earlier paths stay right.
 */
export function dropUnplayed(s: GameSpec, report: VerifyReport): string[] {
  const out: string[] = [];
  const hits: { qi: number; k: number }[] = [];
  for (const i of report.issues) {
    // Only while the code is an error. As a warning such a stage ships as it is: dropping it as a rider of
    // another repair changed missions nobody asked to change (a stored game's finale ended up plain).
    if (i.code !== "playtest.open_stage_unplayed" || i.severity !== "error") continue;
    const m = /^quests\[(\d+)\]\.stages\[(\d+)\]/.exec(i.path);
    if (m && !hits.some((h) => h.qi === Number(m[1]) && h.k === Number(m[2]))) hits.push({ qi: Number(m[1]), k: Number(m[2]) });
  }
  hits.sort((a, b) => a.qi - b.qi || b.k - a.k);
  for (const { qi, k } of hits) {
    const q = s.quests[qi];
    const st = q?.stages[k];
    if (!q?.mission || !st) continue;
    const what = `${st.objective.type}${st.objective.ref ? ` ${st.objective.ref}` : ""}`;
    if (q.mission.kind === "finale" && k === q.stages.length - 1) {
      const own = askForOwnObject(s, q, k);
      if (own) {
        out.push(`mission ${q.id} stage ${k + 1}: ${what} passed in the moment it began; it asks for ${own}, put there for it`);
        continue;
      }
    }
    if (q.stages.length < 2) {
      const giver = s.npcs.find((n) => n.id === q.mission!.giver);
      if (!giver || (st.objective.type === "talk" && st.objective.ref === giver.id)) {
        out.push(`mission ${q.id}: its only stage, ${what}, passed in the moment it began; left as it is (no other stage to give the mission)`);
        continue;
      }
      st.objective = { type: "talk", ref: giver.id, to: "", n: 1 };
      st.text = `Talk to ${giver.name}`.slice(0, 80);
      delete st.timer;
      delete st.fail;
      out.push(`mission ${q.id}: its only stage, ${what}, passed in the moment it began; it is a talk with ${giver.id}`);
      continue;
    }
    // One line per stage for the creator's list of changes; what went with the stage, and the rules renumbered, ride in it.
    const notes: string[] = [];
    dropStage(q, k, { rules: s.rules, fix: (m) => notes.push(m.replace(`mission ${q.id}: `, "")) });
    out.push(`mission ${q.id} stage ${k + 1}: ${what} passed in the moment it began; dropped${notes.length ? ` (${notes.join("; ")})` : ""}`);
  }
  return out;
}

/**
 * Races the playtest finished within seconds of their start (`playtest.open_race_short`, #248: start and finish
 * a few tiles apart, or a finish the roads do not reach). There is no race to keep: the stage becomes a plain
 * drive to its finish, with no clock (the simpler form a race always falls back to), and its line says so. A
 * drive that then passes at once is an unplayed stage, which the next run reports and `dropUnplayed` drops.
 * A race with no finish on the open map is dropped like an unplayed stage (its only-stage form is a talk).
 */
export function settleShortRaces(s: GameSpec, report: VerifyReport): string[] {
  const out: string[] = [];
  const drop: Issue[] = [];
  for (const i of report.issues) {
    if (i.code !== "playtest.open_race_short" || i.severity !== "error") continue;
    const m = /^quests\[(\d+)\]\.stages\[(\d+)\]/.exec(i.path);
    const q = m ? s.quests[Number(m[1])] : undefined;
    const st = q?.stages[Number(m?.[2])];
    if (!q?.mission || !st || st.objective.type !== "race") continue;
    const to = st.objective.to;
    if (to && inOpen(s, to)) {
      Object.assign(st.objective, { type: "drive", ref: "", to, n: 1 });
      st.fail = [];
      delete st.timer;
      st.begin = (st.begin ?? []).filter((a) => a.do === "give_vehicle" || a.do === "call");
      const name = s.regions.flatMap((r) => r.landmarks).find((l) => l.id === to)?.name ?? "";
      if (name) st.text = `Drive to ${placeInSentence(name)}`.slice(0, 80);
      out.push(`mission ${q.id} stage ${Number(m![2]) + 1}: the race was over within seconds of its start; it is a drive to ${to}`);
    } else drop.push({ ...i, code: "playtest.open_stage_unplayed" });
  }
  if (drop.length) out.push(...dropUnplayed(s, { ...report, issues: drop }));
  return out;
}

/** Step 5: cut a story mission from the chain; the missions that required it require what it required. */
function cutStory(spec: GameSpec, q: Quest): boolean {
  const req = q.mission!.requires.filter((g) => g.kind === "quest");
  // What it hands out that opens a way (a flag a district crossing needs) moves to the missions before it.
  const openers = [...q.rewards, ...q.stages.flatMap((s) => s.then ?? [])].filter((a) => opensWay(spec, a));
  if (openers.length && !req.length) return false;
  for (const r of req) {
    const pre = spec.quests.find((x) => x.id === r.ref);
    if (pre) pre.rewards = [...pre.rewards, ...openers.filter((a) => !pre.rewards.some((b) => b.do === a.do && b.ref === a.ref))];
  }
  for (const other of spec.quests) {
    if (!other.mission) continue;
    const had = other.mission.requires.some((g) => g.kind === "quest" && g.ref === q.id);
    if (!had) continue;
    other.mission.requires = [...other.mission.requires.filter((g) => !(g.kind === "quest" && g.ref === q.id)), ...req.filter((g) => !other.mission!.requires.some((x) => x.ref === g.ref))];
  }
  spec.quests = spec.quests.filter((x) => x.id !== q.id);
  return true;
}

/**
 * The next step for the failing missions of a report. `tried` counts, per mission, the
 * steps already taken (so each step escalates). Returns kind "none" when nothing is left.
 */
export function openStep(spec: GameSpec, report: VerifyReport, tried: Map<string, number>): OpenStep {
  const s = clone(spec);
  const changes: string[] = [];
  let kind: OpenStep["kind"] = "none";
  const set = (k: OpenStep["kind"]) => {
    const order = ["none", "soften", "simplify", "boss", "cut_side", "quiet", "plain", "cut_story"];
    if (order.indexOf(k) > order.indexOf(kind)) kind = k;
  };
  // Stages the player never got to play (they passed in the moment they began): dropped first, at no cost.
  const before = new Map(s.quests.map((q) => [q.id, q.stages.length]));
  const dropped = dropUnplayed(s, report);
  if (dropped.length) changes.push(...dropped), set("simplify");
  const raced = settleShortRaces(s, report);
  if (raced.length) changes.push(...raced), set("simplify");
  // A mission that lost a stage here is played again before anything else is changed in it: the report's
  // stage numbers no longer match its stages.
  const faults = missionFaults(s, report).filter((f) => s.quests.find((q) => q.id === f.quest)?.stages.length === before.get(f.quest));
  // A story mission the plan never reached (the static solver gave no plan, or the budget ran out) has no fault row:
  // unproven missions with no run are left to the seed and model rungs.
  for (const f of faults) {
    const q = s.quests.find((x) => x.id === f.quest);
    if (!q?.mission) continue;
    const level = tried.get(q.id) ?? 0;
    const kindM = q.mission.kind;
    // A navigation fault with no stage (on the way to the giver) has no stage to change.
    if (f.route && f.stage < 0) {
      tried.set(q.id, (tried.get(q.id) ?? 0) + 1);
      continue;
    }
    const k = f.stage >= 0 && f.stage < q.stages.length ? f.stage : Math.max(0, q.stages.findIndex((x) => x.timer || (x.fail ?? []).length));
    const st = q.stages[k];
    let done = "";
    // Escalate: soften, then simplify (twice at most), then cut what may be cut. A chase is first made fair as
    // written (fairChase), one rung before the others.
    const chase = st?.objective.type === "chase" ? 1 : 0;
    if (chase && level <= 0 && st) {
      const r = fairChase(s, q, k);
      if (r) (done = `mission ${q.id} stage ${k + 1}: ${r}`), set("soften");
    }
    if (!done && level <= chase && st) {
      const r = soften(st);
      if (r) (done = `mission ${q.id} stage ${k + 1}: ${r}`), set("soften");
    }
    if (!done && level <= 2 + chase && st) {
      const r = simplify(s, q, k, BOSS_LOST.has(f.code));
      if (r) (done = `mission ${q.id} stage ${k + 1}: ${r}`), set(st.objective.type === "defeat" ? "boss" : "simplify");
    }
    if (!done && (kindM === "side" || kindM === "activity")) {
      s.quests = s.quests.filter((x) => x.id !== q.id);
      done = `side ${kindM === "activity" ? "activity" : "mission"} ${q.id} cut`;
      set("cut_side");
    }
    // The optional systems that make the world busy go, once: before the finale is rewritten, or when a second
    // story mission is about to be cut. One failing mission is cut on its own, so a single hard mission does not
    // cost the whole game its street events and companions.
    if (!done && (kindM === "finale" || (kindM === "story" && (tried.get(CUTS) ?? 0) >= 1)) && !f.route && !tried.has(QUIET)) {
      tried.set(QUIET, 1);
      const qw = quietWorld(s);
      if (qw.changes.length) {
        Object.assign(s, qw.spec);
        done = `for mission ${q.id}: ${qw.changes.join("; ")}`;
        set("quiet");
      }
    }
    // The finale is never cut: it becomes "go to the boss's place, defeat the boss", once.
    if (!done && kindM === "finale" && !f.route && !tried.has(PLAIN)) {
      tried.set(PLAIN, 1);
      const pf = plainFinale(s);
      if (pf.changes.length) {
        Object.assign(s, pf.spec);
        done = pf.changes.join("; ");
        set("plain");
      }
    }
    // A mission stuck on the way somewhere is a navigation problem: cutting it from the chain does not fix that.
    if (!done && kindM === "story" && !f.route) {
      const story = s.quests.filter((x) => x.mission?.kind === "story");
      // Never the first mission (it starts the chain from the home district) and never the finale.
      if (story.length > 1 && story[0]!.id !== q.id && cutStory(s, q)) {
        done = `story mission ${q.id} cut; the chain goes around it`;
        tried.set(CUTS, (tried.get(CUTS) ?? 0) + 1);
        set("cut_story");
      }
    }
    if (done) {
      changes.push(done);
      tried.set(q.id, level + 1);
    } else tried.set(q.id, level + 1);
  }
  if (!changes.length) return { spec, changes, kind: "none" };
  // The text of a changed mission follows its stages (a stealth escort softened says nothing of being seen).
  reconcileQuests(s, spec);
  return { spec: finish(s, false, changes), changes, kind };
}

/** Issues saying a playtest got stuck on the world's shape, or the world lost the islands the brief chose (a seed may help). */
export function stuckOnWorld(report: VerifyReport): boolean {
  return blocking(report).some((i: Issue) => /^(playtest\.open_mission_(stuck|timeout)|open\.islands_joined)$/.test(i.code));
}

/* ------------------------------------------------- gated ways and the sure path */

/** The region a mission fault points at: its stage's objective place, else its giver's district. */
function faultRegion(spec: GameSpec, f: MissionFault): string {
  const q = spec.quests.find((x) => x.id === f.quest);
  if (!q) return "";
  const regionOf = (id: string): string => {
    if (!id) return "";
    if (spec.regions.some((r) => r.id === id)) return id;
    const lm = spec.regions.find((r) => r.landmarks.some((l) => l.id === id));
    if (lm) return lm.id;
    const npc = spec.npcs.find((n) => n.id === id);
    if (npc) return npc.region;
    const boss = spec.regions.find((r) => r.boss === id);
    if (boss) return boss.id;
    const en = spec.regions.find((r) => r.enemies.some((e) => e.enemy === id));
    if (en) return en.id;
    return spec.objects.find((o) => o.id === id)?.region ?? "";
  };
  const st = f.stage >= 0 ? q.stages[f.stage] : undefined;
  if (st) return regionOf(st.objective.to) || regionOf(st.objective.ref);
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
  return giver?.region ?? regionOf(q.mission?.at ?? "");
}

/** Connections on the shortest region path from the start to `target`, gates ignored. */
function wayTo(spec: GameSpec, target: string): { from: string; to: string }[] {
  const prev = new Map<string, string>([[spec.start, ""]]);
  const queue = [spec.start];
  while (queue.length) {
    const r = queue.shift()!;
    if (r === target) break;
    for (const c of spec.regions.find((x) => x.id === r)?.connections ?? []) if (!prev.has(c.to)) prev.set(c.to, r), queue.push(c.to);
  }
  if (!prev.has(target)) return [];
  const out: { from: string; to: string }[] = [];
  for (let r = target; prev.get(r); r = prev.get(r)!) out.push({ from: prev.get(r)!, to: r });
  return out.reverse();
}

/** Is this gate the finale's plain seal: a quest gate, on a way into the region the finale ends in, on a mission the finale requires? */
function plainSeal(s: GameSpec, from: string, to: string, g: { kind: string; ref: string }): boolean {
  if (g.kind !== "quest") return false;
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  const region = finaleRegion(s);
  if (!finale || !region || (to !== region && from !== region)) return false;
  return finale.mission!.requires.some((r) => r.kind === "quest" && r.ref === g.ref);
}

/** Drop the gates on these connections (both directions) and the door objects carrying the same gate; the changes made. */
function openWays(s: GameSpec, ways: { from: string; to: string }[]): string[] {
  const changes: string[] = [];
  for (const w of ways) {
    for (const [a, b] of [[w.from, w.to], [w.to, w.from]] as const) {
      const c = s.regions.find((r) => r.id === a)?.connections.find((x) => x.to === b);
      if (!c?.gate) continue;
      const g = c.gate;
      // The finale's seal in its plain form (a quest gate on a mission the finale requires) is open whenever the
      // finale is offered: it bars nothing, so it is not a gate to open. Counting it made this step "open" the
      // same way again and again after settleFinale put the seal back (a stored game: eleven steps, no change).
      if (plainSeal(s, a, b, g)) continue;
      delete c.gate;
      // Door objects in either region holding the same gate would still bar the way.
      for (const o of s.objects) if (o.gate && o.gate.kind === g.kind && o.gate.ref === g.ref && (o.region === a || o.region === b)) delete o.gate;
      changes.push(`the way from ${a} to ${b} is open (no ${g.kind} gate ${g.ref})`);
    }
  }
  return changes;
}

/**
 * The open-world counterpart of the regional `open` step: missions stuck on the way to a district behind a
 * gated connection (a navigation fault another seed did not cure) get every gate on the way there opened. No
 * mission is cut and no boss softened; the districts stay (an opened gate builds no seal).
 */
export function openWayStep(spec: GameSpec, report: VerifyReport): OpenStep {
  const s = clone(spec);
  const changes: string[] = [];
  for (const f of missionFaults(s, report)) {
    if (!f.route) continue;
    const target = faultRegion(s, f);
    if (target) changes.push(...openWays(s, wayTo(s, target)));
  }
  if (!changes.length) return { spec, changes, kind: "none" };
  const out = [...new Set(changes)];
  return { spec: finish(s, true, out), changes: out, kind: "open" };
}

/**
 * The sure path, when the steps have run out: keep every district, the home, the first story mission and the
 * finale; open every gate on the way to the finale; cut every story mission in between that is still unproven,
 * the chain reconnected around it. The job fails only when this fails too.
 */
/**
 * Blocking static errors that point into a mission's stage, one of its fail conditions or a recipe input: remove
 * what they point at, so a mission the bot won is not cut for a line that cannot happen. A fail condition goes; a
 * stage goes when its mission has others (a mission's only stage stays, and the mission is cut if unproven); a
 * recipe input goes when the recipe has others. Returns the changes made.
 */
export function stripStatic(s: GameSpec, report: VerifyReport): string[] {
  const changes: string[] = [];
  const fails: [number, number, number][] = [];
  const stages: [number, number][] = [];
  const inputs: [number, number][] = [];
  for (const i of blocking(report)) {
    if (i.code.startsWith("playtest.") || i.code.startsWith("world.")) continue;
    const f = /^quests\[(\d+)\]\.stages\[(\d+)\]\.fail\[(\d+)\]/.exec(i.path);
    if (f) {
      fails.push([Number(f[1]), Number(f[2]), Number(f[3])]);
      continue;
    }
    const st = /^quests\[(\d+)\]\.stages\[(\d+)\]/.exec(i.path);
    if (st) {
      stages.push([Number(st[1]), Number(st[2])]);
      continue;
    }
    const r = /^recipes\[(\d+)\]\.inputs\[(\d+)\]/.exec(i.path);
    if (r) inputs.push([Number(r[1]), Number(r[2])]);
  }
  // A requirement loop or an unreachable win that survived compile may be a tool chain that needs what only it can
  // mine. The tool ladder is kept whenever it can be (issue #34: an ice-shelf game lost every tier here to a win
  // that a stray win action made unreachable, which flattening did not even cure):
  // 1. break the first rung's cycle as compile does, then mend the ladder rung by rung (a block one tier lower, or
  //    growing in front of the seal it sits behind);
  // 2. a needed tool still out of reach: the blocks its chain lacks are mined by hand;
  // 3. the ladder is whole: only a block the message names goes one tier lower; nothing names one, tiers stay.
  const loops = blocking(report).filter((i) => i.code === "progress.circular" || i.code === "win.unreachable");
  if (loops.length && s.blocks?.length) {
    const code = loops[0]!.code;
    const c = [...breakToolCycles(s), ...alignToolLadder(s, code), ...breakStageCycles(s)];
    changes.push(...c);
    const natural = s.blocks.filter((b) => ["tree", "plant", "rock", "ore", "soil"].includes(b.kind) && (b.tier ?? 0) > 0);
    const need = neededTools(s);
    const stuck = toolLadder(s).gaps.filter((g) => need.has(g.tool.id)).flatMap((g) => g.lacks);
    if (stuck.length) {
      for (const b of natural.filter((x) => x.drops.some((d) => stuck.includes(d.item)))) {
        changes.push(`${minedLine(b.id, b.tier, 0)}: ${code}`);
        b.tier = 0;
      }
    } else if (!c.length) {
      for (const b of natural.filter((x) => loops.some((i) => new RegExp(`\\b${x.id}\\b`).test(i.message)))) {
        changes.push(`${minedLine(b.id, b.tier, b.tier - 1)}: ${code}`);
        b.tier--;
      }
    }
  }
  // Highest index first within each list, so earlier indices stay valid.
  const desc = <T extends number[]>(a: T, b: T) => b.reduce((acc, _, k) => acc || b[k]! - a[k]!, 0);
  for (const [qi, si, fi] of [...new Map(fails.map((x) => [x.join(), x])).values()].sort(desc)) {
    const st = s.quests[qi]?.stages[si];
    const f = st?.fail?.[fi];
    if (!st || !f) continue;
    st.fail!.splice(fi, 1);
    if (!st.fail!.length) delete st.fail;
    changes.push(`mission ${s.quests[qi]!.id} stage ${si + 1}: fail condition ${f.kind}${f.ref ? ` ${f.ref}` : ""} dropped`);
  }
  for (const [qi, si] of [...new Map(stages.map((x) => [x.join(), x])).values()].sort(desc)) {
    const q = s.quests[qi];
    if (!q?.mission || !q.stages[si] || q.stages.length < 2) continue;
    // The finale's last fight is its point (the boss): never dropped here. A last talk or walk can go.
    if (q.mission.kind === "finale" && si === q.stages.length - 1 && q.stages[si]!.objective.type === "defeat") continue;
    const o = q.stages[si]!.objective;
    q.stages.splice(si, 1);
    changes.push(...stageRemoved(s.rules, q.id, si, "before"));
    changes.push(`mission ${q.id} stage ${si + 1} (${o.type} ${o.ref}) dropped: it could not be played as written`);
  }
  for (const [ri, ii] of [...new Map(inputs.map((x) => [x.join(), x])).values()].sort(desc)) {
    const r = s.recipes?.[ri];
    if (!r || r.inputs.length < 2 || !r.inputs[ii]) continue;
    const it = r.inputs.splice(ii, 1)[0]!;
    changes.push(`recipe ${r.id}: input ${it.item} dropped`);
  }
  return changes;
}

/** The strip rung: what blocking static errors point at in mission stages, fail conditions and recipe inputs, removed on a copy. */
export function stripStep(spec: GameSpec, report: VerifyReport): OpenStep {
  const s = clone(spec);
  const changes = stripStatic(s, report);
  if (!changes.length) return { spec, changes, kind: "none" };
  return { spec: finish(s, false, changes), changes, kind: "strip" };
}

/** Does a blocking static error (not a playtest's) point into the finale's stages? Stripping never drops its last fight. */
export function finaleBlocked(spec: GameSpec, report: VerifyReport): boolean {
  const fi = spec.quests.findIndex((q) => q.mission?.kind === "finale");
  if (fi < 0) return false;
  return blocking(report).some((i) => !i.code.startsWith("playtest.") && i.path.startsWith(`quests[${fi}].stages`));
}

export function surePath(spec: GameSpec, report: VerifyReport): OpenStep {
  const s = clone(spec);
  const changes: string[] = [];
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  if (!finale) return { spec, changes, kind: "none" };
  const fin = faultRegion(s, { quest: finale.id, stage: Math.max(0, finale.stages.length - 1), boss: "", code: "", route: false });
  changes.push(...openWays(s, wayTo(s, fin || s.start)));
  // A boss fight the bot lost (after auto-balance) is softened one tier, as the boss rung does: the sure path
  // is often reached with no time left for the per-mission rungs.
  for (const f of missionFaults(s, report)) {
    if (!BOSS_LOST.has(f.code)) continue;
    const ob = s.quests.find((q) => q.id === f.quest)?.stages[f.stage]?.objective;
    const ref = f.boss || (ob?.type === "defeat" ? ob.ref : "");
    const b = s.bosses.find((x) => x.id === ref);
    if (!b || (b.toughness <= 1 && !b.phases.some((p) => p.attacks.some((a) => a.power > 1)))) continue;
    if (b.toughness > 1) b.toughness--;
    for (const p of b.phases) for (const a of p.attacks) a.power = Math.max(1, a.power - 1);
    changes.push(`boss ${b.id} softened (toughness ${b.toughness}, attacks one tier weaker)`);
  }
  changes.push(...stripStatic(s, report));
  const proven = provenMissions(report.playtests);
  const story = s.quests.filter((q) => q.mission?.kind === "story");
  for (const q of story.slice(1)) {
    if (proven.has(q.id)) continue;
    if (cutStory(s, q)) changes.push(`story mission ${q.id} cut; the chain goes around it`);
  }
  if (!changes.length) return { spec, changes, kind: "none" };
  return { spec: finish(s, true, changes), changes, kind: "sure" };
}

/** Is the finale still unproven because the bot could not get somewhere (to its giver, to its fight)? */
export function finaleStuckOnWay(spec: GameSpec, report: VerifyReport): boolean {
  const fin = spec.quests.find((q) => q.mission?.kind === "finale");
  if (!fin || provenMissions(report.playtests).has(fin.id)) return false;
  return missionFaults(spec, report).some((f) => f.quest === fin.id && f.route);
}

/**
 * The last rung, after the sure path: the finale comes home. When the finale is still unproven on a navigation
 * fault, it is offered by the first story mission's giver (whom the bot has reached) at that giver's place, the
 * finale's own region (an arena or dungeon) is entered from the start district instead (ungated), and a finale
 * target at a place in a far open district moves to a landmark of the start district. With a fault at a door,
 * the giver's place loses its interior. Districts, missions and the boss stay; nothing is cut. The pipeline
 * plays the result with `finaleFromHome`, so a finale stuck on the way from where the mission before ended is
 * played from its planned start at home.
 */
export function finaleHome(spec: GameSpec, report: VerifyReport): OpenStep {
  const s = clone(spec);
  const changes: string[] = [];
  const fin = s.quests.find((q) => q.mission?.kind === "finale");
  if (!fin?.mission) return { spec, changes, kind: "none" };
  const start = s.regions.find((r) => r.id === s.start);
  if (!start) return { spec, changes, kind: "none" };
  const fault = missionFaults(s, report).find((f) => f.quest === fin.id);
  const msg = blocking(report).filter((i) => i.message.includes(`(${fin.id},`)).map((i) => i.message).join(" ");
  const name = (r: { id: string; name?: string }) => r.name || r.id;

  // Offered where the chain began: the first story mission's giver, or its place.
  const first = s.quests.find((q) => q.mission?.kind === "story");
  const giver = first?.mission?.giver ?? "";
  if (giver && fin.mission.giver !== giver) {
    fin.mission.giver = giver;
    fin.mission.at = "";
    changes.push(`the finale is offered by ${s.npcs.find((n) => n.id === giver)?.name ?? giver}, who offered the first mission`);
  } else if (!giver && first?.mission?.at && fin.mission.at !== first.mission.at) {
    fin.mission.at = first.mission.at;
    fin.mission.giver = "";
    changes.push(`the finale starts at ${first.mission.at}, where the first mission did`);
  }
  // A fault at a door: the giver waits outside.
  if (/\bint_|door|way out|Leave /.test(msg)) {
    const npc = s.npcs.find((n) => n.id === fin.mission!.giver);
    const lm = npc ? s.regions.find((r) => r.id === npc.region)?.landmarks.find((l) => l.id === npc.at) : undefined;
    if (lm?.interior) {
      lm.interior = false;
      changes.push(`${npc!.name} waits outside ${lm.name || lm.id} (no interior)`);
    }
  }

  // The finale's fight: its region entered from the start district.
  const defeat = [...fin.stages].reverse().find((st) => st.objective.type === "defeat");
  const fightRegion = (defeat && s.regions.find((r) => r.boss === defeat.objective.ref)) || s.regions.find((r) => fin.stages.some((st) => r.landmarks.some((l) => l.id === st.objective.ref || l.id === st.objective.to)) && r.layout !== "top_open");
  if (fightRegion && fightRegion.id !== start.id && fightRegion.layout !== "top_open") {
    for (const r of s.regions) {
      if (r.id === fightRegion.id) continue;
      r.connections = r.connections.filter((c) => c.to !== fightRegion.id);
    }
    fightRegion.connections = [{ to: start.id }];
    start.connections = [...start.connections.filter((c) => c.to !== fightRegion.id), { to: fightRegion.id }];
    changes.push(`the final fight's entrance is now in ${name(start)}`);
  }
  // Targets at places in far open districts: a landmark of the start district instead.
  const home = s.open?.home ?? "";
  const here = start.landmarks.find((l) => l.id !== home) ?? start.landmarks[0];
  if (here) {
    for (const st of fin.stages) {
      for (const k of ["ref", "to"] as const) {
        const id = st.objective[k];
        const r = id ? s.regions.find((x) => x.landmarks.some((l) => l.id === id)) : undefined;
        if (!r || r.id === start.id || r.layout !== "top_open") continue;
        st.objective[k] = here.id;
        changes.push(`the finale's ${st.objective.type} at ${id} moved to ${here.name || here.id} in ${name(start)}`);
      }
    }
  }
  void fault;
  if (!changes.length) return { spec, changes, kind: "none" };
  return { spec: finish(s, true, changes), changes, kind: "home" };
}

/* ------------------------------------------------- stages the static checks name */

/** A required mission's stage a blocking static error names: by its path (`direct`), or in a chain of requirements. */
export interface NamedStage { quest: string; stage: number; direct: boolean; code: string }

/** Objectives a chain of requirements can be about without the stage being at fault: only these are acted on when cited. */
const SOURCED = new Set(["collect", "gather", "deliver", "craft"]);

/**
 * Stages of story missions and the finale that blocking static errors point at (sky-shepherd, 2026-12-14: "stage 4
 * of the_shepherds_whistle (collect lost_lamb) is never completed" behind an unsatisfiable gate, a region never
 * entered and an unreachable win). Paths index `spec`, the spec the report was made for.
 */
export function namedStages(spec: GameSpec, report: VerifyReport): NamedStage[] {
  const out: NamedStage[] = [];
  const add = (quest: string, stage: number, direct: boolean, code: string) => {
    const q = spec.quests.find((x) => x.id === quest);
    if (!q || (q.mission?.kind !== "story" && q.mission?.kind !== "finale") || !q.stages[stage]) return;
    if (!direct && !SOURCED.has(q.stages[stage]!.objective.type)) return;
    const had = out.find((x) => x.quest === quest && x.stage === stage);
    if (had) had.direct ||= direct;
    else out.push({ quest, stage, direct, code });
  };
  for (const i of blocking(report)) {
    if (i.code.startsWith("playtest.") || i.code.startsWith("world.") || i.code === "checklist.fail") continue;
    const m = /^quests\[(\d+)\]\.stages\[(\d+)\]/.exec(i.path);
    if (m) add(spec.quests[Number(m[1])]?.id ?? "", Number(m[2]), true, i.code);
    for (const c of i.message.matchAll(/\bstage (\d+) of ([a-z0-9_]+) \(/g)) add(c[2]!, Number(c[1]) - 1, false, i.code);
  }
  return out;
}

/**
 * The rung for stages the static checks name, before any gate is cut: the item it asks for gets a source
 * (compile/open/sources.ts), else the stage takes its simpler form (`simplify`), else a stage the error points at
 * directly is dropped from a mission that has others (never the finale's last fight). Each stage at most three times.
 */
export function stageStep(spec: GameSpec, report: VerifyReport, tried: Map<string, number>): OpenStep {
  const named = namedStages(spec, report);
  if (!named.length) return { spec, changes: [], kind: "none" };
  const s = clone(spec);
  const changes: string[] = [];
  settleSources(s, (m) => changes.push(m));
  if (!changes.length) {
    // Last stage first, so the earlier stage numbers stay right when one is dropped.
    for (const n of [...named].sort((a, b) => b.stage - a.stage)) {
      const key = `~stage:${n.quest}:${n.stage}`;
      const level = tried.get(key) ?? 0;
      if (level >= 3) continue;
      tried.set(key, level + 1);
      const q = s.quests.find((x) => x.id === n.quest)!;
      const st = q.stages[n.stage]!;
      const r = simplify(s, q, n.stage, false);
      if (r) {
        changes.push(`mission ${q.id} stage ${n.stage + 1}: ${r} (${n.code})`);
        continue;
      }
      const last = q.mission!.kind === "finale" && n.stage === q.stages.length - 1 && st.objective.type === "defeat";
      if (n.direct && q.stages.length > 1 && !last) {
        keepWayOpeners(s, st.then ?? [], q.stages[n.stage === 0 ? 1 : n.stage - 1]!);
        q.stages.splice(n.stage, 1);
        changes.push(...stageRemoved(s.rules, q.id, n.stage, "before"));
        changes.push(`mission ${q.id} stage ${n.stage + 1} (${st.objective.type} ${st.objective.ref}) dropped: it could not be played as written (${n.code})`);
      }
    }
  }
  if (!changes.length) return { spec, changes, kind: "none" };
  reconcileQuests(s, spec);
  return { spec: finish(s, false, changes), changes, kind: "simplify" };
}

/* ------------------------------------------------- the sentence for the creator */

/** The code an open world's failed ladder carries (the regional ladder's is structure.core_lost). */
export const OPEN_UNPROVEN = "open.unproven";

/**
 * The longest sentence `openFailureReason` writes. The creator's line holds 400 characters and the server adds
 * what to try after the sentence (`creatorReason` in packages/server jobs/failure.ts); a longer sentence was cut
 * off in the middle ("...a game that cannot Try again, or ask for...", #278, lagoon-cup of round D).
 */
export const OPEN_REASON_MAX = 340;

/** A kind of place in plain words, for a `discover` step that counts places of one kind. */
const POI_WORDS: Record<string, string> = {
  safehouse: "a safehouse", home: "a home", shop: "a shop", armory: "an armory", garage: "a garage", clinic: "a clinic",
  station: "a station", hangout: "a hangout", race_start: "a start line", camp: "a camp", cave: "a cave", ruin: "a ruin",
  tower: "a tower", dock: "a dock", workshop: "a workshop", lair: "the lair", landmark: "a new place",
};

/**
 * Where a stage sends the player, in the game's own words, for the sentence a creator reads when a mission could
 * not be proved ("the test player could not find the way to ..."). A place, a person or a thing is named by its
 * name. A `discover` step has no place: it counts hidden stashes, the game's collectible or places of a kind, and
 * is named as that (#290: the creator read "the way to secret"). Anything that has no name in the game gives "",
 * and the sentence then ends at "the way": an internal id or a kind word never reaches a creator.
 */
export function goalWords(spec: GameSpec, o: QuestStage["objective"]): string {
  if (o.type === "discover") {
    const many = o.n > 1;
    if (o.ref === "secret") return many ? "the hidden stashes" : "a hidden stash";
    if (o.ref === "collectible") {
      const name = spec.items.find((i) => i.id === spec.open?.explore?.collectible)?.name;
      return name ? `the ${many ? plural(name) : name}` : many ? "the hidden things" : "what is hidden";
    }
    if (!o.ref) return many ? "new places" : "a new place";
    const words = POI_WORDS[o.ref];
    return words ? (many ? `${words.replace(/^(?:an?|the) /, "")}s`.replace(/ys$/, "ies") : words) : many ? "new places" : "a new place";
  }
  for (const id of [o.to, o.ref]) {
    if (!id) continue;
    const region = spec.regions.find((r) => r.id === id)?.name;
    if (region) return placeInSentence(region);
    const lm = spec.regions.flatMap((r) => r.landmarks).find((l) => l.id === id)?.name;
    if (lm) return placeInSentence(lm);
    const who = spec.npcs.find((n) => n.id === id)?.name;
    if (who) return who;
    const thing = spec.objects.find((x) => x.id === id)?.name || spec.items.find((i) => i.id === id)?.name || (spec.vehicles ?? []).find((v) => v.id === id)?.name
      || [...spec.enemies, ...spec.bosses].find((e) => e.id === id)?.name;
    if (thing) return `the ${thing}`;
  }
  return "";
}

/**
 * Why the open-world ladder stopped, in the game's own names (skills/plain-game-language): the missions that
 * could not be made playable and, for each, what kept it from being finished. Missions a static error names
 * come first (when nothing could be played, every mission is unproven, and naming all of them says nothing).
 */
export function openFailureReason(spec: GameSpec, report: VerifyReport, unproven: string[]): string {
  const title = (id: string) => spec.quests.find((q) => q.id === id)?.title || id;
  const itemName = (id: string) => spec.items.find((i) => i.id === id)?.name || id;
  const why = new Map<string, string>();
  for (const n of namedStages(spec, report)) {
    if (why.has(n.quest)) continue;
    const o = spec.quests.find((q) => q.id === n.quest)!.stages[n.stage]!.objective;
    if (n.code === "open.source_loop") why.set(n.quest, `what it needs (${o.type === "build" ? "the " + itemName(spec.blocks?.find((b) => b.id === o.ref)?.item ?? o.ref) : `the ${itemName(o.ref)}`}) cannot be had yet at that point of the story`);
    else if (o.type === "collect" || o.type === "deliver" || o.type === "gather") why.set(n.quest, `nothing in the game gives ${o.n > 1 ? `enough of the ${itemName(o.ref)}` : `the ${itemName(o.ref)}`}`);
    else if (o.type === "craft") why.set(n.quest, `nothing in the game makes the ${itemName(o.ref)}`);
    else why.set(n.quest, `its step "${spec.quests.find((q) => q.id === n.quest)!.stages[n.stage]!.text || o.type}" can never be done`);
  }
  for (const f of missionFaults(spec, report)) {
    if (why.has(f.quest)) continue;
    const st = spec.quests.find((q) => q.id === f.quest)?.stages[f.stage];
    const place = st ? goalWords(spec, st.objective) : "";
    why.set(f.quest, f.route ? `the test player could not find the way${place ? ` to ${place}` : ""}` : f.code === "playtest.open_mission_lost" ? "the test player could not win its fight" : `the test player could not finish ${st?.text ? `"${st.text}"` : "it"}`);
  }
  const named = [...why.keys()].filter((q) => spec.quests.some((x) => x.id === q)).slice(0, 3);
  if (!named.length) {
    const left = unproven.slice(0, 3).map((q) => `"${title(q)}"`);
    return `We could not make ${left.length ? list(left) : "the story"} playable: the test player could not finish ${left.length > 1 ? "them" : "it"}, so we stopped instead of publishing a game that cannot be finished.`;
  }
  const END = ", so we stopped instead of publishing a game that cannot be finished.";
  const part = (q: string) => `"${title(q)}" (${why.get(q)})`;
  // A sentence is never cut: missions are dropped from the end, and counted, until it fits (#278).
  for (let n = named.length; n >= 1; n--) {
    const more = named.length - n;
    const shown = named.slice(0, n);
    const s = !more && n === 1 ? `We could not make "${title(shown[0]!)}" playable: ${why.get(shown[0]!)}${END}`
      : !more ? `We could not make ${list(shown.map(part))} playable${END}`
      : `We could not make ${shown.map(part).join(", ")} and ${more} more ${more > 1 ? "missions" : "mission"} playable${END}`;
    if (s.length <= OPEN_REASON_MAX) return s;
  }
  return `We could not make "${title(named[0]!)}" playable: the test player could not finish it${END}`;
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
