import { describe, expect, it } from "vitest";
import { TEXT_RULES, parseSpec } from "@gen/spec";
import type { Models } from "../providers/types";
import { mayWarn, plainTip } from "@gen/verify";
import { chunks, coldRead, placeTips, problemsOf, rowsOf, writeLines, TIP_NODE } from "./editor";
import { setText } from "./keys";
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

  it("may not drop a line the conversation needs", async () => {
    const s = game();
    const seen: Seen[] = [];
    const choice = rowsOf(s).find((r) => r.line.kind === "choice")!;
    const fixes = await writeLines({ models: scripted(seen, () => ({ lines: [{ line: choice.n, text: "" }] })), timeoutMs: 1000 }, s, { label: "text_rewrite" });
    expect(fixes).toEqual({});
    expect(seen.length).toBeGreaterThan(0);
  });

  it("reads the game cold: the speaker and the words, and none of the facts", async () => {
    const s = game();
    const seen: Seen[] = [];
    const line = rowsOf(s).find((r) => r.line.kind === "dialogue")!;
    const found = await coldRead({ models: scripted(seen, () => ({ lines: [{ line: line.n, fault: "clerk" }, { line: 9999, fault: "lost" }] })), timeoutMs: 1000 }, s);
    expect([...found.keys()]).toEqual([line.line.path]);
    expect(found.get(line.line.path)![0]).toContain("react");
    expect(seen[0]!.user).toMatch(new RegExp(`${line.line.speaker}[^:]*: `));
    expect(seen[0]!.user).toContain(line.line.text);
    expect(seen[0]!.user).not.toContain("opens the talk");
  });

  it("rewrites a whole game in a bounded number of calls and keeps how it plays", async () => {
    const base = bundle("2026-12-16/bundles/dry-gulch");
    const seen: Seen[] = [];
    const done = await rewriteText(scripted(seen, () => ({ lines: [], breath: "", events: [], people: [], tips: [] })), base, { style: { voice: "plain", density: "lean" }, seed: "x" });
    expect(seen.length).toBeLessThanOrEqual(1 + 3 + 2 * 2 + 2 * 3 + 2);
    expect(done.spec.quests.map((q) => q.stages.map((s) => s.objective))).toEqual(base.quests.map((q) => q.stages.map((s) => s.objective)));
    expect(done.spec.meta.text).toEqual({ voice: "plain", density: "lean", rules: TEXT_RULES });
  });

  it("asks for a rewrite of the lines the checks fail, with the reason", () => {
    const s = game();
    s.dialogues[0]!.nodes[0]!.text = "The city never forgets. Neither do I.";
    expect([...problemsOf(s).keys()]).toContain("dialogues[0].nodes[0].text");
  });

  it("gives a tip a line of its own after its speaker's first meeting, once, and none in a bare game", () => {
    const s = game();
    const givers = s.npcs.filter((n) => s.dialogues.some((d) => d.id === n.dialogue)).flatMap((n) => {
      const foe = s.enemies.find((e) => mayWarn(s, n.id, e.id));
      return foe ? [{ who: n.name, tip: plainTip(foe) }] : [];
    });
    const bare = structuredClone(s);
    bare.meta.text!.density = "bare";
    expect(placeTips(bare, givers)).toBe(0);
    const placed = placeTips(s, givers);
    expect(placed).toBeGreaterThan(0);
    expect(placeTips(s, givers)).toBe(0);
    const d = s.dialogues.find((x) => x.nodes.some((n) => n.id === TIP_NODE))!;
    const node = d.nodes.find((n) => n.id === TIP_NODE)!;
    const owner = s.npcs.find((n) => n.dialogue === d.id)!;
    expect(node).toMatchObject({ text: givers.find((g) => g.who === owner.name)!.tip, next: "end" });
    expect(d.starts.find((x) => x.if.some((c) => c.test === "flag" && c.ref === `told_${owner.id}` && c.op === "is"))).toBeDefined();
    expect(d.nodes.filter((n) => n.next === TIP_NODE)).toHaveLength(1);
    expect(() => parseSpec(s)).not.toThrow();
  });

  it("tells the writer and the cold reader what the player has just done, and offers a good old line to keep", async () => {
    const s = game();
    const good = rowsOf(s).find((r) => r.line.kind === "dialogue")!;
    setText(s, good.line.path, "They took my son off the porch. I heard the horses.");
    const seen: Seen[] = [];
    const models = scripted(seen, () => ({ lines: [] }));
    await writeLines({ models, timeoutMs: 1000 }, s, { label: "text_rewrite" });
    await coldRead({ models, timeoutMs: 1000 }, s);
    const [write, read] = [seen.filter((x) => x.label.startsWith("text_rewrite")).map((x) => x.user).join("\n"), seen.at(-1)!.user];
    expect(write).toContain("the player has just done 1.1");
    expect(write.split("\n").find((l) => l.startsWith(`${good.n}. `))).toContain("may stay");
    expect(read).toContain("1.1 ");
    expect(read).toContain("the player has just done 1.1");
  });

  it("sends back a fight tip that stands where a choice is offered", () => {
    const s = game();
    const di = s.dialogues.findIndex((d) => d.nodes.some((n) => n.choices.length > 1));
    const ni = s.dialogues[di]!.nodes.findIndex((n) => n.choices.length > 1);
    const node = s.dialogues[di]!.nodes[ni]!;
    node.text = `A ${s.enemies[0]!.name} blocks from the front. Hit it after it swings.`;
    expect(problemsOf(s).get(`dialogues[${di}].nodes[${ni}].text`)?.join(" ")).toContain(node.choices[0]!.text);
    node.text = "Take one of these with you.";
    expect(problemsOf(s).get(`dialogues[${di}].nodes[${ni}].text`)?.join(" ") ?? "").not.toContain("Ask for that choice");
  });
});
