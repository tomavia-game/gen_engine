import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { endsCutOff, parseSpec, type GameSpec } from "@gen/spec";
import { dropStale, refreshText } from "./stale";
import { enforcePlainText, goalTemplate, noJump, questTitleTemplate, trimToSentences } from "./templates";
import { goneNames, saysJump } from "@gen/verify";
import { FIXTURES } from "@gen/spec/fixtures";
import { clip } from "../util/text";

/** A stored game of the study of 2026-12-14. */
const study = (slug: string): GameSpec => {
  const url = new URL(`../../../../docs/study/2026-12-14/bundles/${slug}.json`, import.meta.url);
  return parseSpec(JSON.parse(readFileSync(fileURLToPath(url), "utf8")).spec);
};
/** Pearls in the Snow (hotel-heron): the game whose lines were cut at "Mr." (#65). */
const hotel = () => study("hotel-heron");

describe("sentences with titles (#65)", () => {
  it("dropStale removes a whole sentence, not the part after Mr.", () => {
    const win = "You accused Mr. Finch. He hid the Pearl Necklace in the ice. Mrs. Hale can finally sleep, and the hotel is safe.";
    expect(dropStale(win, ["Pearl Necklace"])).toBe("You accused Mr. Finch. Mrs. Hale can finally sleep, and the hotel is safe.");
    expect(dropStale("You named Mr. Finch. Case closed.", ["Storm Lantern"])).toBe("You named Mr. Finch. Case closed.");
  });

  it("trimToSentences keeps a title with its name", () => {
    expect(trimToSentences("You named Mr. Finch. Case closed. The pearls are home and the guests can go.", 40)).toBe("You named Mr. Finch. Case closed.");
  });

  it("clip never leaves a quest title ending in a title", () => {
    const t = clip("Find the Ledger Page at the Room of Mr. Finch", 44);
    expect(t).not.toMatch(/\b(Mr|Mrs|Dr|of|the)\.?$/);
    expect(endsCutOff(t)).toBe(false);
  });

  it("the hotel's goal and quest title from templates have an object and no cut", () => {
    const s = hotel();
    const goal = goalTemplate(s);
    expect(goal).not.toBe("Decide what to do.");
    expect(endsCutOff(goal)).toBe(false);
    const title = questTitleTemplate(s, 0);
    expect(title).toBe("Find the Ledger Page");
    expect(endsCutOff(title)).toBe(false);
  });
});

describe("clipped model strings (#93)", () => {
  it("clip ends on a sentence or a whole phrase, never a dangling word", () => {
    // Study strings: the intake summary (200), meta.tone (80), the plan pitch (400) all go through clip.
    // The study's tones were cut at 80 mid-phrase; with their (unknown) endings restored, clip ends at the clause before.
    const tones: [string, string][] = [
      ["Gritty 1930s harbour noir: foggy, violent, hard-boiled revenge with blunt fists and bad jokes", "Gritty 1930s harbour noir: foggy, violent"],
      ["Quiet, secretive and tense: dim brass rooms, soft ticking, sudden mechanical snaps", "Quiet, secretive and tense: dim brass rooms, soft ticking"],
      ["Rainy, neon-lit and tense, with a hopeful heart: small kindnesses against a cold city", "Rainy, neon-lit and tense, with a hopeful heart"],
      ["Cold, quiet and suspenseful, with polite guests, crackling fires and sharp tongues", "Cold, quiet and suspenseful, with polite guests"],
    ];
    for (const [tone, want] of tones) expect(clip(tone, 80)).toBe(want);
    expect(endsCutOff(clip("Soft ticking, sudden mechanical shocks and a brave little mouse", 30))).toBe(false);
    const pitch = "Hold the ice station through the storm. Find the lost signal while Dag Rusk, the ship's quartermaster, works to be the only one who leaves alive.";
    // One short sentence is under MIN_SENTENCE_SHARE of 120, so the clip keeps words up to the last clause.
    expect(clip(pitch, 120)).toBe("Hold the ice station through the storm. Find the lost signal while Dag Rusk, the ship's quartermaster");
    expect(clip("Give it to Sal (his crew fights beside you in the Cannery, he takes half the money)", 80, { clause: true })).toBe("Give it to Sal (his crew fights beside you in the Cannery)");
  });
});

describe("briefing after a rebuilt main quest (#118)", () => {
  it("intro lines never repeat the goal or each other (Tick Tock Climb: one defeat stage)", () => {
    const s = study("clockwork-mouse");
    refreshText(s, structuredClone(s), { restructured: true });
    const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const lines = [s.text.goal, ...s.text.intro].map(norm);
    expect(new Set(lines).size).toBe(lines.length);
    expect(s.text.intro.length).toBeGreaterThan(0);
  });

  it("drops an intro line that only repeats the goal", () => {
    const s = study("clockwork-mouse");
    s.text.intro = [s.text.goal, s.text.goal];
    refreshText(s, structuredClone(s));
    expect(s.text.intro).not.toContain(s.text.goal);
    expect(s.text.intro.length).toBe(1);
  });
});

describe("moves and signs in The Drowned Archive (#122)", () => {
  it("the template step says dodge for jump and drops the sign's repeat of the banner", () => {
    const s = study("drowned-archive");
    enforcePlainText(s);
    expect(s.bosses[0]!.phases[2]!.bark).toBe("No more games. Dodge out of the way when I slam, and dodge my bombs!");
    const sign = s.objects.find((o) => o.type === "sign" && o.region === "ink_vault")!;
    // The sign's second sentence leans on the first, so the banner gives way to the region's name.
    expect(sign.text).toBe("Beat the Archive Golem for the Vault Key. The Warden's door needs it.");
    expect(s.regions.find((r) => r.id === "ink_vault")!.intro).toBe("Ink Vault");
  });
});

describe("one toast per event in Pearls in the Snow (#120)", () => {
  it("drops the rule's toast that repeats the stage's", () => {
    const s = hotel();
    const rule = () => s.rules.find((r) => r.id === "vane_lie_broken")!;
    expect(rule().do.some((a) => a.do === "toast")).toBe(true);
    enforcePlainText(s);
    expect(rule().do.map((a) => a.do)).toEqual(["open", "set_music"]);
    expect(s.quests[0]!.stages[2]!.then.filter((a) => a.do === "toast").map((a) => a.text)).toEqual(["Lady Vane lied. Her door is open."]);
  });
});

describe("review fixes (d10)", () => {
  const fox = () => structuredClone(FIXTURES.top_lanternfox!) as GameSpec;

  it("noJump: never inside the spec's names, never where something must be crossed", () => {
    const s = fox();
    s.items[0]!.name = "Jump Boots";
    s.npcs[0]!.name = "Jumping Jack";
    expect(noJump("Jumping Jack sells Jump Boots. Jump out of the way when I slam!", s)).toBe("Jumping Jack sells Jump Boots. Dodge out of the way when I slam!");
    expect(noJump("Jump over the pit.", s)).toBe("Jump over the pit.");
    expect(saysJump(s, "Jumping Jack sells Jump Boots.")).toBe(false);
    expect(saysJump(s, "Jump over the pit.")).toBe(true); // left as written, and still warned
  });

  it("questTitleTemplate cuts only at a place phrase outside the spec's names", () => {
    const s = fox();
    s.items.find((i) => i.id === "letter_fen")!.name = "Letter in a Bottle";
    s.npcs.find((n) => n.id === "postmaster_ode")!.name = "Ode";
    const q = s.quests.find((x) => x.id === "the_route")!;
    q.stages = [{ ...q.stages[1]!, objective: { ...q.stages[1]!.objective, to: "postmaster_ode" } }];
    expect(questTitleTemplate(s, s.quests.indexOf(q))).toBe("Bring the Letter in a Bottle to Ode");
  });

  it("a cut quest's instruction-shaped title is not a stale name; a real name is", () => {
    const before = fox();
    const route = before.quests.find((x) => x.id === "the_route")!;
    before.quests.push({ ...structuredClone(route), id: "chat", title: "Talk to Ode", main: false }, { ...structuredClone(route), id: "moth", title: "The Moth Errand", main: false });
    const gone = goneNames(before, fox());
    expect(gone).not.toContain("Talk to Ode");
    expect(gone).toContain("The Moth Errand");
    expect(dropStale("Talk to Ode at the Post Office. He has three letters.", gone)).toBe("Talk to Ode at the Post Office. He has three letters.");
  });
});

describe("text.cut_off never buys a model call by itself (code review B5)", () => {
  it("paidIssues drops cut_off and keeps the rest", async () => {
    const { paidIssues } = await import("./pass");
    const issue = (code: string) => ({ code, path: "text.goal", message: "", hint: "" }) as Parameters<typeof paidIssues>[0][number];
    expect(paidIssues([issue("text.cut_off")])).toEqual([]);
    expect(paidIssues([issue("text.cut_off"), issue("text.goal_vague")]).map((i) => i.code)).toEqual(["text.goal_vague"]);
  });
});
