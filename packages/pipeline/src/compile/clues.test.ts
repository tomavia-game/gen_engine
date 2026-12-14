/**
 * Showing a clue to a suspect (#64), on the shipped Pearls in the Snow (hotel-heron): the Wet
 * Ticket ("Show it to Captain Holt") and the Ledger Page ("Show it to Mr. Finch") could be
 * shown to no one.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { buildClueShowing, CLUE_LINE } from "./clues";

const bundle = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url)), "utf8"));
const heron = (): GameSpec => parseSpec(JSON.parse(JSON.stringify(bundle.spec ?? bundle)));
const shows = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.code === "item.show_unbuilt" && !i.fixed);

describe("showing a clue to a suspect (#64)", () => {
  it("verify warns about the two clues nobody can be shown", () => {
    expect(shows(heron()).map((i) => i.path).sort()).toEqual(["items[1].desc", "items[4].desc"]);
  });

  it("Holt and Finch answer when shown their clue, once, and set a caught flag", () => {
    const s = heron();
    const before = staticCheck(s).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);
    const log: string[] = [];
    buildClueShowing(s, (m) => log.push(m));
    const out = parseSpec(s);
    expect(log.filter((l) => l.startsWith("dialogue ")).length).toBe(2);
    expect(log).toContain(`${CLUE_LINE}: Captain Holt answers when shown the Wet Ticket.`);
    for (const [npc, item] of [["captain_holt", "wet_ticket"], ["mr_finch", "ledger_page"]] as const) {
      const d = out.dialogues.find((x) => x.id === out.npcs.find((n) => n.id === npc)!.dialogue)!;
      const st = d.starts[0]!;
      expect(st.if).toEqual(expect.arrayContaining([expect.objectContaining({ test: "has_item", ref: item }), expect.objectContaining({ test: "flag", ref: `caught_${npc}`, op: "not" })]));
      const node = d.nodes.find((n) => n.id === st.node)!;
      expect(node.do.some((a) => a.do === "set_flag" && a.ref === `caught_${npc}`)).toBe(true);
    }
    expect(shows(out)).toEqual([]);
    expect(staticCheck(out).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code).filter((c) => !before.includes(c))).toEqual([]);
  });

  it("drops the sentence when the person named has no conversation", () => {
    const s = heron();
    s.npcs.find((n) => n.id === "captain_holt")!.dialogue = "";
    buildClueShowing(s, () => {});
    expect(s.items.find((i) => i.id === "wet_ticket")!.desc).not.toMatch(/Show it to/);
    expect(s.items.find((i) => i.id === "wet_ticket")!.desc).toMatch(/Boathouse\.$/);
  });
});
