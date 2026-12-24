import { describe, expect, it } from "vitest";
import { TEXT_RULES, type GameSpec } from "@gen/spec";
import { textKinds } from "@gen/verify";
import type { Models } from "../providers/types";
import { rowsOf, writeLines, type EditorCall } from "./editor";
import { applyTextFixes, getText, setText } from "./keys";
import { EVERY_VISIT, momentOf } from "./moment";
import { phaseAnswer } from "./phases";
import { factsRead, makeTrue, plainestTrue, untrueOf } from "./truth";
import { settleWhole } from "./whole";
import { bundle, written } from "./written.testkit";

const game = (): GameSpec => {
  const s = written(bundle("2026-12-16/bundles/dry-gulch"));
  s.meta.text = { ...s.meta.text!, rules: TEXT_RULES };
  settleWhole(s);
  return s;
};

interface Seen { label: string; user: string }
type Reply = (label: string, user: string) => unknown;
const caller = (seen: Seen[], reply: Reply): EditorCall => ({
  timeoutMs: 1000, models: { json: async (r: Seen) => { seen.push({ label: r.label, user: r.user }); return reply(r.label, r.user); } } as unknown as Models,
});

const asked = (user: string) => user.split("# Check these\n")[1]!.split(", ").map(Number);
const judge = (bad: (text: string) => boolean): Reply => (label, user) => {
  if (!label.startsWith("text_facts")) return { lines: [] };
  const said = new Map([...user.matchAll(/^(\d+)\. .*?\]: (.*)$/gm)].map((m) => [Number(m[1]), m[2]!]));
  return { lines: asked(user).map((line) => ({ line, claims: "", fault: bad(said.get(line) ?? "") ? "ending" : "none", fact: "The player has lost." })) };
};

describe("the facts read", () => {
  it("covers every line, endings and item text too, and says who has won", async () => {
    const s = game();
    const seen: Seen[] = [];
    const read = await factsRead(caller(seen, judge(() => false)), s);
    const rows = rowsOf(s).filter((r) => r.line.text.trim());
    expect(seen.flatMap((c) => asked(c.user)).sort((a, b) => a - b)).toEqual(rows.map((r) => r.n));
    expect(rows.map((r) => r.line.path)).toEqual(expect.arrayContaining(["open.story.endings[0].text", "lose.text"]));
    expect(rows.some((r) => r.line.kind === "item")).toBe(true);
    expect([...read.passed].sort()).toEqual([...new Set(rows.map((r) => r.line.text))].sort());
    const line = (path: string) => seen[0]!.user.split("\n").find((l) => l.startsWith(`${rows.find((r) => r.line.path === path)!.n}. `))!;
    expect(line("lose.text")).toContain("the player has LOST");
    expect(rows.map((r) => r.line.path)).not.toContain("win.text");
    expect(line("open.story.endings[0].text")).toContain("the game is won");
  });

  it("does not count a line the model skipped as read", async () => {
    const s = game();
    const read = await factsRead(caller([], () => ({ lines: [] })), s);
    expect(read.passed.size + read.failed.size).toBe(0);
  });

  it("tells where the two stand, who \"you\" is and that a greeting is heard on every visit", () => {
    const s = game();
    const jody = s.dialogues.findIndex((d) => d.id === s.npcs.find((n) => n.id === "jody_reed")!.dialogue);
    const where = rowsOf(s).find((r) => r.line.path.startsWith(`dialogues[${jody}]`))!.where;
    expect(where).toContain("Jody Reed and the player are both at the Windmill Lookout");
    expect(where).toContain(EVERY_VISIT);
    expect(momentOf(s, "bosses[0].intro")).toContain(`"you" is ${s.player.name}`);
  });
});

describe("making the lines true", () => {
  const loop = (s: GameSpec, call: EditorCall, rewrites = 2) => makeTrue({
    call: () => call, spec: () => s, put: (f) => { applyTextFixes(s, f); settleWhole(s); }, rewrites, write: (problems) => writeLines(call, s, { label: "text_again", problems }),
  });

  it("reads a rewritten line again and stops when it is true", async () => {
    const s = game();
    setText(s, "lose.text", "Everybody comes home and the lamps are lit.");
    const seen: Seen[] = [];
    const facts = judge((t) => t.includes("lamps are lit"));
    const call = caller(seen, (label, user) => {
      if (label.startsWith("text_facts")) return facts(label, user);
      const n = rowsOf(s).find((r) => r.line.path === "lose.text")!.n;
      expect(user).toContain("The fact: The player has lost.");
      return { lines: [{ line: n, text: "The bridge is still his." }] };
    });
    const done = await loop(s, call);
    expect(s.lose.text).toBe("The bridge is still his.");
    const reads = seen.filter((c) => c.label.startsWith("text_facts"));
    expect(done.unread).toBe(0);
    const last = reads.at(-1)!.user;
    expect(asked(last)).toHaveLength(1);
    expect(last.split("\n").find((l) => l.startsWith(`${asked(last)[0]}. `))).toContain("The bridge is still his.");
  });

  it("puts the plainest true sentence where a losing text stays false, and leaves out what may go", async () => {
    const s = game();
    const di = s.items.findIndex((i) => i.kind === "quest");
    setText(s, "lose.text", "Everybody comes home and the lamps are lit.");
    setText(s, `items[${di}].desc`, "The lamps are lit by this one.");
    const done = await loop(s, caller([], judge((t) => /lamps are lit/.test(t))));
    expect(s.lose.text).toBe("You fell.");
    expect(getText(s, `items[${di}].desc`)).toBe("");
    expect(done.dropped).toBeGreaterThanOrEqual(2);
  });

  it("drops nothing when the read fails, and says how much was not read", async () => {
    const s = game();
    const lines = () => rowsOf(s).map((r) => r.line).filter((l) => l.text.trim() && !untrueOf(s).has(l.path)).map((l) => l.text);
    const before = lines();
    const done = await loop(s, caller([], (label) => { if (label.startsWith("text_facts")) throw new Error("timed out"); return { lines: [] }; }));
    expect(lines()).toEqual(expect.arrayContaining(before));
    expect(done.unread).toBeGreaterThan(before.length / 2);
  });

  it("never leaves win or lose text empty, and keeps a conversation whole", () => {
    const s = game();
    for (const path of ["win.text", "lose.text"]) expect(plainestTrue(s, path)).toMatch(/\w+\.$/);
    for (const l of textKinds(s).filter((x) => x.kind === "dialogue")) expect(plainestTrue(s, l.path), l.path).not.toBeNull();
    const choice = textKinds(s).find((l) => l.kind === "choice")!;
    expect(plainestTrue(s, choice.path)).toBeNull();
  });
});

describe("the shield banner", () => {
  it("names the guards that hold the shield, or the pylons", () => {
    const s = game();
    const boss = s.bosses[0]!;
    const phase = boss.phases.findIndex((p) => p.attacks.some((a) => a.pattern === "shield_phase"));
    expect(phaseAnswer(s, boss.id, phase + 1)).toBe("Defeat the Iron Guards to drop the shield");
    boss.phases[phase]!.attacks.forEach((a) => { a.minion = ""; });
    expect(phaseAnswer(s, boss.id, phase + 1)).toBe("Break the glowing pylons to drop the shield");
  });
});
