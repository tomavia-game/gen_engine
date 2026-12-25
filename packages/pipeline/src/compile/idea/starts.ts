import type { GameSpec } from "@gen/spec";
import type { Fix } from "./types";

const HOLDS = new Set(["has_item", "in_region"]);

export function choicesFirst(spec: GameSpec, fix: Fix): void {
  const asked = new Set(spec.quests.filter((q) => q.main).flatMap((q) => q.stages.filter((s) => s.objective.type === "choice").map((s) => s.objective.ref)));
  for (const d of spec.dialogues) for (const flag of asked) {
    const node = d.nodes.find((n) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === flag)))?.id;
    const at = d.starts.findIndex((s) => s.node === node);
    const hiding = d.starts.findIndex((s) => s.if.some((c) => HOLDS.has(c.test) && c.op !== "not"));
    if (!node || hiding < 0 || hiding >= at) continue;
    const [start] = d.starts.splice(at, 1);
    const open = start!.if.some((c) => c.test === "flag" && c.ref === flag);
    d.starts.splice(hiding, 0, open ? start! : { ...start!, if: [...start!.if, { test: "flag", ref: flag, op: "not", n: 0 }] });
    if (at === d.starts.length - 1 && !start!.if.length) d.starts.push(start!);
    fix(`dialogue ${d.id}: the question the main quest waits for is asked before anything said later`);
  }
}
