import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { mayWarn, plainTip, wrongAdvice } from "./advice";
import { untrueLines } from "./untrue";
import { sameSentence } from "./slips";
import { textKinds } from "./text-style";

const city = (): GameSpec => {
  const s = parseSpec(FIXTURES.open_saltmarrow!);
  s.meta.text = { voice: "plain", density: "lean", rules: 2 };
  return s;
};

function says(s: GameSpec, text: string) {
  const di = s.dialogues.findIndex((d) => s.npcs.some((n) => n.dialogue === d.id));
  s.dialogues[di]!.nodes[0]!.text = text;
  s.dialogues[di]!.nodes[0]!.who = s.npcs.find((n) => n.dialogue === s.dialogues[di]!.id)!.id;
  return { npc: s.npcs.find((n) => n.dialogue === s.dialogues[di]!.id)!, wrong: () => wrongAdvice(s, textKinds(s)).filter((u) => u.path === `dialogues[${di}].nodes[0].text`).map((u) => u.is).join(" ") };
}

describe("advice about a fight", () => {
  it("nobody tells the player how to beat their own people", () => {
    const s = city();
    const foe = s.enemies[0]!;
    const { npc, wrong } = says(s, plainTip(foe));
    npc.faction = foe.faction = s.factions![0]!.id;
    expect(wrong()).toContain("their own people");
    expect(mayWarn(s, npc.id, foe.id)).toBe(false);
  });

  it("standing somewhere safe from a boss who has no safe place is wrong", () => {
    const s = city();
    const boss = s.bosses[0]!;
    boss.phases = [{ ...boss.phases[0]!, attacks: [{ ...boss.phases[0]!.attacks[0]!, pattern: "ring" }] }];
    const { wrong } = says(s, `${boss.name} throws knives in rings. Stand behind the bar.`);
    expect(wrong()).toContain("it does not work");
    expect(says(s, `${boss.name} throws knives in rings. Stand close to a gap.`).wrong()).toBe("");
  });
});

describe("a losing text", () => {
  const wrong = (s: GameSpec, text: string) => { s.lose.text = text; return untrueLines(s, textKinds(s)).filter((u) => u.path === "lose.text").map((u) => u.is).join(" "); };

  it("is not the end when the player gets up again", () => {
    const s = city();
    expect(wrong(s, "You never got up off the bridge.")).toContain("tries again");
    expect(wrong(s, "You went down on the bridge.")).toBe("");
    s.lose.death = "permadeath";
    expect(wrong(s, "You never got up off the bridge.")).toBe("");
  });

  it("does not name who beat the player", () => {
    expect(wrong(city(), "The guards knocked you down on the bridge.")).toContain("who beat the player");
  });
});

describe("one sentence said twice", () => {
  it("is seen through a change of wording, and two parts of a story are not", () => {
    expect(sameSentence("The watch sends Pim, its smallest knight, to light the beacon.", "The warden put out the valley's beacon, and the watch has sent you, its smallest knight.")).toBe(true);
    expect(sameSentence("Old Tamsin kept the lamp lit for forty years.", "The warden put out the valley's beacon.")).toBe(false);
  });
});
