import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { callsToStep, overnamed, playerNames, tipShares, vaguePhaseBanners, wrongCounts } from "./slips";
import { dropPlayerName, textKinds } from "./text-style";

const city = (): GameSpec => {
  const s = parseSpec(FIXTURES.open_saltmarrow!);
  s.meta.text = { voice: "plain", density: "lean", rules: 2 };
  s.player.name = "Bruno Achterberg";
  return s;
};

describe("slips a whole game makes", () => {
  it("lets one meeting, the opponent and one alarm say the player's name, by any part of it", () => {
    const s = city();
    expect(playerNames(s)).toEqual(["Bruno Achterberg", "Achterberg", "Bruno"]);
    const line = (kind: "dialogue" | "boss" | "call", speaker: string, text: string) => ({ path: text, text, kind, spoken: true, speaker });
    const lines = [
      line("dialogue", "Ana", "Bruno, they took the boat."), line("dialogue", "Bo", "You came, Achterberg."), line("boss", "Kerr", "Go home, Bruno."), line("boss", "Kerr", "This is my bridge, Bruno."),
      line("call", "Ana", "Bruno, the boat is burning."), line("call", "Bo", "They found her, Bruno."), line("dialogue", "Bo", "Nobody told us."),
    ];
    expect(overnamed(s, lines).map((l) => l.text)).toEqual(["You came, Achterberg.", "This is my bridge, Bruno.", "Bruno, the boat is burning."]);
  });

  it("takes the name out where the sentence stands without it", () => {
    const s = city();
    expect(dropPlayerName(s, "Please, Bruno, not on my bridge.")).toBe("Please, not on my bridge.");
    expect(dropPlayerName(s, "Bruno, the boat is burning.")).toBe("The boat is burning.");
    expect(dropPlayerName(s, "Nobody asked Bruno to come.")).toBe("Nobody asked Bruno to come.");
    expect(dropPlayerName(s, "Hello, Bruno.")).toBe("Hello, Bruno.");
    expect(dropPlayerName(s, "Welcome to the stable, Mr. Achterberg. The horses are fed.")).toBe("Welcome to the stable. The horses are fed.");
    expect(dropPlayerName(s, "Mr. Achterberg, your horse is here.")).toBe("Your horse is here.");
    expect(dropPlayerName(s, "They all know Mr. Achterberg. He is late.")).toBe("They all know Mr. Achterberg. He is late.");
  });

  it("finds a tip behind something else, and lets a whole tip stand", () => {
    const s = city();
    s.enemies[0]!.name = "River Bull";
    expect(tipShares(s, "Well, there you are. River bulls charge in straight lines, so step aside.")).toBe(true);
    expect(tipShares(s, "The bulls charge in straight lines. Stand somewhere else.")).toBe(false);
    expect(tipShares(s, "You took a boat. The bulls belong to my uncle.")).toBe(false);
  });

  it("finds a count that is not the step's, in digits and in words, and an article before a plural", () => {
    const s = city();
    const item = s.items.find((i) => i.kind !== "currency")!;
    item.name = "Brass Tokens";
    const q = s.quests[0]!;
    q.title = "Eight Tokens for Ana";
    q.stages = [{ ...q.stages[0]!, text: "Collect 8 Brass Tokens", objective: { ...q.stages[0]!.objective, type: "collect", ref: item.id, n: 6 } }];
    for (const o of s.quests.slice(1)) for (const st of o.stages) if (st.objective.ref === item.id) st.objective.ref = "";
    item.desc = "Tokens from the old ferry. Eight are hidden.";
    const at = () => wrongCounts(s).map((c) => c.path);
    expect(at()).toEqual(expect.arrayContaining(["quests[0].title", "quests[0].stages[0].text"]));
    q.title = "Six Tokens for Ana";
    q.stages[0]!.text = "Collect 6 Brass Tokens";
    expect(at().filter((p) => p.startsWith("quests"))).toEqual([]);
    q.stages[0]!.text = "Find a Brass Tokens";
    expect(at()).toContain("quests[0].stages[0].text");
  });

  it("wants a verb on the banner of a boss's new phase", () => {
    const s = city();
    const rule = (text: string) => ({ id: "p2", on: "boss_phase" as const, ref: s.bosses[0]?.id ?? "x", n: 2, if: [], once: true, do: [{ do: "banner" as const, ref: "", n: 0, at: "", text }] });
    s.rules = [rule("Kerr is furious")];
    expect(vaguePhaseBanners(s)).toEqual([{ path: "rules[0].do[0].text", text: "Kerr is furious" }]);
    s.rules = [rule("Get off the painted line")];
    expect(vaguePhaseBanners(s)).toEqual([]);
  });

  it("finds a call that only sends the player to the next place", () => {
    const s = city();
    const place = s.regions[0]!.landmarks[0]!.name.replace(/^the /i, "");
    const call = (text: string) => ({ path: text, text, kind: "call" as const, spoken: true });
    const calls = [call(`Come to the ${place}, I need you.`), call(`They burned the ${place} last night.`)];
    expect(callsToStep(s, calls).map((c) => c.text)).toEqual([calls[0]!.text]);
    expect(textKinds(s).length).toBeGreaterThan(0);
  });
});
