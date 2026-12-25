import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { textKinds } from "@gen/verify";
import { jobsOf, momentOf, timeline } from "./moment";
import { phaseAnswer } from "./phases";

const fox = () => parseSpec(FIXTURES.top_lanternfox!);

describe("the moment a line is heard", () => {
  it("lists the jobs in the order they are played, with every step", () => {
    const s = fox();
    const jobs = jobsOf(s);
    expect(jobs.map((j) => j.n)).toEqual(s.quests.map((_, i) => i + 1));
    const told = timeline(s);
    for (const j of jobs) for (let i = 0; i < j.quest.stages.length; i++) expect(told).toContain(`${j.n}.${i + 1} `);
  });

  it("says which answer a line follows, and what a choice answers", () => {
    const s = fox();
    const di = s.dialogues.findIndex((d) => d.nodes.some((n) => n.choices.some((c) => d.nodes.some((x) => x.id === c.next))));
    const d = s.dialogues[di]!;
    const ni = d.nodes.findIndex((n) => n.choices.some((c) => d.nodes.some((x) => x.id === c.next)));
    const choice = d.nodes[ni]!.choices.find((c) => d.nodes.some((x) => x.id === c.next))!;
    const reply = d.nodes.findIndex((x) => x.id === choice.next);
    expect(momentOf(s, `dialogues[${di}].nodes[${reply}].text`)).toContain("the player has just answered");
    expect(momentOf(s, `dialogues[${di}].nodes[${ni}].choices[0].text`)).toBe(`the player answers "${d.nodes[ni]!.text}"`);
  });

  it("knows the moment of every spoken line in every fixture", () => {
    for (const f of Object.values(FIXTURES)) {
      const s = parseSpec(f!);
      for (const l of textKinds(s)) if (l.kind === "dialogue" || l.kind === "call") expect(momentOf(s, l.path), l.path).toBeTruthy();
    }
  });

  it("answers a boss's new phase with what is new in it", () => {
    const s = fox();
    const boss = s.bosses.find((b) => b.phases.length > 1)!;
    boss.phases[0]!.attacks = [{ ...boss.phases[0]!.attacks[0]!, pattern: "aimed_burst" }];
    boss.phases[1]!.attacks = [{ ...boss.phases[0]!.attacks[0]!, pattern: "aimed_burst" }, { ...boss.phases[0]!.attacks[0]!, pattern: "laser_sweep" }];
    expect(phaseAnswer(s, boss.id, 2)).toBe("Get off the painted line");
  });
});
