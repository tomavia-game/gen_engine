import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { openFixture } from "./open/testkit";
import { flagUses } from "./dialogue";
import { verify } from "./pipeline";

/** Study #114 (cannery-row-16): `chose_give_ledger` was read by a bark and an ending and still reported unused. */
function withChoiceFlag(read: "bark" | "ending" | "none"): GameSpec {
  const s = openFixture("open_saltmarrow");
  const d = s.dialogues.find((x) => x.nodes.some((n) => n.choices.length))!;
  const node = d.nodes.find((n) => n.choices.length)!;
  node.choices[0]!.do = [...(node.choices[0]!.do ?? []), { do: "set_flag", ref: "study_gave_ledger" } as never];
  if (read === "bark") s.npcs[0]!.barks = [{ if: [{ test: "flag", ref: "study_gave_ledger" } as never], text: "You gave it away. I will not forget." }];
  if (read === "ending") s.open!.story!.endings[0]!.if = [{ test: "flag", ref: "study_gave_ledger" } as never];
  return s;
}

const unused = async (s: GameSpec) =>
  (await verify(s, { staticOnly: true })).report.issues.filter((i) => i.code === "flag.unused" && i.message.includes("study_gave_ledger"));

describe("flag reads (study #114)", () => {
  it("a flag read only by a bark or only by an ending counts as read", async () => {
    expect(flagUses(withChoiceFlag("bark")).reads.some((r) => r.flag === "study_gave_ledger" && r.path.includes(".barks["))).toBe(true);
    expect(flagUses(withChoiceFlag("ending")).reads.some((r) => r.flag === "study_gave_ledger" && r.path.startsWith("open.story.endings["))).toBe(true);
    expect(await unused(withChoiceFlag("bark"))).toEqual([]);
    expect(await unused(withChoiceFlag("ending"))).toEqual([]);
  });

  it("a flag nothing reads is still reported", async () => {
    expect(await unused(withChoiceFlag("none"))).toHaveLength(1);
  });
});
