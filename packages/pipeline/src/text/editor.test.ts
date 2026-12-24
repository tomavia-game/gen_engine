import { describe, expect, it } from "vitest";
import { TEXT_RULES } from "@gen/spec";
import type { Models } from "../providers/types";
import { chunks, editText, problemsOf, rowsOf } from "./editor";
import { rewriteText } from "./rewrite";
import { bundle, written } from "./written.testkit";

const game = () => {
  const s = written(bundle("2026-12-16/bundles/dry-gulch"));
  s.meta.text = { ...s.meta.text!, rules: TEXT_RULES };
  return s;
};

interface Seen { label: string; user: string }

function scripted(seen: Seen[], reply: (user: string) => unknown): Models {
  return { json: async (req: { label: string; user: string }) => { seen.push({ label: req.label, user: req.user }); return reply(req.user); } } as unknown as Models;
}

describe("the editor", () => {
  it("reads every line once, conversations kept together", () => {
    const rows = rowsOf(game());
    const parts = chunks(rows, 40);
    expect(parts.flat()).toEqual(rows);
    const talk = (p: string) => /^dialogues\[\d+\]/.exec(p)?.[0];
    parts.forEach((p, i) => { if (i) expect(talk(p[0]!.line.path) ?? "none").not.toBe(talk(parts[i - 1]!.at(-1)!.line.path)); });
  });

  it("may not touch the goal, or drop a line the conversation needs", async () => {
    const s = game();
    const seen: Seen[] = [];
    const rows = rowsOf(s);
    const choice = rows.find((r) => r.line.kind === "choice")!;
    const goal = rows.find((r) => r.line.kind === "goal")!;
    const fixes = await editText({ models: scripted(seen, () => ({ lines: [{ line: choice.n, why: "", text: "" }, { line: goal.n, why: "", text: "Win." }] })), timeoutMs: 1000 }, s, "edit", { label: "text_editor" });
    expect(fixes).toEqual({});
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.map((c) => c.user).join("\n")).not.toContain(`${goal.n}. goal [`);
  });

  it("rewrites a whole game in a bounded number of calls and keeps how it plays", async () => {
    const base = bundle("2026-12-16/bundles/dry-gulch");
    const seen: Seen[] = [];
    const done = await rewriteText(scripted(seen, () => ({ lines: [], events: [], people: [] })), base, { style: { voice: "plain", density: "lean" }, seed: "x" });
    expect(seen.length).toBeLessThanOrEqual(1 + 3 + 1 + 3 + 1);
    expect(done.spec.quests.map((q) => q.stages.map((s) => s.objective))).toEqual(base.quests.map((q) => q.stages.map((s) => s.objective)));
    expect(done.spec.meta.text).toEqual({ voice: "plain", density: "lean", rules: TEXT_RULES });
  });

  it("asks for a rewrite of the lines the checks fail, with the reason", () => {
    const s = game();
    s.dialogues[0]!.nodes[0]!.text = "The city never forgets. Neither do I.";
    expect([...problemsOf(s).keys()]).toContain("dialogues[0].nodes[0].text");
  });
});
