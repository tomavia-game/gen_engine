import { clockOf, shapeFlags, type Cond, type GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { forEachActionList } from "./view";

export const MAX_NODES_PER_DIALOGUE = 30;
export const MAX_NODES_TOTAL = 250;

export function fixDialogue(ctx: Ctx): void {
  ctx.spec.dialogues.forEach((d, di) => {
    const last = d.starts[d.starts.length - 1];
    if (last && last.if.length) {
      ctx.fixed("dialogue.last_start_conditional", `dialogues[${di}].starts[${d.starts.length - 1}].if`,
        `The last start of ${d.id} had conditions, so talking could open nothing; its conditions were removed.`,
        `Make the last start the fallback line, with no conditions.`);
      last.if = [];
    }
  });
}

const complementary = (a: Cond[], b: Cond[]): boolean => {
  if (a.length !== 1 || b.length !== 1) return false;
  const [x, y] = [a[0]!, b[0]!];
  if (x.test !== y.test || x.ref !== y.ref) return false;
  if (x.test === "flag" || x.test === "has_ability" || x.test === "in_region") {
    return (x.op === "not") !== (y.op === "not");
  }
  return false;
};

export function checkDialogue(ctx: Ctx): void {
  const spec = ctx.spec;
  let total = 0;
  spec.dialogues.forEach((d, di) => {
    const dp = `dialogues[${di}]`;
    total += d.nodes.length;
    const ids = new Map(d.nodes.map((n, i) => [n.id, i] as const));
    const nextOf = (i: number): string[] => {
      const n = d.nodes[i]!;
      return n.choices.length ? n.choices.map((c) => c.next) : [n.next];
    };

    const reached = new Set<number>();
    const stack = d.starts.map((s) => ids.get(s.node)).filter((i): i is number => i !== undefined);
    while (stack.length) {
      const i = stack.pop()!;
      if (reached.has(i)) continue;
      reached.add(i);
      for (const t of nextOf(i)) { const j = ids.get(t); if (j !== undefined) stack.push(j); }
    }
    d.nodes.forEach((n, i) => {
      if (!reached.has(i)) {
        ctx.add("dialogue.unreachable_node", `${dp}.nodes[${i}]`, `Node ${n.id} of ${d.id} is never reached from a start or another node.`,
          `Link to "${n.id}" from a node's next or a choice, add it as a start, or delete it.`);
      }
    });

    const firstOpen = d.starts.findIndex((s) => s.if.length === 0);
    if (firstOpen >= 0 && firstOpen < d.starts.length - 1) {
      ctx.add("dialogue.start_shadowed", `${dp}.starts[${firstOpen + 1}]`,
        `Start ${firstOpen} of ${d.id} has no conditions, so the starts after it are never used.`,
        `Move the unconditional start to the end of starts.`);
    }

    const canEnd = new Set<number>();
    let grew = true;
    while (grew) {
      grew = false;
      d.nodes.forEach((_, i) => {
        if (canEnd.has(i)) return;
        if (nextOf(i).some((t) => t === "end" || (ids.has(t) && canEnd.has(ids.get(t)!)))) { canEnd.add(i); grew = true; }
      });
    }
    d.nodes.forEach((n, i) => {
      if (!canEnd.has(i) && reached.has(i)) {
        ctx.add("dialogue.dead_end", `${dp}.nodes[${i}]`, `From node ${n.id} of ${d.id} the conversation loops and can never reach "end".`,
          `Point ${n.id}'s next (or one of its choices) at "end" or at a node that ends.`);
      }
    });

    d.nodes.forEach((n, i) => {
      if (n.choices.length === 0) return;
      const conditional = n.choices.every((c) => c.if.length > 0);
      if (!conditional) return;
      const covered = n.choices.some((a, x) => n.choices.some((b, y) => x < y && complementary(a.if, b.if)));
      if (!covered) {
        ctx.add("dialogue.choices_may_all_fail", `${dp}.nodes[${i}].choices`,
          `Every choice of node ${n.id} in ${d.id} has conditions, so all of them may be disabled and the player is stuck.`,
          `Give at least one choice no conditions.`);
      }
    });

    if (d.nodes.length > MAX_NODES_PER_DIALOGUE) {
      ctx.add("dialogue.too_many_nodes", `${dp}.nodes`, `${d.id} has ${d.nodes.length} nodes; more than ${MAX_NODES_PER_DIALOGUE} is a lot for one conversation.`,
        `Split it into several dialogues opened by different starts or NPCs.`);
    }
  });
  if (total > MAX_NODES_TOTAL) {
    ctx.add("dialogue.too_many_nodes", "dialogues", `The game has ${total} dialogue nodes; keep it under ${MAX_NODES_TOTAL}.`, `Trim optional conversations.`);
  }

  const opened = new Set(spec.npcs.map((n) => n.dialogue).filter(Boolean));
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "start_dialogue") opened.add(a.ref); }));
  spec.dialogues.forEach((d, di) => {
    if (!opened.has(d.id)) {
      ctx.add("dialogue.unused", `dialogues[${di}]`, `Dialogue ${d.id} is not opened by any NPC or start_dialogue action.`,
        `Set an NPC's dialogue to "${d.id}" or delete it.`);
    }
  });

  checkFlags(ctx);
}

export interface FlagUse {
  flag: string;
  path: string;
  byChoice?: boolean;
}

export function flagUses(spec: GameSpec): { sets: FlagUse[]; reads: FlagUse[] } {
  const sets: FlagUse[] = [];
  const reads: FlagUse[] = [];
  forEachActionList(spec, (arr, path) => arr.forEach((a, i) => {
    if (a.do === "set_flag" && a.ref) sets.push({ flag: a.ref, path: `${path}[${i}]`, byChoice: path.includes(".choices[") });
  }));
  spec.objects.forEach((o, i) => { if (o.flag) sets.push({ flag: o.flag, path: `objects[${i}].flag` }); });
  spec.behaviors.forEach((b, bi) => b.states.forEach((s, si) => {
    for (const key of ["enter", "tick"] as const) s[key].forEach((st, i) => {
      if (st.do === "set_flag" && st.ref) sets.push({ flag: st.ref, path: `behaviors[${bi}].states[${si}].${key}[${i}]` });
    });
    s.transitions.forEach((t, i) => {
      if ((t.when === "flag_set" || t.when === "flag_clear") && t.ref) reads.push({ flag: t.ref, path: `behaviors[${bi}].states[${si}].transitions[${i}]` });
    });
  }));

  const conds = (cs: Cond[], path: string) => cs.forEach((c, i) => { if (c.test === "flag" && c.ref) reads.push({ flag: c.ref, path: `${path}[${i}]` }); });
  spec.dialogues.forEach((d, di) => {
    d.starts.forEach((s, i) => conds(s.if, `dialogues[${di}].starts[${i}].if`));
    d.nodes.forEach((n, ni) => n.choices.forEach((c, ci) => conds(c.if, `dialogues[${di}].nodes[${ni}].choices[${ci}].if`)));
  });
  spec.rules.forEach((r, ri) => {
    conds(r.if, `rules[${ri}].if`);
    if (r.on === "flag_set" && r.ref) reads.push({ flag: r.ref, path: `rules[${ri}].ref` });
  });
  const gate = (g: { kind: string; ref: string } | undefined, path: string) => { if (g?.kind === "flag" && g.ref) reads.push({ flag: g.ref, path }); };
  spec.regions.forEach((r, ri) => r.connections.forEach((c, ci) => gate(c.gate, `regions[${ri}].connections[${ci}].gate`)));
  spec.objects.forEach((o, oi) => gate(o.gate, `objects[${oi}].gate`));
  spec.quests.forEach((q, qi) => q.stages.forEach((s, si) => {
    if (s.objective.type === "choice" && s.objective.ref) reads.push({ flag: s.objective.ref, path: `quests[${qi}].stages[${si}].objective.ref` });
  }));
  if (spec.win.kind === "flag" && spec.win.ref) reads.push({ flag: spec.win.ref, path: "win.ref" });
  spec.npcs.forEach((n, ni) => (n.barks ?? []).forEach((b, bi) => conds(b.if, `npcs[${ni}].barks[${bi}].if`)));
  (spec.endings ?? []).forEach((e, ei) => conds(e.if, `endings[${ei}].if`));
  const clock = clockOf(spec);
  clock?.moments.forEach((m, mi) => { if (m.saved) reads.push({ flag: m.saved, path: `shape.moments[${mi}].saved` }); });
  (spec.open?.story?.endings ?? []).forEach((e, ei) => conds(e.if, `open.story.endings[${ei}].if`));
  return { sets, reads };
}

const COUNTED = /^(?:helped|harmed|saved|lost)_/;
const countedFlags = (spec: GameSpec, flags: string[]): string[] => (spec.endings?.length || spec.shape ? flags.filter((f) => COUNTED.test(f)) : []);

function checkFlags(ctx: Ctx): void {
  const { sets, reads } = flagUses(ctx.spec);
  const setNames = new Set([...sets.map((s) => s.flag), ...shapeFlags(ctx.spec)]);
  const readNames = new Set([...reads.map((r) => r.flag), ...countedFlags(ctx.spec, sets.map((s) => s.flag))]);
  const reported = new Set<string>();
  for (const r of reads) {
    if (setNames.has(r.flag) || reported.has(r.flag)) continue;
    reported.add(r.flag);
    ctx.add("flag.never_set", r.path, `Flag "${r.flag}" is checked here but nothing ever sets it.`,
      `Add { do: "set_flag", ref: "${r.flag}" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "${r.flag}".`);
  }
  for (const s of sets) {
    if (readNames.has(s.flag) || reported.has(s.flag)) continue;
    reported.add(s.flag);
    ctx.add("flag.unused", s.path, `Flag "${s.flag}" is set but nothing reads it, so it has no effect.`,
      `Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag.`);
  }
}
