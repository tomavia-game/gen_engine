import type { Action, GameSpec, Quest, QuestStage, VerifyReport } from "@gen/spec";
import { parseSpec } from "@gen/spec";
import { pruneDangling } from "../compile/prune";
import { blocking } from "./fixes";
import { stageRemoved } from "../compile/open/stagedrop";

type Tok = string | number;
type Obj = Record<string, unknown>;

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));

const tokens = (path: string): Tok[] => path.split(/\.|\[|\]/).filter(Boolean).map((t) => (/^\d+$/.test(t) ? Number(t) : t));

export const OPTIONAL_CODE = /^(life\.|wild\.|city\.|open\.explore_|open\.story_)/;

const OBJECTIVE_TABLE: Record<string, "jobs" | "properties" | "creatures"> = { job: "jobs", buy: "properties", tame: "creatures" };

const COMPANION_ACTIONS = new Set(["recruit", "dismiss"]);

interface Plan {
  jobs: Set<string>;
  properties: Set<string>;
  creatures: Set<string>;
  companions: Set<string>;
  events: boolean;
  explore: Set<string>;
  loot: Set<string>;
  needs: Set<string>;
  story: boolean;
  entries: { arr: unknown[]; el: unknown; what: string }[];
  stages: { q: Quest; st: QuestStage; why: string }[];
  rules: Set<string>;
}

export function optionalCuts(s: GameSpec, report: VerifyReport): { any: boolean; apply: () => string[] } {
  const plan: Plan = { jobs: new Set(), properties: new Set(), creatures: new Set(), companions: new Set(), events: false, explore: new Set(), loot: new Set(), needs: new Set(), story: false, entries: [], stages: [], rules: new Set() };
  if (!s.open) return { any: false, apply: () => [] };
  for (const i of blocking(report)) {
    if (!OPTIONAL_CODE.test(i.code)) continue;
    resolve(s, i.path, i.code, plan);
  }
  const any = !!(plan.jobs.size || plan.properties.size || plan.creatures.size || plan.companions.size || plan.events || plan.explore.size || plan.loot.size || plan.needs.size || plan.story || plan.entries.length || plan.stages.length || plan.rules.size);
  return { any, apply: () => (any ? applyPlan(s, plan) : []) };
}

export function cutOptional(spec: GameSpec, report: VerifyReport): { spec: GameSpec; changes: string[]; kind: "optional" | "none" } {
  const s = clone(spec);
  const changes = optionalCuts(s, report).apply();
  if (!changes.length) return { spec, changes, kind: "none" };
  pruneDangling(s, () => {});
  return { spec: parseSpec(s), changes, kind: "optional" };
}

function resolve(s: GameSpec, path: string, code: string, plan: Plan): void {
  const t = tokens(path);
  const root = s as unknown as Obj;
  const tableId = (table: "jobs" | "properties" | "creatures") => (s[table] ?? [])[t[1] as number]?.id;
  if (t[0] === "jobs" || t[0] === "properties" || t[0] === "creatures") {
    const id = tableId(t[0]);
    if (id) plan[t[0]].add(id);
    return;
  }
  if (t[0] === "open") {
    if (t[1] === "life") {
      if (t[2] === "companions" && typeof t[3] === "number") {
        const c = s.open?.life?.companions[t[3]];
        if (c) plan.companions.add(c.npc);
      } else plan.events = true;
      return;
    }
    if (t[1] === "explore" && typeof t[2] === "string") {
      if (t[2] === "loot" && typeof t[3] === "number") {
        const it = s.open?.explore?.loot[t[3]];
        if (it !== undefined) plan.loot.add(it);
      } else plan.explore.add(t[2]);
      return;
    }
    if (t[1] === "needs" && typeof t[2] === "string") {
      plan.needs.add(t[2]);
      return;
    }
    if (t[1] === "story") {
      plan.story = true;
      return;
    }
    return;
  }
  if (code === "open.story_act" || code === "open.story_act_order") {
    plan.story = true;
    return;
  }
  let cur: unknown = root;
  let entry: { arr: unknown[]; el: unknown } | null = null;
  for (let k = 0; k < t.length; k++) {
    const next = (cur as Obj | undefined)?.[t[k] as string];
    if (Array.isArray(cur) && next && typeof next === "object" && ("do" in (next as Obj) || "test" in (next as Obj))) entry = { arr: cur, el: next };
    cur = next;
    if (cur === undefined) break;
  }
  if (entry) {
    const e = entry.el as { do?: string; test?: string; ref?: string };
    plan.entries.push({ ...entry, what: `${e.do ?? e.test} ${e.ref ?? ""}`.trim() });
    return;
  }
  if (t[0] === "quests" && typeof t[1] === "number" && t[2] === "stages" && typeof t[3] === "number") {
    const q = s.quests[t[1]];
    const st = q?.stages[t[3]];
    if (q && st) plan.stages.push({ q, st, why: code });
    return;
  }
  if (t[0] === "rules" && typeof t[1] === "number") {
    const r = s.rules[t[1]];
    if (r) plan.rules.add(r.id);
  }
}

function applyPlan(s: GameSpec, plan: Plan): string[] {
  const changes: string[] = [];
  const open = s.open!;
  for (const table of ["jobs", "properties", "creatures"] as const) {
    const ids = plan[table];
    if (!ids.size || !s[table]) continue;
    s[table] = (s[table] as { id: string }[]).filter((x) => !ids.has(x.id)) as never;
    changes.push(`${table === "jobs" ? "side jobs" : table} cut (a check on them failed): ${[...ids].join(", ")}`);
  }
  if (plan.companions.size && open.life) {
    open.life.companions = open.life.companions.filter((c) => !plan.companions.has(c.npc));
    changes.push(`companions cut: ${[...plan.companions].join(", ")}`);
  }
  if (plan.events && open.life && (open.life.events || open.life.eventKinds.length)) {
    open.life.events = 0;
    open.life.eventKinds = [];
    changes.push("street events switched off");
  }
  if (open.explore) {
    for (const k of plan.explore) {
      const ex = open.explore as unknown as Obj;
      if (!(k in ex)) continue;
      const was = ex[k];
      ex[k] = typeof was === "number" ? 0 : Array.isArray(was) ? [] : "";
      changes.push(`exploration ${k} switched off`);
    }
    if (plan.loot.size) {
      open.explore.loot = open.explore.loot.filter((x) => !plan.loot.has(x));
      changes.push(`loot no longer holds ${[...plan.loot].join(", ")}`);
    }
  }
  if (open.needs) {
    for (const k of plan.needs) {
      const n = open.needs as unknown as Obj;
      if (typeof n[k] === "number" && n[k]) (n[k] = 0), changes.push(`need ${k} switched off`);
    }
  }
  if (plan.story && open.story) {
    changes.push(...dropStory(s));
  }
  for (const e of plan.entries) {
    const k = e.arr.indexOf(e.el);
    if (k < 0) continue;
    e.arr.splice(k, 1);
    changes.push(`${e.what} removed (it names optional content that is not in the game)`);
  }
  for (const id of plan.rules) {
    if (!s.rules.some((r) => r.id === id)) continue;
    s.rules = s.rules.filter((r) => r.id !== id);
    changes.push(`rule ${id} removed`);
  }
  const stages = [...plan.stages];
  for (const q of s.quests) {
    for (const st of q.stages) {
      const table = OBJECTIVE_TABLE[st.objective.type];
      if (table && plan[table].has(st.objective.ref)) stages.push({ q, st, why: `${table} ${st.objective.ref} cut` });
    }
  }
  if (plan.companions.size) changes.push(...forgetCompanions(s, plan.companions));
  changes.push(...dropStages(s, stages));
  return changes;
}

function dropStory(s: GameSpec): string[] {
  delete s.open!.story;
  for (const q of s.quests) if (q.mission) delete q.mission.act;
  let n = 0;
  eachActionList(s, (arr) => {
    for (let k = arr.length - 1; k >= 0; k--) if (arr[k]!.do === "set_ending") arr.splice(k, 1), n++;
  });
  return [`the story's acts and endings removed (they could not be played as written)${n ? `; ${n} set_ending actions with them` : ""}`];
}

function forgetCompanions(s: GameSpec, gone: Set<string>): string[] {
  let n = 0;
  walkArrays(s, (arr) => {
    for (let k = arr.length - 1; k >= 0; k--) {
      const e = arr[k] as { do?: string; test?: string; ref?: string } | null;
      if (!e || typeof e !== "object") continue;
      if ((COMPANION_ACTIONS.has(e.do ?? "") || e.test === "has_companion") && gone.has(e.ref ?? "")) arr.splice(k, 1), n++;
    }
  });
  return n ? [`${n} recruit, dismiss or has_companion entries for cut companions removed`] : [];
}

function dropStages(s: GameSpec, list: { q: Quest; st: QuestStage; why: string }[]): string[] {
  const changes: string[] = [];
  const cutQuests = new Set<string>();
  for (const { q, st, why } of list) {
    if (cutQuests.has(q.id) || !s.quests.includes(q)) continue;
    const k = q.stages.indexOf(st);
    if (k < 0) continue;
    const kind = q.mission?.kind;
    if (!q.main && (kind === "side" || kind === "activity" || !kind)) {
      cutQuests.add(q.id);
      changes.push(`side ${kind === "activity" ? "activity" : "mission"} ${q.id} cut (${why})`);
      continue;
    }
    if (q.stages.length < 2) continue;
    if (kind === "finale" && k === q.stages.length - 1 && st.objective.type === "defeat") continue;
    const keep = q.stages[k === 0 ? 1 : k - 1]!;
    keep.then = [...(keep.then ?? []), ...(st.then ?? []).filter((a) => a.do === "set_flag" || a.do === "give_item")];
    q.stages.splice(k, 1);
    changes.push(...stageRemoved(s.rules, q.id, k, "before"));
    changes.push(`mission ${q.id} stage ${k + 1} (${st.objective.type} ${st.objective.ref}) dropped (${why})`);
  }
  if (cutQuests.size) s.quests = s.quests.filter((q) => !cutQuests.has(q.id));
  return changes;
}

function walkArrays(node: unknown, fn: (arr: unknown[]) => void): void {
  if (Array.isArray(node)) {
    fn(node);
    for (const x of node) walkArrays(x, fn);
  } else if (node && typeof node === "object") for (const v of Object.values(node)) walkArrays(v, fn);
}

function eachActionList(s: GameSpec, fn: (arr: Action[]) => void): void {
  walkArrays(s, (arr) => {
    if (arr.length && arr.every((x) => x && typeof x === "object" && typeof (x as Obj).do === "string")) fn(arr as Action[]);
  });
}

export function quietWorld(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const s = clone(spec);
  const changes: string[] = [];
  const lf = s.open?.life;
  if (lf && (lf.events || lf.eventKinds.length)) {
    lf.events = 0;
    lf.eventKinds = [];
    changes.push("street events switched off");
  }
  if (lf?.companions.length) {
    const gone = new Set(lf.companions.map((c) => c.npc));
    lf.companions = [];
    changes.push(`companions switched off (${[...gone].join(", ")})`, ...forgetCompanions(s, gone));
  }
  const nd = s.open?.needs;
  if (nd && (nd.hunger || nd.warmth)) {
    nd.hunger = 0;
    nd.warmth = 0;
    changes.push("hunger and warmth switched off");
  }
  if (!changes.length) return { spec, changes };
  pruneDangling(s, () => {});
  return { spec: parseSpec(s), changes };
}

const KEPT = new Set<string>(["set_flag", "give_item", "set_ending"]);

const stageOf = (text: string, type: string, ref: string, then: Action[] = []): QuestStage =>
  ({ text: text.slice(0, 80), objective: { type, ref, to: "", n: 1 }, then }) as unknown as QuestStage;

export function plainFinale(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const s = clone(spec);
  const fin = s.quests.find((q) => q.mission?.kind === "finale");
  if (!fin) return { spec, changes: [] };
  const kept = fin.stages.flatMap((st) => st.then ?? []).filter((a) => KEPT.has(a.do));
  const defeat = [...fin.stages].reverse().find((st) => st.objective.type === "defeat" && s.bosses.some((b) => b.id === st.objective.ref));
  const placeName = (id: string) => s.regions.find((r) => r.id === id)?.name ?? s.regions.flatMap((r) => r.landmarks).find((l) => l.id === id)?.name ?? id;
  const isPlace = (id: string) => !!id && s.regions.some((r) => r.id === id || r.landmarks.some((l) => l.id === id));
  let stages: QuestStage[];
  if (defeat) {
    const boss = s.bosses.find((b) => b.id === defeat.objective.ref)!;
    const lair = s.regions.find((r) => r.boss === boss.id);
    stages = [];
    if (lair) stages.push(stageOf(`Go to ${lair.name}`, "reach", lair.id));
    stages.push(stageOf(`Defeat ${boss.name}`, "defeat", boss.id, kept));
  } else {
    const last = [...fin.stages].reverse().find((st) => ["reach", "defeat", "talk"].includes(st.objective.type));
    if (last) {
      const st: QuestStage = JSON.parse(JSON.stringify(last));
      delete st.timer;
      delete st.fail;
      if (st.objective.type !== "defeat") delete st.begin;
      st.then = [...(st.then ?? []).filter((a) => !KEPT.has(a.do)), ...kept];
      stages = [st];
    } else {
      const place = [...fin.stages].reverse().map((st) => (isPlace(st.objective.to) ? st.objective.to : isPlace(st.objective.ref) ? st.objective.ref : "")).find(Boolean);
      if (!place) return { spec, changes: [] };
      stages = [stageOf(`Go to ${placeName(place)}`, "reach", place, kept)];
    }
  }
  const shape = (list: QuestStage[]) => list.map((x) => `${x.objective.type}:${x.objective.ref}:${x.timer ? 1 : 0}:${(x.fail ?? []).length}:${(x.begin ?? []).filter((a) => a.do !== "call").length}`).join("|");
  if (shape(fin.stages) === shape(stages)) return { spec, changes: [] };
  fin.stages = stages;
  pruneDangling(s, () => {});
  const out = parseSpec(s);
  return { spec: out, changes: [`the finale ${fin.id} made plain: ${stages.map((x) => `${x.objective.type} ${x.objective.ref}`).join(", then ")}`] };
}

const handsOut = (q: Quest): string[] => [...q.rewards, ...q.stages.flatMap((st) => [...(st.then ?? []), ...(st.begin ?? [])])].filter((a) => a.do === "give_item").map((a) => a.ref);

export function cutFailedSide(spec: GameSpec, failed: readonly string[], proven: ReadonlySet<string>): { spec: GameSpec; changes: string[] } {
  const s = clone(spec);
  const changes: string[] = [];
  const gates = [...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...s.objects.map((o) => o.gate)].filter(Boolean).map((g) => g!.ref);
  const cut = new Set<string>();
  for (const id of new Set(failed)) {
    const q = s.quests.find((x) => x.id === id);
    const kind = q?.mission?.kind;
    if (!q || (kind !== "side" && kind !== "activity") || proven.has(id)) continue;
    const others = s.quests.filter((x) => x.id !== id);
    if (others.some((x) => x.mission?.requires.some((r) => r.kind === "quest" && r.ref === id))) continue;
    if ((s.open?.life?.companions ?? []).some((c) => c.after === id)) continue;
    const items = new Set(handsOut(q));
    const asked = (x: Quest) => x.stages.some((st) => items.has(st.objective.ref) || items.has(st.objective.to));
    if (gates.some((g) => items.has(g)) || others.some(asked)) continue;
    cut.add(id);
    changes.push(`side ${kind === "activity" ? "activity" : "mission"} ${id} cut: the playtest could not finish it`);
  }
  if (!cut.size) return { spec, changes };
  s.quests = s.quests.filter((q) => !cut.has(q.id));
  pruneDangling(s, () => {});
  return { spec: parseSpec(s), changes };
}

type IssueT = VerifyReport["issues"][number];

export function carryPlaytestIssues(before: GameSpec, after: GameSpec, issues: readonly IssueT[]): IssueT[] {
  const kept = new Set(after.quests.map((q) => q.id));
  const out: IssueT[] = [];
  for (const i of issues) {
    if (!i.code.startsWith("playtest.")) continue;
    const named = /\(([a-z0-9_]+), (?:story|side|activity|finale), seed/.exec(i.message)?.[1];
    if (named && !kept.has(named)) continue;
    const m = /^quests\[(\d+)\]/.exec(i.path);
    if (!m) {
      out.push(i);
      continue;
    }
    const id = before.quests[Number(m[1])]?.id ?? "";
    if (!kept.has(id)) continue;
    out.push({ ...i, path: i.path.replace(/^quests\[\d+\]/, `quests[${after.quests.findIndex((q) => q.id === id)}]`) });
  }
  return out;
}
