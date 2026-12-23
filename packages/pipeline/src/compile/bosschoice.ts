import { QUEST_STAGES_MAX, type GameSpec } from "@gen/spec";
import { flagUses, reach } from "@gen/verify";
import { bossSay } from "../text/templates";
import { clip } from "../util/text";

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];
type Choice = Node["choices"][number];
type Action = Node["do"][number];
type Boss = GameSpec["bosses"][number];
type Quest = GameSpec["quests"][number];
type Rule = GameSpec["rules"][number];

const ACTION_TEXT_MAX = 240;
const ID_MAX = 40;
const FALLEN = "_beaten";
const OPEN_AFTER = 1;
const FATE = /\b(fates?|final|endings?|spare[sd]?|sparing|mercy|pardon\w*|forgiv\w*|kneel\w*|beaten|defeat\w*|kill\w*|slay|slain|execut\w*|banish\w*|redeem\w*|judge\w*|judgement|verdict|finish (?:him|her|them|it)|end (?:him|her|them|it)|let \w+ (?:go|live|leave))\b/i;
const FINAL_ID = /(^|_)(final|ending|fate|verdict|judgement|last)(_|$)/;
const BEFORE_FIGHT = /(^|_)(intro|before|parley|challenge|taunt|greeting|meet|prefight)(_|$)/;
const ACT_WORDS = new Set(["chose", "choose", "chosen", "choice", "choices", "pick", "picked", "decide", "decided", "decision", "did", "has", "was", "is", "the", "a", "an", "of", "to", "with", "player", "hero", "ending", "end", "fate"]);
const NEGATED = /\b(not|never|refuse|refused|without|no)\b|n['’]t\b/i;
const MEANINGS = [["spare", "mercy", "pardon", "forgive", "redeem"], ["kill", "slay", "slain", "execute"]];

const act = (a: Partial<Action> & { do: string }): Action => ({ ref: "", n: 0, at: "", text: "", ...a }) as Action;
const words = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const stem = (w: string) => (w.length >= 5 ? w.replace(/(ing|ed|en|es|e|s|d)$/, "") : w);
const stems = (t: string) => new Set(words(t).map(stem));
const meaningOf = (s: string) => MEANINGS.find((m) => m.some((w) => stem(w) === s));
const setsOf = (list: readonly Action[]) => list.filter((a) => a.do === "set_flag" && a.ref).map((a) => a.ref);
const flagIf = (ref: string, op: "is" | "not") => ({ test: "flag", ref, op, n: 0 }) as Rule["if"][number];
const rule = (r: Partial<Rule> & Pick<Rule, "id" | "on" | "do">): Rule => ({ ref: "", n: 0, if: [], once: true, ...r }) as Rule;

function winningQuest(spec: GameSpec): Quest | undefined {
  return (spec.win.kind === "quest" ? spec.quests.find((q) => q.id === spec.win.ref) : undefined) ?? spec.quests.find((q) => q.main);
}

function chain(d: Dialogue, from: string): Node[] {
  const out: Node[] = [];
  for (let id = from; ;) {
    const n = d.nodes.find((x) => x.id === id);
    if (!n || out.includes(n) || n.choices.length) return out;
    out.push(n);
    id = n.next;
  }
}

function leadsToChoice(d: Dialogue, from: string): boolean {
  const seen = new Set<string>();
  const queue = [from];
  while (queue.length) {
    const id = queue.pop()!;
    const n = d.nodes.find((x) => x.id === id);
    if (!n || seen.has(id)) continue;
    seen.add(id);
    if (n.choices.length) return true;
    queue.push(n.next);
  }
  return false;
}

/** Give a flag that a rule, a condition or the win reads and nothing sets to the one option that means it. */
export function joinChoiceFlags(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const uses = flagUses(spec);
  const set = new Set(uses.sets.map((s) => s.flag));
  const read = new Set(uses.reads.map((r) => r.flag));
  const stageFlags = new Set(spec.quests.flatMap((q) => q.stages.filter((s) => s.objective.type === "choice").map((s) => s.objective.ref)));
  const dead = [...read].filter((f) => !set.has(f) && !stageFlags.has(f) && !(spec.win.kind === "flag" && spec.win.ref === f));
  if (!dead.length) return;
  const people = new Set([...spec.bosses, ...spec.npcs].flatMap((x) => [...stems(x.id), ...stems(x.name)]));
  for (const d of spec.dialogues) {
    if (d.nodes.some((n) => n.choices.some((c) => setsOf(c.do).some((f) => stageFlags.has(f))))) continue;
    for (const n of d.nodes) {
      if (n.choices.length < 2) continue;
      const options = n.choices.map((c) => {
        const flags = [...setsOf(c.do), ...chain(d, c.next).flatMap((x) => setsOf(x.do))];
        return { c, flags, words: stems([c.text, c.next, ...flags].join(" ")), negated: NEGATED.test(c.text), idle: flags.length > 0 && !flags.some((f) => read.has(f)) };
      });
      if (!options.some((o) => o.idle)) continue;
      const joined = new Map<Choice, string[]>();
      for (const flag of dead) {
        if (NEGATED.test(flag.replace(/_/g, " "))) continue;
        const all = [...stems(words(flag).filter((w) => !ACT_WORDS.has(w)).join(" "))];
        const act_ = all.filter((w) => !people.has(w));
        const want = act_.length ? act_ : all;
        if (!want.length) continue;
        const plain = options.filter((o) => !o.negated);
        let hits = plain.filter((o) => want.every((w) => o.words.has(w)));
        if (!hits.length) hits = plain.filter((o) => want.every((w) => o.words.has(w) || !!meaningOf(w)?.some((m) => o.words.has(stem(m)))));
        if (hits.length === 1 && hits[0]!.idle) joined.set(hits[0]!.c, [...(joined.get(hits[0]!.c) ?? []), flag]);
      }
      for (const [c, flags] of joined) for (const f of flags) {
        const elsewhere = spec.dialogues.some((x) => x.nodes.some((y) => y.choices.some((z) => z !== c && setsOf(z.do).includes(f))));
        if (elsewhere) continue;
        c.do = [...c.do, act({ do: "set_flag", ref: f })];
        fix(`dialogue ${d.id} (${n.id}): the option "${c.text}" also sets ${f}, which was read and set by nothing`);
      }
    }
  }
}

function bossOf(spec: GameSpec, d: Dialogue, final: Boss | undefined): Boss | undefined {
  if (BEFORE_FIGHT.test(d.id)) return undefined;
  const asks = d.nodes.filter((n) => n.choices.length >= 2);
  const said = [d.id.replace(/_/g, " "), ...d.nodes.map((n) => n.text), ...asks.flatMap((n) => n.choices.flatMap((c) => [c.text, ...setsOf(c.do).map((f) => f.replace(/_/g, " "))]))].join(" ");
  if (!FATE.test(said)) return undefined;
  const people = new Set(spec.npcs.flatMap((n) => [...words(n.id), ...words(n.name)]));
  const namesOf = (b: Boss) => {
    const own = [...new Set([...words(b.id), ...words(b.name)])].filter((w) => w.length >= 4);
    return own.filter((w) => !people.has(w) && !spec.bosses.some((x) => x !== b && [...words(x.id), ...words(x.name)].includes(w)));
  };
  const one = (hits: Boss[]) => (hits.length === 1 ? hits[0] : undefined);
  const id = new Set(words(d.id));
  const byId = spec.bosses.filter((b) => ` ${words(d.id).join(" ")} `.includes(` ${words(b.id).join(" ")} `) || namesOf(b).some((w) => id.has(w)));
  if (byId.length) return one(byId);
  if (spec.npcs.some((n) => words(n.id).some((w) => w.length >= 4 && id.has(w)))) return undefined;
  const asked = new Set(asks.flatMap((n) => [...words(n.text), ...n.choices.flatMap((c) => words(c.text))]));
  const byText = spec.bosses.filter((b) => asks.some((n) => n.who === b.id) || namesOf(b).some((w) => asked.has(w)));
  if (byText.length) return one(byText);
  return FINAL_ID.test(d.id) ? final : undefined;
}

function finalBoss(spec: GameSpec, q: Quest | undefined): Boss | undefined {
  if (spec.win.kind === "boss") return spec.bosses.find((b) => b.id === spec.win.ref);
  if (spec.win.kind === "survive") return undefined;
  const last = [...(q?.stages ?? [])].reverse().find((s) => s.objective.type === "defeat" && spec.bosses.some((b) => b.id === s.objective.ref));
  return last ? spec.bosses.find((b) => b.id === last.objective.ref) : undefined;
}

function closingText(spec: GameSpec, d: Dialogue, c: Choice, flags: string[]): string {
  const after = chain(d, c.next);
  const own = [...c.do, ...after.flatMap((n) => n.do)];
  const readers = spec.rules.filter((r) => (r.on === "flag_set" && flags.includes(r.ref)) || r.if.some((x) => x.test === "flag" && x.op !== "not" && flags.includes(x.ref)));
  const longest = (list: readonly Action[], kinds: string[]) => list.filter((a) => kinds.includes(a.do) && a.text.trim()).map((a) => a.text.trim()).sort((a, b) => b.length - a.length)[0];
  const label = c.text.trim().replace(/[.!?]+$/, "");
  const text = longest(own, ["win"]) ?? longest(readers.flatMap((r) => r.do), ["win"]) ?? longest(readers.flatMap((r) => r.do), ["toast", "banner"])
    ?? [...after].reverse().find((n) => n.who === "narrator" && n.text.trim())?.text.trim() ?? longest(own, ["toast", "banner"])
    ?? `Your choice: ${label}.`;
  return clip(text, ACTION_TEXT_MAX);
}

/** Open a boss's own choice, written in a conversation nothing opens, after that boss falls, and make the win wait for it. */
export function settleBossChoice(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open || !spec.bosses.length) return;
  for (const r of spec.rules) if (r.on === "timer" && r.do.length === 1 && r.do[0]!.do === "start_dialogue" && r.id === `open_${r.do[0]!.ref}`.slice(0, ID_MAX) && r.if.some((c) => spec.bosses.some((b) => c.ref === `${b.id}${FALLEN}`.slice(0, ID_MAX)))) r.n = OPEN_AFTER;
  const open = reach(spec).dialogues;
  const q = winningQuest(spec);
  const final = finalBoss(spec, q);
  const found = spec.dialogues.filter((d) => !open.has(d.id) && d.nodes.some((n) => n.choices.length >= 2))
    .map((d) => ({ d, boss: bossOf(spec, d, final) })).filter((x): x is { d: Dialogue; boss: Boss } => !!x.boss && spec.regions.some((r) => r.boss === x.boss!.id));
  for (const { d, boss } of found) {
    if (found.filter((x) => x.boss === boss).length > 1) {
      fix(`dialogue ${d.id}: one of several choices written for ${boss.id} that nothing opens; left as it is`);
      continue;
    }
    openAfter(spec, d, boss, boss === final, q, fix);
  }
}

function openAfter(spec: GameSpec, d: Dialogue, boss: Boss, isFinal: boolean, q: Quest | undefined, fix: (msg: string) => void): void {
  const all = d.nodes.flatMap((n) => n.choices);
  const loses = (c: Choice) => [...c.do, ...chain(d, c.next).flatMap((n) => n.do)].some((a) => a.do === "lose");
  const finishing = all.filter((c) => !leadsToChoice(d, c.next) && !loses(c));
  const starts = d.starts.filter((s) => leadsToChoice(d, s.node));
  if (!finishing.length || !starts.length) return;

  const uses = flagUses(spec);
  const taken = new Set([...uses.sets, ...uses.reads].map((u) => u.flag));
  const freeFlag = (base: string) => { let f = base.slice(0, ID_MAX); for (let k = 2; taken.has(f); k++) f = `${base.slice(0, ID_MAX - 3)}_${k}`; taken.add(f); return f; };
  const ruleId = (base: string) => { let id = base.slice(0, ID_MAX); for (let k = 2; spec.rules.some((r) => r.id === id); k++) id = `${base.slice(0, ID_MAX - 3)}_${k}`; return id; };

  const defeatAt = isFinal && q ? q.stages.map((s) => s.objective.type === "defeat" && s.objective.ref === boss.id).lastIndexOf(true) : -1;
  const asked = defeatAt >= 0 ? q!.stages.slice(defeatAt + 1).find((s) => s.objective.type === "choice" && !!s.objective.ref) : undefined;
  if (defeatAt >= 0 && !asked && q!.stages.length >= QUEST_STAGES_MAX) {
    fix(`quest ${q!.id}: no room for the choice in ${d.id} after ${boss.id} falls; left as it is`);
    return;
  }
  const never = (f: string) => !uses.sets.some((s) => s.flag === f);
  const decided = asked?.objective.ref ?? (isFinal && spec.win.kind === "flag" && never(spec.win.ref) ? spec.win.ref : freeFlag(`${boss.id}_fate_decided`));

  const outcomes = finishing.map((c, i) => {
    const later = chain(d, c.next).flatMap((n) => setsOf(n.do)).filter((f) => !setsOf(c.do).includes(f));
    c.do = [...c.do.filter((a) => !(a.do === "set_flag" && a.ref === decided)), ...[...new Set(later)].filter((f) => f !== decided).map((ref) => act({ do: "set_flag", ref }))];
    const shared = (f: string) => finishing.some((x) => x !== c && [...setsOf(x.do), ...chain(d, x.next).flatMap((n) => setsOf(n.do))].includes(f));
    let own = setsOf(c.do).filter((f) => !shared(f));
    if (!own.length) {
      own = [freeFlag(`${d.id}_${i + 1}`)];
      c.do.push(act({ do: "set_flag", ref: own[0]! }));
    }
    c.do.push(act({ do: "set_flag", ref: decided }));
    return { c, own };
  });
  for (const n of d.nodes) if (n.choices.length && n.choices.every((c) => c.if.length)) for (const c of n.choices) c.if = [];
  d.starts = starts.map((s, i) => (i === starts.length - 1 ? { ...s, if: [] } : s));

  const choiceFlags = new Set(outcomes.flatMap((o) => setsOf(o.c.do)));
  for (const r of spec.rules) {
    const onFall = (r.on === "boss_defeated" && (!r.ref || r.ref === boss.id)) || (defeatAt >= 0 && r.on === "quest_stage" && r.ref === q!.id && r.n === defeatAt + 1);
    if (!onFall || !r.if.some((c) => c.test === "flag" && choiceFlags.has(c.ref))) continue;
    r.on = "flag_set";
    r.ref = decided;
    r.n = 0;
    r.do = r.do.filter((a) => !(a.do === "start_dialogue" && a.ref === d.id));
    fix(`rule ${r.id}: it waits on the choice in ${d.id}, which comes after ${boss.id} falls; it now runs once the choice is made`);
  }
  spec.rules = spec.rules.filter((r) => r.do.length);

  if (isFinal) {
    const closing = outcomes.map((o) => ({ ...o, text: closingText(spec, d, o.c, o.own) }));
    if (defeatAt >= 0 && !asked) {
      for (const r of spec.rules) if (r.on === "quest_stage" && r.ref === q!.id && r.n >= defeatAt + 2) r.n += 1;
      q!.stages.splice(defeatAt + 1, 0, { text: clip(`Choose what happens to ${bossSay(spec, boss)}`, 80), objective: { type: "choice", ref: decided, to: "", n: 1 }, then: [] } as Quest["stages"][number]);
    }
    const fallSets = new Set([...spec.rules.filter((r) => r.on === "boss_defeated" && (!r.ref || r.ref === boss.id)).flatMap((r) => setsOf(r.do)), ...(defeatAt >= 0 ? setsOf(q!.stages[defeatAt]!.then) : [])]);
    if (spec.win.kind === "boss" || (spec.win.kind === "flag" && fallSets.has(spec.win.ref))) spec.win = { ...spec.win, kind: "flag", ref: decided };
    const early: Action[] = [];
    for (const r of spec.rules) {
      if (r.on !== "boss_defeated" || (r.ref && r.ref !== boss.id)) continue;
      early.push(...r.do.filter((a) => a.do === "win"));
      r.do = r.do.filter((a) => a.do !== "win");
    }
    if (defeatAt >= 0) {
      const then = q!.stages[defeatAt]!.then;
      early.push(...then.filter((a) => a.do === "win"));
      q!.stages[defeatAt]!.then = then.filter((a) => a.do !== "win");
    }
    spec.rules = spec.rules.filter((r) => r.do.length);
    const byQuest = spec.win.kind === "quest" && !!q;
    const endings = closing.filter((o) => !spec.rules.some((r) => r.do.some((a) => a.do === "win") && ((r.on === "flag_set" && o.own.includes(r.ref)) || r.if.some((c) => c.test === "flag" && o.own.includes(c.ref)))))
      .map((o) => rule({ id: ruleId(`end_${o.own[0]!}`), on: byQuest ? "quest_done" : "flag_set", ref: byQuest ? q!.id : spec.win.ref, if: [flagIf(o.own[0]!, "is")], do: [act({ do: "win", text: o.text })] }));
    spec.rules.unshift(...endings);
    if (early.length) spec.rules.push(rule({ id: ruleId(`end_${boss.id}`), on: "flag_set", ref: decided, do: [early[0]!] }));
  }

  const fallen = freeFlag(`${boss.id}${FALLEN}`);
  spec.rules.push(
    rule({ id: ruleId(`fell_${boss.id}`), on: "boss_defeated", ref: boss.id, do: [act({ do: "set_flag", ref: fallen })] }),
    rule({ id: ruleId(`open_${d.id}`), on: "timer", n: OPEN_AFTER, if: [flagIf(fallen, "is"), flagIf(decided, "not")], once: false, do: [act({ do: "start_dialogue", ref: d.id })] }),
  );
  fix(`dialogue ${d.id}: nobody could open it; it now opens once ${boss.id} is defeated${isFinal ? `, and the game is won only after the choice (${decided}), with an ending for each option` : ""}`);
}
