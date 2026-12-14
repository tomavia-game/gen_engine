import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { isFoe, plainTextIssues } from "@gen/verify";
import { directionLine, enforcePlainText, foeLine } from "./templates";
import { characterBriefing } from "./briefing";

/** A stored game of the study of 2026-12-14. */
const study = (slug: string): GameSpec => {
  const url = new URL(`../../../../docs/study/2026-12-14/bundles/${slug}.json`, import.meta.url);
  return parseSpec(JSON.parse(readFileSync(fileURLToPath(url), "utf8")).spec);
};
/** Every line `npc` speaks in their own conversation. */
const linesOf = (s: GameSpec, npc: string) => s.dialogues.flatMap((d) => d.nodes.filter((n) => n.who === npc).map((n) => n.text));
/** The first line `npc` speaks in their own conversation. */
const lineOf = (s: GameSpec, npc: string, k = 0) => {
  const d = s.dialogues.find((x) => x.id === s.npcs.find((n) => n.id === npc)!.dialogue)!;
  return d.nodes.filter((n) => n.who === npc)[k]!.text;
};

describe("who says what (#70)", () => {
  it("Rain Courier: the governor taunts, the law does not give directions, nobody sends you to themselves", () => {
    const s = study("ringside-couriers");
    expect(isFoe(s, "governor_calder")).toBe(true);
    expect(isFoe(s, "roan")).toBe(true); // Spire Security is the law
    expect(isFoe(s, "moss")).toBe(false);
    expect(directionLine(s, "governor_calder")).toBe("I wait at the Governor's Spire. Come and try.");
    const codes = plainTextIssues(s).filter((i) => i.code === "text.self_named" || i.code === "text.foe_directions").length;
    expect(codes).toBeGreaterThanOrEqual(4);
    enforcePlainText(s);
    expect(linesOf(s, "brakka")).toContain("I will send you to Neon Mile to save a clerk named Nell.");
    expect(linesOf(s, "brakka").join(" ")).not.toMatch(/That is me|Talk to Brakka/);
    expect(lineOf(s, "governor_calder")).toBe("I wait at the Governor's Spire. Come and try. Dock Bruisers charge in straight lines, little courier; sidestep, then strike.");
    expect(lineOf(s, "roan")).toBe("Spire Security will stop you. Turn back while you can. Courier, the Mile is mine. Governor Calder wants you caught.");
    // A friend still gives directions.
    expect(lineOf(s, "moss")).toMatch(/^Head on to Neon Mile next, boss!/);
  });

  it("Fog and Rye: Sal does not name himself; Krall and his men threaten", () => {
    const s = study("cannery-row");
    enforcePlainText(s);
    expect(linesOf(s, "sal_moreno")).toContain("Help me clear Pier Row of Krall's men and the Moreno crew backs you.");
    expect(lineOf(s, "victor_krall")).toBe("I wait in Krall Cannery. Come and try. My Bruisers wind up before they charge. Step aside, if you can.");
    expect(lineOf(s, "lou_gatto")).not.toMatch(/Head on to/);
    expect(lineOf(s, "captain_boyle")).not.toMatch(/Head on to/);
  });

  it("Woolwind: the storm ram does not speak of itself in the third person", () => {
    const s = study("sky-shepherd");
    const before = lineOf(s, "rumble");
    expect(before).toMatch(/^Rumble waits here/);
    enforcePlainText(s);
    expect(lineOf(s, "rumble")).toBe("I wait at Storm Crown. Come and try. Storm Wisps chase you, small one. Sprint to outrun them.");
  });

  it("Pearls in the Snow: an instruction is not put in front of a line that already gives it", () => {
    const s = study("hotel-heron");
    const d = s.dialogues.find((x) => x.id === "mrs_hale_talk")!;
    d.nodes[0]!.text = "Inspector, find the Torn Glove in the Guest Wing. It will help you catch a lie.";
    enforcePlainText(s);
    const t = d.nodes[0]!.text;
    expect(t.match(/Torn Glove/g)?.length ?? 0).toBeLessThanOrEqual(1);
    expect(t).toMatch(/It will help you catch a lie\./);
  });

  it("the briefing asks a foe to threaten, not to give directions", () => {
    const s = study("ringside-couriers");
    const line = characterBriefing(s).split("\n").find((l) => l.includes("(roan)"))!;
    expect(line).toContain("is against the player");
    expect(line).not.toContain("Head on to");
    expect(foeLine(s, "roan")).toBe("Spire Security will stop you. Turn back while you can.");
  });

  it("Pearls in the Snow: a line naming a place the game does not have loses that sentence (#120)", () => {
    const s = study("hotel-heron");
    const path = plainTextIssues(s).find((i) => i.code === "text.unknown_place")!.path;
    expect(path).toMatch(/^dialogues\[\d+\]\.nodes\[\d+\]\.text$/);
    enforcePlainText(s);
    const bram = s.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "accuse")!;
    expect(bram.text).toBe("Chief, you have the pearls. Choose with care.");
    expect(plainTextIssues(s).filter((i) => i.code === "text.unknown_place")).toEqual([]);
  });
});
