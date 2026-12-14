/**
 * mendDecidingChoices: the deciding-choice repair as a pure function a republish can apply to a
 * stored game (round A's Pearls in the Snow, docs/study/2026-12-14/bundles/hotel-heron.json).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { mendDecidingChoices } from "../index";

const pearls = () => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url), "utf8")).spec);

describe("mendDecidingChoices on the stored hotel-heron", () => {
  it("the accusation decides the ending: wrong guests lose with the game's own line, the right one wins, no brackets, one plain sentence", () => {
    const before = pearls();
    expect(staticCheck(before).issues.some((i) => i.code === "choice.decides_nothing")).toBe(true);
    const { spec, changes } = mendDecidingChoices(before);
    expect(spec).not.toBe(before);
    expect(staticCheck(spec).issues.some((i) => i.code === "choice.decides_nothing")).toBe(false);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatch(/^The final choice now decides the ending: choosing anything but "Accuse Mr\. Finch" loses\.$/);
    const pick = spec.dialogues.flatMap((d) => d.nodes).find((n) => n.choices.some((c) => /Accuse/.test(c.text)))!;
    const before0 = before.dialogues.flatMap((d) => d.nodes).find((n) => n.id === pick.id && n.choices.some((c) => /Accuse/.test(c.text)))!;
    for (const c of pick.choices) {
      expect(c.text).not.toMatch(/[()]/);
      const lose = c.do.find((a) => a.do === "lose");
      if (/Finch/.test(c.text)) {
        expect(lose).toBeUndefined();
        expect(c.do.some((a) => a.do === "set_flag" && a.ref === "accused")).toBe(true);
      } else {
        expect(lose, c.text).toBeTruthy();
        expect(c.do.some((a) => a.do === "set_flag" && a.ref === "accused"), c.text).toBe(false);
        // The game's own wrong-ending line, where the option led to one.
        const node = before.dialogues.flatMap((d) => d.nodes).find((n) => n.id === before0.choices.find((x) => x.text.startsWith(c.text))?.next);
        if (node && /wrong|innocent|escapes|walks free|slips/i.test(node.text)) expect(lose!.text.startsWith(node.text.trim().slice(0, 30))).toBe(true);
      }
    }
  });

  it("a game with nothing to mend comes back as the same object", () => {
    const s = mendDecidingChoices(pearls()).spec;
    const again = mendDecidingChoices(s);
    expect(again.spec).toBe(s);
    expect(again.changes).toEqual([]);
  });
});
