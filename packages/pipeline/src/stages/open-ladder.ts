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
import { shapeFlags } from "@gen/spec";
import { dropScarsFix, ideaPartOf, journeyFix, oneEndingFix } from "./idea-ladder";
import { keepIdeaRefs } from "../compile/idea/refs";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));

export const QUIET = "~quiet";
export const CUTS = "~cuts";
export const PLAIN = "~plain";

export function requiredMissions(spec: GameSpec): Quest[] {
  return spec.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale"));
}

export function provenMissions(playtests: readonly PlaytestResult[]): Set<string> {
  const out = new Set<string>();
  for (const p of playtests) if (p.outcome === "won") for (const q of p.questsDone) out.add(q);
  return out;
}

export function openVerdict(spec: GameSpec, report: VerifyReport): { pass: boolean; played: boolean; unproven: string[] } {
  const proven = provenMissions(report.playtests);
  const required = requiredMissions(spec);
  const unproven = required.filter((q) => !proven.has(q.id)).map((q) => q.id);
  const played = report.playtests.length > 0;
  return { pass: !blocking(report).length && required.length > 0 && !unproven.length, played, unproven };
}

export interface MissionFault {
  quest: string;
  stage: number;
  boss: string;
  code: string;
  route: boolean;
}

const ROUTE = /no headway|no walkable path|cannot reach|no open way|exit toward|unreachable/;

const BOSS_LOST = new Set(["playtest.open_mission_lost", "human.boss_hard"]);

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
    if (!quest && boss) quest = spec.quests.find((q) => q.mission && q.stages.some((x) => x.objective.type === "defeat" && x.objective.ref === boss))?.id ?? "";
    if (stage < 0 && quest) {
      const q = spec.quests.find((x) => x.id === quest);
      const sm = new RegExp(`${quest} stage (\\d+)`).exec(i.message);
      stage = sm ? Number(sm[1]) - 1 : q && boss ? q.stages.findIndex((s) => s.objective.type === "defeat" && s.objective.ref === boss) : -1;
    }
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
  kind: "soften" | "simplify" | "boss" | "cut_side" | "quiet" | "plain" | "cut_story" | "strip" | "open" | "sure" | "home" | "none";
}

const finish = (spec: GameSpec, plain: boolean, changes: string[]): GameSpec => {
  let s = spec;
  const same = settleSamePlace(s);
  if (same.length) {
    const rw = raceWords(s);
    s = rw.spec;
    changes.push(...same, ...rw.changes);
  }
  pruneDangling(s, () => {});
  if (s.shape || s.endings || s.scars) changes.push(...keepIdeaRefs(s));
  changes.push(...healCuts(s));
  settleFinale(s, { plain });
  return parseSpec(s);
};

function stageEnd(st: QuestStage): string {
  const o = st.objective;
  return o.type === "reach" ? o.ref : ["drive", "race", "chase", "escort", "steal", "tail"].includes(o.type) ? o.to : "";
}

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

function healCuts(s: GameSpec): string[] {
  const life = s.open?.life;
  for (const c of life?.companions ?? []) if (c.after && !s.quests.some((q) => q.id === c.after)) c.after = "";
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

function inOpen(spec: GameSpec, id: string): boolean {
  if (!id) return false;
  const r = spec.regions.find((x) => x.id === id || x.landmarks.some((l) => l.id === id));
  return !!r && r.layout === "top_open";
}

function soften(st: QuestStage): string | null {
  if (!st.timer && !(st.fail ?? []).length) return null;
  delete st.timer;
  st.fail = [];
  return "no timer and no fail conditions";
}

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

function caughtOnly(spec: GameSpec, item: string): boolean {
  const fish = (spec.creatures ?? []).some((c) => c.kind === "fish" && c.drops.some((d) => d.item === item));
  const crop = (spec.blocks ?? []).some((b) => b.kind === "crop" && b.drops.some((d) => d.item === item));
  return (fish || crop) && !obtainable(spec, true).has(item);
}

function missionPlace(spec: GameSpec, q: Quest): string {
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
  return giver?.at || q.mission?.at || spec.open?.home || "";
}

const SHORT_DEFENCE = 20;

function plainShape(spec: GameSpec): string | null {
  const r = journeyFix.apply(spec);
  if (!r.changes.length) return null;
  Object.assign(spec, r.spec);
  return `the last mission is told plainly: ${r.changes.join("; ")}`;
}

export function mendIdea(s: GameSpec, report: VerifyReport): string[] {
  const parts = new Set(blocking(report).filter((i) => !i.code.startsWith("playtest.")).map(ideaPartOf));
  const broken = blocking(report).filter((i) => i.code === "world.scar_breaks").flatMap((i) => s.regions[Number(/^regions\[(\d+)\]/.exec(i.path)?.[1])]?.id ?? []);
  const out: string[] = [];
  for (const [part, step] of [["scars", dropScarsFix(broken)], ["shape", journeyFix], ["endings", oneEndingFix]] as const) {
    if (!parts.has(part)) continue;
    const r = step.apply(s);
    if (r.changes.length) (Object.assign(s, r.spec), out.push(...r.changes));
  }
  return out;
}

function simplify(spec: GameSpec, q: Quest, k: number, lost = true): string | null {
  const st = q.stages[k]!;
  const o = st.objective;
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
    case "choice":
      if (shapeFlags(spec).includes(o.ref)) return plainShape(spec);
      break;
    case "defend":
    case "survive":
      if (o.type === "defend" && o.n > SHORT_DEFENCE) {
        const was = o.n;
        o.n = Math.max(SHORT_DEFENCE, Math.floor(o.n / 2));
        return `defend ${o.ref} ${was} -> ${o.n} seconds`;
      }
      if (q.stages.length < 2) {
        const at = spec.objects.find((x) => x.id === o.ref)?.at || missionPlace(spec, q);
        if (!at) break;
        Object.assign(o, { type: "reach", ref: at, to: "", n: 1 });
        return `${o.type} became a walk to ${at}`;
      }
      break;
    default:
      break;
  }
  if (q.stages.length > 1 && DROPPABLE.has(o.type) && !(PRODUCES.has(o.type) && usedLater(spec, o.ref))) {
    keepWayOpeners(spec, st.then ?? [], q.stages[k === 0 ? 1 : k - 1]!);
    q.stages.splice(k, 1);
    stageRemoved(spec.rules, q.id, k, "before");
    return `${o.type} stage dropped`;
  }
  return null;
}

function gateRefs(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  for (const g of [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)]) if (g?.ref) out.add(g.ref);
  return out;
}

function opensWay(spec: GameSpec, a: QuestStage["then"][number]): boolean {
  return (a.do === "set_flag" || a.do === "give_item") && gateRefs(spec).has(a.ref);
}

function keepWayOpeners(spec: GameSpec, actions: QuestStage["then"], to: QuestStage): void {
  for (const a of actions) if (opensWay(spec, a)) to.then = [...(to.then ?? []), a];
}

const PRODUCES = new Set(["gather", "craft"]);

function usedLater(spec: GameSpec, item: string): boolean {
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)];
  if (gates.some((g) => g && g.ref === item)) return true;
  if ((spec.recipes ?? []).some((r) => r.inputs.some((i) => i.item === item))) return true;
  return spec.quests.some((q) => q.stages.some((st) => st.objective.type !== "gather" && st.objective.type !== "craft" && st.objective.ref === item));
}

const DROPPABLE = new Set(["escape", "build", "gather", "craft", "reach", "drive", "destroy", "chase", "race", "escort", "steal", "tail", "tame", "discover", "job", "buy", "defend", "survive", "choice"]);

export function dropUnplayed(s: GameSpec, report: VerifyReport): string[] {
  const out: string[] = [];
  const hits: { qi: number; k: number }[] = [];
  for (const i of report.issues) {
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
    const notes: string[] = [];
    dropStage(q, k, { rules: s.rules, fix: (m) => notes.push(m.replace(`mission ${q.id}: `, "")) });
    out.push(`mission ${q.id} stage ${k + 1}: ${what} passed in the moment it began; dropped${notes.length ? ` (${notes.join("; ")})` : ""}`);
  }
  return out;
}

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

function cutStory(spec: GameSpec, q: Quest): boolean {
  const req = q.mission!.requires.filter((g) => g.kind === "quest");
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

export function openStep(spec: GameSpec, report: VerifyReport, tried: Map<string, number>): OpenStep {
  const s = clone(spec);
  const changes: string[] = [];
  let kind: OpenStep["kind"] = "none";
  const set = (k: OpenStep["kind"]) => {
    const order = ["none", "soften", "simplify", "boss", "cut_side", "quiet", "plain", "cut_story"];
    if (order.indexOf(k) > order.indexOf(kind)) kind = k;
  };
  const mended = mendIdea(s, report);
  if (mended.length) changes.push(...mended), set("simplify");
  const before = new Map(s.quests.map((q) => [q.id, q.stages.length]));
  const dropped = dropUnplayed(s, report);
  if (dropped.length) changes.push(...dropped), set("simplify");
  const raced = settleShortRaces(s, report);
  if (raced.length) changes.push(...raced), set("simplify");
  const faults = missionFaults(s, report).filter((f) => s.quests.find((q) => q.id === f.quest)?.stages.length === before.get(f.quest));
  for (const f of faults) {
    const q = s.quests.find((x) => x.id === f.quest);
    if (!q?.mission) continue;
    const level = tried.get(q.id) ?? 0;
    const kindM = q.mission.kind;
    if (f.route && f.stage < 0) {
      tried.set(q.id, (tried.get(q.id) ?? 0) + 1);
      continue;
    }
    const k = f.stage >= 0 && f.stage < q.stages.length ? f.stage : Math.max(0, q.stages.findIndex((x) => x.timer || (x.fail ?? []).length));
    const st = q.stages[k];
    let done = "";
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
    if (!done && (kindM === "finale" || (kindM === "story" && (tried.get(CUTS) ?? 0) >= 1)) && !f.route && !tried.has(QUIET)) {
      tried.set(QUIET, 1);
      const qw = quietWorld(s);
      if (qw.changes.length) {
        Object.assign(s, qw.spec);
        done = `for mission ${q.id}: ${qw.changes.join("; ")}`;
        set("quiet");
      }
    }
    if (!done && kindM === "finale" && !f.route && !tried.has(PLAIN)) {
      tried.set(PLAIN, 1);
      const pf = plainFinale(s);
      if (pf.changes.length) {
        Object.assign(s, pf.spec);
        done = pf.changes.join("; ");
        set("plain");
      }
    }
    if (!done && kindM === "story" && !f.route) {
      const story = s.quests.filter((x) => x.mission?.kind === "story");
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
  reconcileQuests(s, spec);
  return { spec: finish(s, false, changes), changes, kind };
}

export function stuckOnWorld(report: VerifyReport): boolean {
  return blocking(report).some((i: Issue) => /^(playtest\.open_mission_(stuck|timeout)|open\.islands_joined)$/.test(i.code));
}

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

function plainSeal(s: GameSpec, from: string, to: string, g: { kind: string; ref: string }): boolean {
  if (g.kind !== "quest") return false;
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  const region = finaleRegion(s);
  if (!finale || !region || (to !== region && from !== region)) return false;
  return finale.mission!.requires.some((r) => r.kind === "quest" && r.ref === g.ref);
}

function openWays(s: GameSpec, ways: { from: string; to: string }[]): string[] {
  const changes: string[] = [];
  for (const w of ways) {
    for (const [a, b] of [[w.from, w.to], [w.to, w.from]] as const) {
      const c = s.regions.find((r) => r.id === a)?.connections.find((x) => x.to === b);
      if (!c?.gate) continue;
      const g = c.gate;
      if (plainSeal(s, a, b, g)) continue;
      delete c.gate;
      for (const o of s.objects) if (o.gate && o.gate.kind === g.kind && o.gate.ref === g.ref && (o.region === a || o.region === b)) delete o.gate;
      changes.push(`the way from ${a} to ${b} is open (no ${g.kind} gate ${g.ref})`);
    }
  }
  return changes;
}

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

export function stripStep(spec: GameSpec, report: VerifyReport): OpenStep {
  const s = clone(spec);
  const changes = [...mendIdea(s, report), ...stripStatic(s, report)];
  if (!changes.length) return { spec, changes, kind: "none" };
  return { spec: finish(s, false, changes), changes, kind: "strip" };
}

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

export function finaleStuckOnWay(spec: GameSpec, report: VerifyReport): boolean {
  const fin = spec.quests.find((q) => q.mission?.kind === "finale");
  if (!fin || provenMissions(report.playtests).has(fin.id)) return false;
  return missionFaults(spec, report).some((f) => f.quest === fin.id && f.route);
}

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
  if (/\bint_|door|way out|Leave /.test(msg)) {
    const npc = s.npcs.find((n) => n.id === fin.mission!.giver);
    const lm = npc ? s.regions.find((r) => r.id === npc.region)?.landmarks.find((l) => l.id === npc.at) : undefined;
    if (lm?.interior) {
      lm.interior = false;
      changes.push(`${npc!.name} waits outside ${lm.name || lm.id} (no interior)`);
    }
  }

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

export interface NamedStage { quest: string; stage: number; direct: boolean; code: string }

const SOURCED = new Set(["collect", "gather", "deliver", "craft"]);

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

export function stageStep(spec: GameSpec, report: VerifyReport, tried: Map<string, number>): OpenStep {
  const named = namedStages(spec, report);
  if (!named.length) return { spec, changes: [], kind: "none" };
  const s = clone(spec);
  const changes: string[] = [];
  settleSources(s, (m) => changes.push(m));
  if (!changes.length) {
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

export const OPEN_UNPROVEN = "open.unproven";

export const OPEN_REASON_MAX = 340;

const POI_WORDS: Record<string, string> = {
  safehouse: "a safehouse", home: "a home", shop: "a shop", armory: "an armory", garage: "a garage", clinic: "a clinic",
  station: "a station", hangout: "a hangout", race_start: "a start line", camp: "a camp", cave: "a cave", ruin: "a ruin",
  tower: "a tower", dock: "a dock", workshop: "a workshop", lair: "the lair", landmark: "a new place",
};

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
