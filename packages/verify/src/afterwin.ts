import type { Cond, GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { forEachActionList } from "./view";

export interface AfterWin {
  path: string;
  what: string;
  quest: string;
  matters: boolean;
}

const COSMETIC: ReadonlySet<string> = new Set(["toast", "banner", "hint", "shake", "set_music", "set_weather", "set_lighting"]);

export function questsThatWin(spec: GameSpec): Set<string> {
  if (spec.open) return new Set();
  const out = new Set(spec.rules.filter((r) => r.on === "quest_done" && r.ref && !r.if.length && r.do.some((a) => a.do === "win")).map((r) => r.ref));
  if (spec.win.kind === "quest" && spec.win.ref) out.add(spec.win.ref);
  return out;
}

const waitsOn = (conds: readonly Cond[], won: ReadonlySet<string>) => conds.find((c) => c.test === "quest" && c.op === "done" && won.has(c.ref))?.ref ?? "";

export function startedByAction(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  forEachActionList(spec, (list) => { for (const a of list) if (a.do === "start_dialogue") out.add(a.ref); });
  return out;
}

export function startAfterWin(spec: GameSpec, dialogue: number, start: number, won = questsThatWin(spec), started = startedByAction(spec)): string {
  const d = spec.dialogues[dialogue]!;
  return !won.size || started.has(d.id) || start === d.starts.length - 1 ? "" : waitsOn(d.starts[start]!.if, won);
}

function nodesFrom(d: GameSpec["dialogues"][number], starts: readonly string[]): Set<string> {
  const seen = new Set<string>();
  const queue = [...starts];
  while (queue.length) {
    const id = queue.pop()!;
    const n = d.nodes.find((x) => x.id === id);
    if (!n || seen.has(id)) continue;
    seen.add(id);
    queue.push(...(n.choices.length ? n.choices.map((c) => c.next) : [n.next]));
  }
  return seen;
}

export function afterWin(spec: GameSpec): AfterWin[] {
  const won = questsThatWin(spec);
  if (!won.size) return [];
  const started = startedByAction(spec);
  const out: AfterWin[] = [];
  spec.dialogues.forEach((d, di) => {
    const dead = d.starts.map((_, si) => startAfterWin(spec, di, si, won, started));
    const heard = nodesFrom(d, d.starts.filter((_, si) => !dead[si]).map((s) => s.node));
    d.starts.forEach((s, si) => {
      if (!dead[si]) return;
      const lost = [...nodesFrom(d, [s.node])].filter((id) => !heard.has(id)).map((id) => d.nodes.find((n) => n.id === id)!);
      const matters = lost.some((n) => n.choices.length > 1 || [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => !COSMETIC.has(a.do)));
      out.push({ path: `dialogues[${di}].starts[${si}]`, what: `the line "${s.node}" of ${d.id}`, quest: dead[si]!, matters });
    });
  });
  spec.objects.forEach((o, i) => {
    if (o.gate?.kind === "quest" && won.has(o.gate.ref)) out.push({ path: `objects[${i}].gate`, what: `the ${o.type} ${o.id}`, quest: o.gate.ref, matters: true });
  });
  return out;
}

export function checkAfterWin(ctx: Ctx): void {
  for (const a of afterWin(ctx.spec)) {
    ctx.add("win.waits_on_win", a.path, `${a.what.charAt(0).toUpperCase()}${a.what.slice(1)} waits for quest ${a.quest} to be done, but the game is won the moment that quest ends: no player ever sees it.`,
      `Open it before the win: wait for an earlier quest or a flag set by a stage of ${a.quest}. A choice belongs in a stage of ${a.quest}, with an ending for each option.`,
      a.matters ? "warn" : "info");
  }
}
