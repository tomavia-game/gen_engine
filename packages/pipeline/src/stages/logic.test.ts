/** The logic rung (stages/logic.ts) on the detective game of 2026-12-14, with a condition nothing can satisfy. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { GameSpec, Issue } from "@gen/spec";
import { runStatic } from "@gen/verify";
import { compile, type Authoring } from "../compile/compile";
import { logicFix, logicOnly } from "./logic";

function detective(): GameSpec {
  const j = JSON.parse(readFileSync(path.join(__dirname, "../compile/fixtures/detective-pair.sections.json"), "utf8"));
  return compile({ seed: j.seed, axes: j.axes, ...j.sections } as Authoring).spec;
}
const errors = (s: GameSpec) => runStatic(s).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);

describe("logic rung", () => {
  it("drops a start condition nothing can satisfy, keeping every person and place, and the game is winnable again", () => {
    const spec = detective();
    const ada = spec.dialogues.find((d) => d.id === "ada")!;
    ada.starts.find((st) => st.node === "name_guest")!.if.push({ test: "flag", ref: "ada_trusts_you", op: "is", n: 0 });
    ada.nodes.find((n) => n.id === "last_names")!.choices[0]!.if.push({ test: "has_item", ref: "first_draft", op: "ge", n: 3 });
    expect(errors(spec)).toContain("win.unreachable");
    const r = logicFix.apply(spec);
    expect(r.changes).toEqual([
      "conversation ada (start 2, name_guest) no longer waits for flag ada_trusts_you, which nothing sets",
      'the option "Name Nell" in ada no longer waits for 3 first_draft, more than the player can ever hold',
    ]);
    expect(errors(r.spec)).not.toContain("win.unreachable");
    expect(r.spec.npcs.length).toBe(spec.npcs.length);
    expect(r.spec.regions.length).toBe(spec.regions.length);
  });

  it("leaves a game whose conditions can all be met alone", () => {
    expect(logicFix.apply(detective()).changes).toEqual([]);
  });

  it("calls a set of blocking issues logic-only when every one is a logic fault or follows from one", () => {
    const i = (code: string): Issue => ({ code, severity: "error", path: "", message: "" });
    expect(logicOnly([i("win.unreachable"), i("playtest.softlock")])).toBe(true);
    expect(logicOnly([i("playtest.softlock")])).toBe(false);
    expect(logicOnly([i("win.unreachable"), i("playtest.stuck")])).toBe(false);
  });
});
