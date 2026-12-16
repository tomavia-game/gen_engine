/**
 * Round B's detective hotel (job 8spgc25rcdqj69pp), compiled from its authored sections: the faults
 * that made it fail on the live build, one test each.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runStatic, verify } from "@gen/verify";
import { compile, type Authoring } from "./compile";
import { coreLost, coreOf } from "../stages/core";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, "fixtures/hotel-b.sections.json"), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}
const errors = (spec: Parameters<typeof runStatic>[0]) => runStatic(spec).issues.filter((i) => i.severity === "error" && !i.fixed);

describe("round B's detective hotel", () => {
  it("showing the Pawn Ticket to Lucy early does not spend it: no softlock", () => {
    const r = compile(authored());
    const lucy = r.spec.dialogues.find((d) => d.id === "lucy_crane_talk")!;
    expect(lucy.nodes.flatMap((n) => n.do).some((a) => a.do === "take_item" && a.ref === "pawn_ticket")).toBe(false);
    expect(errors(r.spec).filter((i) => i.code === "progress.softlock").map((i) => i.message)).toEqual([]);
  });
});

describe("round B's detective hotel: the accusation", () => {
  it("the final choice is offered in the Dining Room, the right name passes it and wrong names lose", () => {
    const r = compile(authored());
    const q = r.spec.quests.find((x) => x.id === "find_pearls")!;
    expect(q.stages[q.stages.length - 1]!.objective).toMatchObject({ type: "choice", ref: "accusation_made" });
    const ada = r.spec.dialogues.find((d) => d.id === "ada_finch_talk")!;
    // Five guests, so two pages: every guest can be named (#36), one name passes and every other name loses.
    const pages = ada.nodes.filter((n) => /^accuse(_\d+)?$/.test(n.id));
    expect(pages.length).toBe(2);
    const names = pages.flatMap((n) => n.choices).filter((c) => c.text.startsWith("Name "));
    expect(names.map((c) => c.text).sort()).toEqual(["Name Colonel Bray", "Name Dr. Moss", "Name Lucy Crane", "Name Tomas Reed", "Name Vera Lind"]);
    expect(names.filter((c) => c.do.some((a) => a.ref === "accusation_made")).map((c) => c.text)).toEqual(["Name Vera Lind"]);
    expect(names.filter((c) => c.do.some((a) => a.do === "lose")).length).toBe(names.length - 1);
    // "Someone else" turns the page and from the last page comes back to the first.
    expect(pages.map((n) => n.choices.find((c) => c.text === "Someone else")?.next)).toEqual(["accuse_2", "accuse"]);
    expect(errors(r.spec).map((i) => i.code)).toEqual([]);
  });
});

describe("round B's detective hotel: the core is the story, not hazards", () => {
  it("with a recipe that lists hazards, the core holds the people, the accusation and the shape, and no challenge beat", () => {
    const r = compile(authored());
    const core = coreOf(r.spec, { genre: "stealth_puzzle" });
    expect(core.beats).toEqual([]);
    expect(core.story?.choice).toBe(true);
    expect(core.story?.minPeople).toBeGreaterThanOrEqual(3);
    // A result that only lost its hazards has not lost the core (the live build refused the spine for "no hazards are left").
    const s = structuredClone(r.spec);
    for (const reg of s.regions) reg.beats = reg.beats.filter((b) => b.beat !== "hazards");
    expect(coreLost(core, s)).toEqual([]);
  });
});

describe("round B's detective hotel: never a quiet talk", () => {
  it("with nobody to hold it, the accusation is not attached, compile says why, and the choice stage stays a choice", () => {
    const a = authored();
    // No conversation anywhere but the giver's: no person in the Dining Room, no suspects to name.
    const sk = a.skeleton as unknown as { npcs: { id: string; region: string }[] };
    const keep = new Set(["mrs_gray"]);
    sk.npcs = sk.npcs.filter((n) => keep.has(n.id));
    const r = compile(a);
    expect(r.repairs.some((x) => /the final choice \(accusation_made\) is offered by no conversation and could not be attached/.test(x))).toBe(true);
    const q = r.spec.quests.find((x) => x.id === "find_pearls")!;
    expect(q.stages[q.stages.length - 1]!.objective.type).toBe("choice");
  });

  it("the creator is told who now asks for the accusation", () => {
    const r = compile(authored());
    expect(r.repairs).toContain("The final accusation is asked by Ada Finch: name the culprit to them once the last clue is found; a wrong name loses.");
  });
});

describe("round B's detective hotel: the bots on the world it failed on (#170)", () => {
  it("the Guest Wing has two block-and-plate puzzles, and the bot solves each with its own block: every playtest wins on the recorded seed", async () => {
    // The live job failed after its first full run softlocked at "blocked by flag guest_wing_seal_9": for any plate
    // the bot took the first push block of the place, which here stands in the other puzzle's room.
    const r = compile(authored());
    const { report } = await verify(r.spec, { seeds: [r.spec.meta.seed], noBalance: true });
    expect(report.playtests.length).toBeGreaterThan(0);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code)).toEqual([]);
  }, 120_000);
});
