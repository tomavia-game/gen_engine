/**
 * A `win` action that fires in the very conversation that finishes the win quest (the detective case of
 * 2026-12-14: naming the thief leads to a node that sets the final choice stage's flag and runs `win`).
 * The action ends the game a moment before the quest completes, so the declared win condition never holds
 * and verify reports `win.unreachable` on a game that is won by playing it; the repair ladder then cuts the
 * game down. The quest's completion already wins, so the action is redundant: it is dropped, and its
 * closing line becomes the win text when it says more than the spec's own.
 */
import type { Action, GameSpec } from "@gen/spec";

/** Flags whose setting finishes the win quest: its last stage's choice flag. */
function finishingFlags(spec: GameSpec): Set<string> {
  const flags = new Set<string>();
  if (spec.win.kind !== "quest") return flags;
  const q = spec.quests.find((x) => x.id === spec.win.ref);
  const last = q?.stages[q.stages.length - 1];
  if (last?.objective.type === "choice" && last.objective.ref) flags.add(last.objective.ref);
  return flags;
}

const sets = (acts: Action[], flags: Set<string>) => acts.some((a) => a.do === "set_flag" && flags.has(a.ref));

export function dropShadowingWins(spec: GameSpec, fix: (msg: string) => void = () => {}): string[] {
  if (spec.open) return [];
  const flags = finishingFlags(spec);
  if (!flags.size) return [];
  const changes: string[] = [];
  const drop = (acts: Action[], where: string): Action[] => {
    const win = acts.find((a) => a.do === "win");
    if (!win) return acts;
    if (win.text && win.text.length > (spec.win.text?.length ?? 0) / 2) spec.win.text = win.text;
    const msg = `${where}: its win action was dropped; finishing the win quest there already wins`;
    changes.push(msg);
    fix(msg);
    return acts.filter((a) => a.do !== "win");
  };
  for (const d of spec.dialogues) {
    // Nodes reached from an option that sets the flag, and nodes or options that set it themselves.
    const after = new Set(d.nodes.flatMap((n) => n.choices.filter((c) => sets(c.do, flags)).map((c) => c.next)));
    for (const n of d.nodes) {
      if (sets(n.do, flags) || after.has(n.id)) n.do = drop(n.do, `dialogue ${d.id} node ${n.id}`);
      for (const c of n.choices) if (sets(c.do, flags)) c.do = drop(c.do, `dialogue ${d.id} node ${n.id}`);
    }
  }
  return changes;
}
