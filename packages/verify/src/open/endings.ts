import type { Cond, Dialogue, GameSpec, Quest } from "@gen/spec";
import type { Ctx } from "../context";
import { fromMission } from "./keys";
import { forEachActionList } from "../view";

export const openEndings = (spec: GameSpec): readonly { id: string; if: Cond[] }[] => spec.endings ?? spec.open?.story?.endings ?? [];
const endingsPath = (spec: GameSpec) => (spec.endings ? "endings" : "open.story.endings");
const storyKind = (k: string | undefined) => k === "story" || k === "finale";
const FOLLOW = 12;

export interface ChoiceSite {
  dialogue: string;
  dialogueIndex: number;
  node: string;
  nodeIndex: number;
}

export function choiceSetters(spec: GameSpec): Map<string, ChoiceSite[]> {
  const out = new Map<string, ChoiceSite[]>();
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => n.choices.forEach((c) => c.do.forEach((a) => {
    if (a.do !== "set_flag" || !a.ref) return;
    const list = out.get(a.ref) ?? out.set(a.ref, []).get(a.ref)!;
    if (!list.some((x) => x.dialogueIndex === di && x.nodeIndex === ni)) list.push({ dialogue: d.id, dialogueIndex: di, node: n.id, nodeIndex: ni });
  }))));
  return out;
}

function otherSetters(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  forEachActionList(spec, (list, path) => {
    if (/\.choices\[\d+\]\.do$/.test(path)) return;
    for (const a of list) if (a.do === "set_flag" && a.ref) out.add(a.ref);
  });
  return out;
}

function before(spec: GameSpec, q: Quest): Set<string> {
  const byId = new Map(spec.quests.map((x) => [x.id, x]));
  const out = new Set<string>();
  const todo = [...(q.mission?.requires ?? []).filter((r) => r.kind === "quest").map((r) => r.ref)];
  while (todo.length) {
    const id = todo.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    for (const r of byId.get(id)?.mission?.requires ?? []) if (r.kind === "quest") todo.push(r.ref);
  }
  return out;
}

function holdsDuring(c: Cond, q: Quest, done: Set<string>, loose: Set<string>, later: Set<string>): boolean | "maybe" {
  if (c.test === "quest") {
    if (c.ref === q.id) return c.op === "active";
    if (done.has(c.ref)) return c.op === "done";
    if (later.has(c.ref)) return c.op === "inactive" || c.op === "not";
    return "maybe";
  }
  if (c.test === "flag") return loose.has(c.ref) ? "maybe" : c.op === "not";
  return "maybe";
}

export function talkReaches(d: Dialogue, q: Quest, done: Set<string>, loose: Set<string> = new Set(), later: Set<string> = new Set()): number[] {
  const out: number[] = [];
  for (const s of d.starts) {
    const v = s.if.map((c) => holdsDuring(c, q, done, loose, later));
    if (v.includes(false)) continue;
    let id = s.node;
    for (let i = 0; i < FOLLOW && id && id !== "end"; i++) {
      const ni = d.nodes.findIndex((n) => n.id === id);
      const n = d.nodes[ni];
      if (!n) break;
      if (n.choices.length) {
        if (!out.includes(ni)) out.push(ni);
        break;
      }
      id = n.next;
    }
    if (!v.includes("maybe")) break;
  }
  return out;
}

export function metChoiceNodes(spec: GameSpec): Set<string> {
  const setters = choiceSetters(spec);
  const loose = otherSetters(spec);
  const out = new Set<string>();
  for (const q of spec.quests) {
    const m = q.mission;
    if (!m || !storyKind(m.kind)) continue;
    const done = before(spec, q);
    const later = fromMission(spec, q.id);
    later.delete(q.id);
    const stages = m.kind === "finale" ? q.stages.slice(0, -1) : q.stages;
    for (const st of stages) {
      const o = st.objective;
      if (o.type === "choice") for (const s of setters.get(o.ref) ?? []) out.add(`${s.dialogueIndex}:${s.nodeIndex}`);
      if (o.type === "talk") {
        const dlg = spec.npcs.find((n) => n.id === o.ref)?.dialogue;
        const di = spec.dialogues.findIndex((d) => d.id === dlg);
        if (di >= 0) for (const ni of talkReaches(spec.dialogues[di]!, q, done, loose, later)) out.add(`${di}:${ni}`);
      }
    }
  }
  return out;
}

export interface EndingReach {
  ending: string;
  index: number;
  unmet: string[];
  sites: ChoiceSite[];
}

export function unreachableEndings(spec: GameSpec): EndingReach[] {
  const endings = openEndings(spec);
  if (!endings.length) return [];
  const setters = choiceSetters(spec);
  const other = otherSetters(spec);
  const met = metChoiceNodes(spec);
  const out: EndingReach[] = [];
  endings.forEach((e, index) => {
    const flags = e.if.filter((c) => c.test === "flag" && c.op === "is").map((c) => c.ref);
    const unmet = flags.filter((f) => !other.has(f) && !(setters.get(f) ?? []).some((s) => met.has(`${s.dialogueIndex}:${s.nodeIndex}`)));
    if (unmet.length) out.push({ ending: e.id, index, unmet, sites: unmet.flatMap((f) => setters.get(f) ?? []) });
  });
  return out;
}

export interface ForcedEnding {
  path: string;
  index: number;
  ending: string;
  list: { do: string; ref: string }[];
}

export function forcedEndings(spec: GameSpec): ForcedEnding[] {
  const endings = openEndings(spec);
  if (endings.length < 2) return [];
  const asked = choiceSetters(spec);
  const reads = (conds: Cond[]) => conds.some((c) => c.test === "flag" && asked.has(c.ref));
  const names = (list: { do: string }[]) => list.some((a) => a.do === "set_ending");
  const onChoice = (r: GameSpec["rules"][number]) => reads(r.if) || (r.on === "flag_set" && asked.has(r.ref));
  const waits = endings.some((e) => reads(e.if));
  const picks = spec.dialogues.some((d) => d.nodes.some((n) => n.choices.some((c) => names(c.do)))) || spec.rules.some((r) => onChoice(r) && names(r.do));
  if (!waits && !picks) return [];

  const out: ForcedEnding[] = [];
  const scan = (list: { do: string; ref: string }[], path: string) => list.forEach((a, index) => {
    if (a.do === "set_ending") out.push({ path, index, ending: a.ref, list });
  });
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const branch = (q: Quest) => [q.id, ...before(spec, q)].some((id) => (byId.get(id)?.mission?.requires ?? []).some((g) => g.kind === "flag" && asked.has(g.ref)));
  const always = new Set(spec.quests.filter((q) => q.mission?.kind === "finale" || (q.mission?.kind === "story" && !branch(q))).map((q) => q.id));

  spec.quests.forEach((q, qi) => {
    if (!always.has(q.id)) return;
    const finale = q.mission?.kind === "finale";
    q.stages.forEach((st, si) => {
      if (waits && st.begin) scan(st.begin, `quests[${qi}].stages[${si}].begin`);
      if (waits || (finale && si === q.stages.length - 1)) scan(st.then, `quests[${qi}].stages[${si}].then`);
    });
    if (waits || finale) scan(q.rewards, `quests[${qi}].rewards`);
  });
  if (!waits) return out;

  const story = spec.quests.filter((q) => always.has(q.id));
  const sure = new Set<string>();
  for (const q of story) for (const list of [q.rewards, ...q.stages.flatMap((st) => [st.then, st.begin ?? []])]) for (const a of list) if (a.do === "set_flag") sure.add(a.ref);
  const beaten = new Set(story.flatMap((q) => q.stages.filter((st) => st.objective.type === "defeat").map((st) => st.objective.ref)));
  const talkedTo = new Set(story.flatMap((q) => q.stages.filter((st) => st.objective.type === "talk").map((st) => st.objective.ref)));
  const holds = (c: Cond) => (c.test === "quest" && c.op === "done" && always.has(c.ref)) || (c.test === "flag" && c.op === "is" && sure.has(c.ref) && !asked.has(c.ref));
  const fires = (r: GameSpec["rules"][number]) =>
    r.on === "game_start" || (r.on === "boss_defeated" && beaten.has(r.ref)) || (["quest_started", "quest_stage", "quest_done"].includes(r.on) && always.has(r.ref));
  spec.rules.forEach((r, ri) => {
    if (!onChoice(r) && fires(r) && r.if.every(holds)) scan(r.do, `rules[${ri}].do`);
  });

  spec.dialogues.forEach((d, di) => {
    if (!spec.npcs.some((n) => n.dialogue === d.id && talkedTo.has(n.id))) return;
    const seen = new Set<string>();
    for (const s of d.starts) {
      if (reads(s.if)) break;
      if (!s.if.every((c) => holds(c) || (c.test === "quest" && c.op === "active" && always.has(c.ref)))) continue;
      for (let id = s.node; id && id !== "end" && !seen.has(id); ) {
        seen.add(id);
        const ni = d.nodes.findIndex((n) => n.id === id);
        const n = d.nodes[ni];
        if (!n) break;
        scan(n.do, `dialogues[${di}].nodes[${ni}].do`);
        if (n.choices.length) break;
        id = n.next;
      }
    }
  });
  return out;
}

function checkForcedEndings(ctx: Ctx): void {
  for (const f of forcedEndings(ctx.spec)) {
    ctx.add("open.ending_overridden", `${f.path}[${f.index}]`,
      `set_ending ${f.ending} runs in every playthrough and beats the ending the player's choice picks, so the choice changes nothing.`,
      `Remove this set_ending. The endings that read the choice come first, and the last ending has no condition.`);
  }
}

export function checkEndingReach(ctx: Ctx): void {
  const spec = ctx.spec;
  if (!spec.open) return;
  checkForcedEndings(ctx);
  for (const r of unreachableEndings(spec)) {
    const where = r.sites.length ? ` It is set only in ${r.sites.map((s) => `${s.dialogue} (${s.node})`).join(", ")}, which no story mission makes the player go through before the end.` : " Nothing sets it.";
    ctx.add("open.ending_unreachable", `${endingsPath(spec)}[${r.index}].if`,
      `The ending ${r.ending} waits on ${r.unmet.join(" and ")}, which the player is never asked to choose before the story ends, so it can never show.${where}`,
      `Make the choice a stage of a story mission before the finale's last stage: a choice stage on a flag every option sets, or a talk with the person whose dialogue, while that mission runs, opens on the choice.`);
  }
}
