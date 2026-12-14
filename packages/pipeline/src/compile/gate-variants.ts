/**
 * The detective evidence record compiled, with its accusation reached three ways and the gate applied
 * again (for tests): "last" (the accusation's start, unconditioned but for the quest, is the conversation's
 * last start), "choice" (no start: a choice of the greeting leads to it), "next" (no start: the greeting
 * runs straight into it), "only-choice" (the greeting's single choice, "I know who did it", leads to it).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameSpec } from "@gen/spec";
import { compile, type Authoring } from "./compile";
import { gateAccusation } from "./questioning";

/** The flag the stage before the accusation sets. */
export function readyFlag(s: GameSpec): string {
  const q = s.quests.find((x) => x.id === s.win.ref)!;
  return `${q.id}_s${q.stages.length - 1}_done`;
}

export function gateVariant(shape: "last" | "choice" | "next" | "only-choice"): GameSpec {
  const j = JSON.parse(readFileSync(fileURLToPath(new URL("./fixtures/detective-evidence.sections.json", import.meta.url)), "utf8"));
  const s = compile({ seed: j.seed, axes: j.axes, ...j.sections } as Authoring).spec;
  const ready = readyFlag(s);
  const d = s.dialogues.find((x) => x.id === "mrs_crane_talk")!;
  const acc = d.starts.find((st) => st.node === "accuse")!;
  acc.if = acc.if.filter((c) => c.ref !== ready);
  d.starts = d.starts.filter((st) => st !== acc);
  const greet = d.nodes.find((n) => n.id === "repeat")!;
  if (shape === "last") d.starts = [...d.starts.filter((st) => st.if.length), acc];
  else if (shape === "choice") greet.choices = [
    { text: "I am ready to name the thief", next: "accuse", if: [], do: [] },
    { text: "Not yet", next: "end", if: [], do: [] },
  ] as typeof greet.choices;
  else if (shape === "only-choice") greet.choices = [{ text: "I know who did it", next: "accuse", if: [], do: [] }] as typeof greet.choices;
  else greet.next = "accuse";
  gateAccusation(s, [{ d, n: d.nodes.find((n) => n.id === "accuse")! }], ready);
  return parseSpec(s);
}
