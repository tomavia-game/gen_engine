/**
 * Conversations nobody can open, and what a written game hangs on them (#170): two local builds of the
 * no-fighting hotel that the ladder refused, compiled from their authored sections.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runStatic } from "@gen/verify";
import { FIXTURES } from "@gen/spec/fixtures";
import { compile, type Authoring } from "./compile";
import { decompile } from "./decompile";
import { reach } from "./orphans";

function authored(name: string): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, `fixtures/${name}.sections.json`), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}
const errors = (spec: Parameters<typeof runStatic>[0]) => runStatic(spec).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);

describe("a game written with conversations nobody can open (hotel, build a)", () => {
  const r = compile(authored("hotel-w4-a"));

  it("a conversation named for an object is opened by using that object", () => {
    const opens = (obj: string, dialogue: string) => r.spec.rules.some((x) => x.on === "interact" && x.ref === obj && x.do.some((a) => a.do === "start_dialogue" && a.ref === dialogue));
    expect(opens("place_cards", "review_place_cards")).toBe(true);
    expect(opens("owners_note", "read_owners_note")).toBe(true);
  });

  it("a narrator's check with no way in: what its lines do happens by itself on the same conditions", () => {
    const auto = r.spec.rules.filter((x) => x.id.startsWith("auto_check_investigation"));
    expect(auto.length).toBeGreaterThan(0);
    expect(auto.some((x) => x.do.some((a) => a.do === "give_item" && a.ref === "desk_lamp"))).toBe(true);
    expect(auto.every((x) => x.on === "timer" && x.once)).toBe(true);
  });

  it("the accusation written in such a conversation is asked by a person, and every conversation left can be opened or does nothing needed", () => {
    expect(r.spec.dialogues.some((d) => d.id === "name_thief_at_table")).toBe(false);
    const host = r.spec.dialogues.find((d) => d.nodes.some((n) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === "accusation_resolved"))))!;
    expect(r.spec.npcs.some((n) => n.dialogue === host.id)).toBe(true);
    expect(reach(r.spec).flags.has("accusation_resolved")).toBe(true);
    expect(r.repairs.some((x) => x.startsWith("The final accusation is asked by"))).toBe(true);
  });

  it("the game can be won: no order-of-play error is left", () => {
    const left = errors(r.spec);
    expect(left).not.toContain("win.unreachable");
    expect(left).not.toContain("quest.stage_unreachable");
    expect(left).not.toContain("quest.choice_flag_unset");
  });
});

describe("a milestone written as a choice stage (hotel, build b)", () => {
  it("a choice in the middle of a quest that nothing reachable offers is left out; the deciding choice at the end is built", () => {
    const r = compile(authored("hotel-w4-b"));
    const q = r.spec.quests.find((x) => x.main)!;
    expect(q.stages.some((st) => st.objective.type === "choice" && st.objective.ref === "wing_inquiry_complete")).toBe(false);
    expect(q.stages[q.stages.length - 1]!.objective).toMatchObject({ type: "choice", ref: "accusation_made" });
    expect(errors(r.spec)).not.toContain("quest.choice_flag_unset");
    expect(r.repairs.some((x) => x.includes("waited on a choice (wing_inquiry_complete)"))).toBe(true);
  });
});

describe("games without these faults", () => {
  it("no fixture has a conversation nobody can open, a dead flag rule that matters or a hollow choice: nothing is repaired", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      if (s.open) continue;
      const d = decompile(s);
      const out = compile({ seed: s.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
      expect(out.repairs.filter((x) => /nobody could open|waited on a choice|nothing the player can reach gave it/.test(x)), name).toEqual([]);
    }
  });
});
