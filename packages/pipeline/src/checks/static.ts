/**
 * Static verification used when @gen/verify is not available (and as a fast
 * pre-check before it): schema, references, view compatibility, region
 * reachability, the lock-and-key solver, win reachability, dialogue
 * reachability and flag use, and the brief's checklist. No playtests.
 */
import {
  ABILITIES, BEATS, LAYOUTS, OBJECT_TYPES, available, parseSpec, type GameSpec, type Issue, type VerifyReport,
} from "@gen/spec";
import { regionOrder, solve } from "../compile/solver";
import { evaluateChecklist, allActions } from "./checklist";
import { collectRefs, refExists } from "./refs";

export function staticIssues(spec: GameSpec): { issues: Issue[]; checklist: VerifyReport["checklist"] } {
  const issues: Issue[] = [];
  const err = (code: string, path: string, message: string, hint?: string) => issues.push({ code, severity: "error", path, message, ...(hint ? { hint } : {}) });
  const warn = (code: string, path: string, message: string, hint?: string) => issues.push({ code, severity: "warn", path, message, ...(hint ? { hint } : {}) });
  const view = spec.meta.view;

  for (const u of collectRefs(spec)) {
    if (!refExists(spec, u.table, u.ref)) err("ref.missing", u.path, `"${u.ref}" is not a known ${u.table}.`, `Use an existing ${u.table} id.`);
  }

  spec.regions.forEach((r, i) => {
    if (!(available(LAYOUTS, view) as string[]).includes(r.layout)) err("view.layout", `regions[${i}].layout`, `Layout ${r.layout} does not work in ${view} view.`);
    r.beats.forEach((b, j) => {
      if (!(available(BEATS, view) as string[]).includes(b.beat)) err("view.beat", `regions[${i}].beats[${j}]`, `Beat ${b.beat} does not work in ${view} view.`);
    });
    if (r.boss && !r.beats.some((b) => b.beat === "boss")) err("boss.no_arena", `regions[${i}].beats`, `Region ${r.id} has boss ${r.boss} but no boss beat.`);
    if (r.beats.some((b) => b.beat === "waves") && !r.waves) err("waves.missing", `regions[${i}].waves`, `Region ${r.id} has a waves beat but no wave settings.`);
  });
  spec.player.abilities.forEach((a, i) => {
    if (!(available(ABILITIES, view) as string[]).includes(a)) err("view.ability", `player.abilities[${i}]`, `Ability ${a} does not work in ${view} view.`);
  });
  spec.objects.forEach((o, i) => {
    if (!(available(OBJECT_TYPES, view) as string[]).includes(o.type)) err("view.object", `objects[${i}].type`, `Object type ${o.type} does not work in ${view} view.`);
  });

  const order = regionOrder(spec);
  spec.regions.forEach((r, i) => {
    if (!order.includes(r.id)) err("region.unreachable", `regions[${i}]`, `No connection leads to region ${r.id}.`, "Add a connection from an earlier region.");
  });

  const s = solve(spec);
  for (const l of s.locked) {
    const i = spec.regions.findIndex((r) => r.id === l.from);
    const j = spec.regions[i]!.connections.findIndex((c) => c.to === l.to);
    err("lock.unopenable", `regions[${i}].connections[${j}].gate`, `The way from ${l.from} to ${l.to} needs ${l.gate.kind} "${l.gate.ref}", which can never be obtained before it.`, "Place the key or ability earlier, or remove the gate.");
  }
  for (const l of s.lockedObjects) {
    const i = spec.objects.findIndex((o) => o.id === l.id);
    warn("lock.object", `objects[${i}].gate`, `Object ${l.id} needs ${l.gate.kind} "${l.gate.ref}", which is never obtainable.`);
  }

  // Win reachability.
  if (spec.win.kind === "boss" && !s.bosses.has(spec.win.ref)) err("win.unreachable", "win", `Final boss ${spec.win.ref} is never reachable.`);
  if (spec.win.kind === "quest") {
    const q = spec.quests.find((x) => x.id === spec.win.ref);
    if (q && !s.quests.has(q.id)) err("win.unreachable", `quests[${spec.quests.indexOf(q)}]`, `Main quest ${q.id} cannot be completed: some objective refers to something unreachable.`, "Make each stage's objective reachable in order.");
  }

  // Dialogue: reachable nodes, and flags that are tested but never set.
  const setFlags = new Set<string>([
    ...allActions(spec).filter((a) => a.do === "set_flag").map((a) => a.ref),
    ...spec.objects.map((o) => o.flag).filter(Boolean),
  ]);
  spec.dialogues.forEach((d, i) => {
    const seen = new Set(d.starts.map((x) => x.node));
    const queue = [...seen];
    while (queue.length) {
      const id = queue.shift()!;
      const n = d.nodes.find((x) => x.id === id);
      for (const nx of [n?.next, ...(n?.choices.map((c) => c.next) ?? [])]) if (nx && nx !== "end" && !seen.has(nx)) (seen.add(nx), queue.push(nx));
    }
    d.nodes.forEach((n, j) => {
      if (!seen.has(n.id)) warn("dialogue.unreachable_node", `dialogues[${i}].nodes[${j}]`, `Node ${n.id} of ${d.id} can never be reached.`);
    });
    d.starts.forEach((st, j) => st.if.forEach((c) => {
      if (c.test === "flag" && c.op === "is" && !setFlags.has(c.ref)) warn("flag.never_set", `dialogues[${i}].starts[${j}]`, `Flag ${c.ref} is tested but never set.`);
    }));
  });
  spec.rules.forEach((r, i) => {
    if (r.on === "flag_set" && !setFlags.has(r.ref)) warn("flag.never_set", `rules[${i}]`, `Rule ${r.id} waits for flag ${r.ref}, which is never set.`);
  });

  // Boss phases.
  spec.bosses.forEach((b, i) => {
    for (let j = 1; j < b.phases.length; j++) {
      if (b.phases[j]!.untilHpPct >= b.phases[j - 1]!.untilHpPct) err("boss.phase_order", `bosses[${i}].phases[${j}]`, `Phase thresholds of ${b.id} must strictly decrease.`);
    }
    if (b.phases[b.phases.length - 1]!.untilHpPct !== 0) err("boss.phase_order", `bosses[${i}].phases`, `The last phase of ${b.id} must end at 0%.`);
  });

  const checklist = evaluateChecklist(spec);
  checklist.forEach((c, i) => {
    if (!c.pass) err("checklist.fail", `brief.checklist[${i}]`, `Requirement not met: ${spec.brief.checklist[i]!.text} (${c.note}).`, checklistHint(spec.brief.checklist[i]!.check));
  });
  return { issues, checklist };
}

function checklistHint(check: string): string {
  switch (check) {
    case "has_choice": return "Give one NPC a dialogue node with two or more choices where at least one choice runs an action (set_flag, give_item...).";
    case "boss_min_phases": return "Give the boss more phases with distinct attack patterns.";
    case "has_ability": return "Add an ability item placed as treasure, or grant the ability from a quest reward.";
    case "has_shop": return "Give an NPC shop entries and a currency.";
    case "has_waves": return "Add a waves beat to an arena region.";
    default: return "Add the missing content.";
  }
}

/** The fallback Verify: static checks only, no code fixes beyond compile's, no playtests. */
export async function staticVerify(spec: GameSpec): Promise<{ spec: GameSpec; report: VerifyReport }> {
  const t0 = Date.now();
  const parsed = parseSpec(spec);
  const { issues, checklist } = staticIssues(parsed);
  return {
    spec: parsed,
    report: { ok: !issues.some((i) => i.severity === "error"), issues, playtests: [], balance: {}, checklist, ms: Date.now() - t0 },
  };
}
