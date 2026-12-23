import type { Action, Quest, QuestStage, Rule } from "@gen/spec";

type Fix = (m: string) => void;
const world = (a: Action) => a.do !== "call";
const SPAWNS = new Set(["spawn_enemy", "spawn_vehicle", "spawn_item", "mark"]);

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

export function talkAddsNothing(a: QuestStage, b: QuestStage): boolean {
  if (a.objective.type !== "talk" || b.objective.type !== "talk" || a.objective.ref !== b.objective.ref) return false;
  if ((b.begin ?? []).some(world) || (b.fail ?? []).length || b.timer) return false;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  return norm(a.text) === norm(b.text) || /^(talk|speak) (to|with) /.test(norm(b.text)) || !norm(b.text);
}

const sameAsk = (a: QuestStage, b: QuestStage) =>
  a.objective.type === "reach" ? b.objective.type === "reach" && a.objective.ref === b.objective.ref && a.objective.to === b.objective.to && a.objective.n === b.objective.n
    : talkAddsNothing(a, b);

const SAFE_TWICE = new Set(["set_flag", "call", "spawn_item", "spawn_enemy", "spawn_vehicle", "give_vehicle"]);

export function moveFirstDone(done: Action[], next: QuestStage, stages: readonly QuestStage[]): void {
  const needed = new Set(stages.map((x) => x.objective).filter((o) => o.type === "deliver" || o.type === "collect").map((o) => o.ref));
  const early = done.filter((a) => SAFE_TWICE.has(a.do) || (a.do === "give_item" && needed.has(a.ref)));
  const once = done.filter((a) => !early.includes(a));
  if (early.length) next.begin = [...early, ...(next.begin ?? [])];
  if (once.length) next.then = [...once, ...next.then];
}

export interface DropOpts {
  rules?: Rule[];
  keepBegin?: (a: Action) => boolean;
  fix?: Fix;
}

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
  const calls = (st.begin ?? []).filter((a) => a.do === "call");
  if (calls.length) {
    if (next && !(next.begin ?? []).some((a) => a.do === "call")) next.begin = [...calls.slice(0, 1), ...(next.begin ?? [])];
    else fix(`mission ${q.id}: the call from ${calls[0]!.ref} for the removed stage (${st.objective.type} ${st.objective.ref || st.objective.to}) went with it`);
  }
  if (st.then.length) {
    if (prev) prev.then = [...prev.then, ...st.then];
    else if (next) moveFirstDone(st.then, next, q.stages);
  }
  if ((st.fail ?? []).length || st.timer) fix(`mission ${q.id}: the removed stage's ${[...(st.fail ?? []).map((f) => `${f.kind} fail`), ...(st.timer ? ["timer"] : [])].join(", ")} went with it`);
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
