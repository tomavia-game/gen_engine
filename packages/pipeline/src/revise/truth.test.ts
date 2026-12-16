/**
 * The truth gate (truth.ts) on the stored games of the 2026-12-14 study (Straw Sentinel, issues #199 to #201):
 * version 1, version 2 ("nine waves, with the Stag only in the last one") and version 3 ("the beetles attack the
 * pumpkins, and I lose if all are smashed").
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { mechanicPromiseHits } from "@gen/verify";
import { runRevisionDetailed } from "./run";
import { carryCounts, newUntruths, tellsTruth } from "./truth";
import { offeredLines, reviseSetup, triageOut, type EditAnswer } from "./testkit";
import { pathForKey } from "../text/keys";
import type { CheckBossFight } from "./confirm";

vi.setConfig({ testTimeout: 240_000 });

const dir = path.join(__dirname, "../../../../docs/study/2026-12-14-b/data/pumpkin-watch");
const load = (f: string): GameSpec => parseSpec(JSON.parse(readFileSync(path.join(dir, f), "utf8")).spec);
const v1 = load("bundle.json");
const v2 = load("bundle-v2.json");
const v3 = load("bundle-v3.json");
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

/** A text answer that writes `lines` (by spec path) into the offered lines at those paths. */
const writeLines = (spec: GameSpec, lines: Record<string, string>): EditAnswer => (_cur, req) => ({
  rewrites: offeredLines(req).flatMap((l) => {
    const p = pathForKey(spec, l.key);
    return p && lines[p] !== undefined ? [{ key: l.key, text: lines[p]! }] : [];
  }),
});

describe("T1: an edit that promises what the game does not do is not published", () => {
  it("version 3's lose promise about the pumpkins is a new certain finding against version 2 and version 1", () => {
    for (const stored of [v1, v2]) {
      const found = newUntruths(stored, v3);
      const at = found.map((f) => f.hit.path).sort();
      // Stream D's detector is certain of two (the quest line and the intro line); the sign's "Keep one alive or you
      // lose." names nothing, and is caught because this game cannot be lost at all.
      expect(at.filter((p) => !p.startsWith("objects"))).toEqual(["quests[1].desc", "text.intro[2]"]);
      expect(found.filter((f) => f.hit.path.startsWith("objects")).every((f) => /cannot be lost/.test(f.reason))).toBe(true);
      const intro = found.find((f) => f.hit.path === "text.intro[2]")!;
      expect(intro.hit).toMatchObject({ kind: "guard", certain: true, sentence: "If all the pumpkins are smashed, you lose." });
      expect(intro.reason).toContain('"If all the pumpkins are smashed, you lose."');
      expect(intro.reason).toMatch(/nothing ends the game on it/);
      expect(intro.reason.endsWith("Nothing was changed.")).toBe(true);
    }
  });

  it("the same text passes once a rule of the game really does lose", () => {
    const real = clone(v3);
    real.rules.push({ id: "all_pumpkins_gone", on: "flag_set", ref: "pumpkins_gone", n: 0, if: [], do: [{ do: "lose", ref: "", n: 0, at: "", text: "The pumpkins were smashed." }], once: true } as GameSpec["rules"][number]);
    expect(newUntruths(v2, real)).toEqual([]);
  });

  it("end to end: version 3's goal, intro and lose text written by the text pass are refused and cost no edit", async () => {
    // The pumpkins must be in the game for the detector to read them (a promise about pumpkins version 2 does not have
    // is not flagged: see the report). So the stored game is version 3's structure (three pumpkin pylons and the
    // defend side quest) with version 2's text, and the edit's text answer is version 3's actual lines.
    const stored = clone(v3);
    stored.text.goal = v2.text.goal;
    stored.text.intro = [...v2.text.intro];
    stored.lose.text = v2.lose.text;
    stored.quests[1]!.desc = "Guard the Garden Pumpkins in the Pumpkin Patch.";
    expect(newUntruths(stored, stored)).toEqual([]);
    const lines = { "text.goal": v3.text.goal, "text.intro[1]": v3.text.intro[1]!, "text.intro[2]": v3.text.intro[2]!, "lose.text": v3.lose.text };
    const s = reviseSetup(stored, "Rewrite the goal, the intro and the lose text: the beetles attack the pumpkins, and I lose if all the pumpkins are smashed.", triageOut({ areas: ["text"] }), { revise_text: writeLines(stored, lines) });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    // The model did write the promising lines: the gate, not the edit, stopped them.
    expect(s.models.calls).toContain("revise_text");
    expect(r.debug.path).toBe("direct");
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.bundle).toBeUndefined();
    expect(r.output.worked).toBe(true);
    expect(r.output.uncounted).toBe(true);
    expect(r.output.reason).toContain("If all the pumpkins are smashed, you lose.");
    expect(r.output.reason!.endsWith("Nothing was changed.")).toBe(true);
  });

  it("an edit that only renames someone passes", async () => {
    const renamed = clone(v2);
    const pip = renamed.npcs.find((n) => n.name === "Pip")!;
    pip.name = "Pippa";
    for (const d of renamed.dialogues) for (const n of d.nodes) n.text = n.text.replace(/\bPip\b/g, "Pippa");
    const t = await tellsTruth(v2, renamed);
    expect(t.stop).toBeUndefined();
    expect(t.untruths).toEqual([]);
  });

  it("end to end: a harmless line rewrite on version 2 is published", async () => {
    const pip = v2.dialogues.findIndex((d) => v2.npcs.some((n) => n.name === "Pip" && n.dialogue === d.id));
    const s = reviseSetup(v2, "Make Pip sound braver.", triageOut({ areas: ["text"], concerns: [v2.npcs.find((n) => n.name === "Pip")!.id] }), {
      revise_text: writeLines(v2, { [`dialogues[${pip}].nodes[2].text`]: "Big Jack, keep moving! I am right behind you. Survive 9 waves, then head on to Stag Hill." }),
    });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.output.outcome).toBe("published");
    expect(r.output.uncounted).toBeUndefined();
  });

  it("a stored game's own old promise does not block an edit of something else; rewriting that line and keeping it does", () => {
    // Version 1 carries one certain finding of its own (the Harvest Seed's description promises experience).
    const old = mechanicPromiseHits(v1).filter((h) => h.certain);
    expect(old.map((h) => [h.kind, h.path])).toEqual([["effect", "items[0].desc"]]);
    const goal = clone(v1);
    goal.text.goal = "Defeat the Autumn Moon Stag on Stag Hill.";
    expect(newUntruths(v1, goal)).toEqual([]);
    // The edit rewrote the line and the promise is still in it: now it is the edit's.
    const kept = clone(v1);
    kept.items[0]!.desc = `${kept.items[0]!.desc} Grab them fast.`;
    expect(newUntruths(v1, kept).map((f) => f.hit.path)).toEqual(["items[0].desc"]);
  });
});

describe("T2: a count the edit changed is carried to what still quotes the old one", () => {
  it("version 1 to version 2 (eight waves to nine): the wave-8 rule and the stale '8 waves' lines are fixed and each is listed", async () => {
    expect(v2.rules.find((r) => r.id === "wave_8_portal")!.n).toBe(8);
    const c = await carryCounts(v1, v2);
    expect(c.block).toBeUndefined();
    expect(c.spec.rules.find((r) => r.id === "wave_8_portal")!.n).toBe(9);
    expect(c.spec.meta.synopsis).toMatch(/Survive 9 waves/);
    expect(c.spec.text.intro[1]).toMatch(/survive 9 waves/);
    // No player-facing line still quotes the old count.
    expect(JSON.stringify({ s: c.spec.meta.synopsis, i: c.spec.text.intro, d: c.spec.dialogues, o: c.spec.objects.map((o) => o.text) })).not.toMatch(/\b8 waves\b/);
    expect(c.lines).toEqual(expect.arrayContaining([
      'What happened after wave 8, the old last wave, now happens after wave 9 ("The portal to Stag Hill is open. Step in to face the Stag").',
      "Changed the number of waves from 8 to 9 in the game's summary.",
      "Changed the number of waves from 8 to 9 in the intro.",
    ].map((l) => expect.stringContaining(l))));
    // Nothing else moved: the stored-but-unchanged parts are as the edit left them.
    const rest = (s: GameSpec) => ({ ...s, rules: [], meta: { ...s.meta, synopsis: "" }, text: { ...s.text, intro: [] } });
    expect(rest(c.spec)).toEqual(rest(v2));
    // And the whole gate publishes it (no new certain finding).
    const t = await tellsTruth(v1, v2);
    expect(t.stop).toBeUndefined();
    expect(t.lines).toEqual(c.lines);
  });

  it("a rule on a wave the game no longer has stops the edit, naming it", async () => {
    const fewer = clone(v1);
    fewer.regions.find((r) => r.waves)!.waves!.count = 3;
    const t = await tellsTruth(v1, fewer);
    expect(t.stop).toMatchObject({ outcome: "unsupported", uncounted: true });
    expect(t.stop!.reason).toMatch(/after wave 4 \("The field is dim now/);
    expect(t.stop!.reason).toMatch(/only 3 waves\. Nothing was changed\.$/);
  });

  it("review B1: a wave count the edit writes into a game that kept its count is corrected and listed", async () => {
    const wrote = clone(v1);
    wrote.text.intro[1] = "First, survive nine waves in the Pumpkin Patch. Hold your post there.";
    const c = await carryCounts(v1, wrote);
    expect(c.block).toBeUndefined();
    expect(c.spec.text.intro[1]).not.toMatch(/nine/i);
    expect(c.spec.text.intro[1]).toMatch(/\b(?:eight|8) waves\b/i);
    expect(c.lines).toEqual(["Corrected the number of waves in the intro to match the game."]);
    // Only that line moved.
    expect({ ...c.spec, text: { ...c.spec.text, intro: [] } }).toEqual({ ...wrote, text: { ...wrote.text, intro: [] } });
  });

  it("review B1, end to end on the direct path: \"Survive nine waves\" written into Straw Sentinel version 1 is published as eight and listed", async () => {
    const lines = { "text.intro[1]": "First, survive nine waves in the Pumpkin Patch. Hold your post there." };
    const s = reviseSetup(v1, "Rewrite the intro so it sounds braver.", triageOut({ areas: ["text"] }), { revise_text: writeLines(v1, lines) });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(s.models.calls).toContain("revise_text");
    expect(r.debug.path).toBe("direct");
    // The rule: corrected and listed, or stopped. Here verify can correct it, so it is published corrected.
    expect(r.output.outcome).toBe("published");
    const intro = r.output.bundle!.spec.text.intro[1]!;
    expect(intro).not.toMatch(/nine/i);
    expect(intro).toMatch(/\b(?:eight|8) waves\b/i);
    expect(r.output.changes).toContain("Corrected the number of waves in the intro to match the game.");
    // No published line states a wave count the game does not have.
    expect(JSON.stringify(r.output.bundle!.spec)).not.toMatch(/\bnine waves\b/i);
  });

  it("an edit that does not change the count changes nothing", async () => {
    const c = await carryCounts(v2, v3);
    expect(c.lines).toEqual([]);
    expect(c.spec).toBe(v3);
  });
});

describe("a line that says the game is lost, in a game that cannot be lost (the replay of the study's request)", () => {
  // What the stand-in model wrote on the replay, which was published: the sentence names nothing, so the detector is
  // not certain; but nothing in this game can end it in a loss.
  const promise = "Keep at least one pumpkin safe through all 9 waves. You lose if the beetles smash them all.";

  it("is a finding when the edit wrote it, and not when the game has a rule that loses", () => {
    const edited = clone(v2);
    edited.text.intro[1] = promise;
    const found = newUntruths(v2, edited);
    expect(found.map((f) => f.hit.path)).toEqual(["text.intro[1]"]);
    expect(found[0]!.reason).toBe('Your change would make the game say something it does not do: "You lose if the beetles smash them all." This game cannot be lost: when you fall, you start again from the last checkpoint. Nothing was changed.');
    const withRule = clone(edited);
    withRule.rules.push({ ...clone(withRule.rules[0]!), id: "all_smashed", do: [{ do: "lose" }] } as never);
    expect(newUntruths(v2, withRule)).toEqual([]);
    // Losing something is not losing the game.
    const hearts = clone(v2);
    hearts.text.intro[1] = "You lose 2 hearts when a beetle hits you.";
    expect(newUntruths(v2, hearts)).toEqual([]);
  });

  it("stops the edit through the whole path: nothing published, not counted", async () => {
    const s = reviseSetup(v2, "Rewrite the intro: the beetles attack the pumpkins, and I lose if all the pumpkins are smashed.", triageOut({ areas: ["text"] }), { revise_text: writeLines(v2, { "text.intro[1]": promise }) });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
    expect(r.output.reason).toMatch(/This game cannot be lost/);
  });
});
