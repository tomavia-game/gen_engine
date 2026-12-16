import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { REVISION_LIMITS, type GameSpec } from "@gen/spec";
import { readFileSync } from "node:fs";
import { diffSpecs } from "./diff";

/** The repository root, for the study's stored bundles. */
const ROOT = new URL("../../../../", import.meta.url);

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const top = FIXTURES.top_lanternfox!;
const side = FIXTURES.side_emberwake!;
const city = FIXTURES.open_saltmarrow!;
const edit = (spec: GameSpec, f: (s: GameSpec) => void): GameSpec => {
  const s = clone(spec);
  f(s);
  return s;
};

describe("diffSpecs: what a revision changed, in plain words", () => {
  it("says nothing when nothing a player could notice differs", () => {
    for (const spec of Object.values(FIXTURES)) expect(diffSpecs(spec, clone(spec))).toEqual([]);
    // Art picks and bookkeeping are not changes the creator asked for.
    const art = edit(top, (s) => {
      s.player.look.asset = "hero_fox_01";
      s.player.look.hue = 30;
      s.bosses[0]!.look.asset = "boss_x";
      s.look.titleCard = "gen:titlecard";
      s.brief.checklist[0]!.id = "c_other";
    });
    expect(diffSpecs(top, art)).toEqual([]);
  });

  it("names what was added, removed and renamed, by id, with natural names", () => {
    const after = edit(top, (s) => {
      s.enemies.push({ ...clone(s.enemies[0]!), id: "frost_bat", name: "Frost Bat" });
      s.items = s.items.filter((i) => i.id !== s.items[0]!.id);
      s.bosses[0]!.name = "Ink King";
    });
    const lines = diffSpecs(top, after);
    expect(lines).toContain("Added an enemy: the Frost Bat.");
    expect(lines.some((l) => l.startsWith("Removed ") && l.endsWith(`${top.items[0]!.name}.`))).toBe(true);
    expect(lines).toContain(`"${top.bosses[0]!.name}" is now called "Ink King".`);
  });

  it("names a place that is locked now, or open now, in plain words", () => {
    const open = edit(city, (s) => { for (const r of s.regions) for (const c of r.connections) if (c.to === "nightjar_tower") delete c.gate; });
    expect(diffSpecs(open, city)).toEqual(["The Nightjar Tower is locked now: the story opens it."]);
    expect(diffSpecs(city, open)).toEqual(["The Nightjar Tower is open from the start now."]);
    const keyed = edit(city, (s) => { for (const r of s.regions) for (const c of r.connections) if (c.to === "nightjar_tower") c.gate = { kind: "quest", ref: "m5_relays", n: 1 }; });
    expect(diffSpecs(open, keyed)[0]).toMatch(/^The Nightjar Tower is locked now: it opens when you finish "/);
  });

  it("says easier or harder in words, never numbers", () => {
    const softer = edit(top, (s) => {
      s.bosses[0]!.toughness = Math.max(1, s.bosses[0]!.toughness - 1);
      s.meta.difficulty = "relaxed";
      for (const e of s.enemies) e.power = Math.min(5, e.power + 1);
    });
    const lines = diffSpecs({ ...top, meta: { ...top.meta, difficulty: "standard" } }, softer);
    expect(lines.some((l) => /is easier to beat\.$/.test(l))).toBe(true);
    expect(lines).toContain("The whole game is easier now.");
    // Only their power moved: said as how hard they hit (dials.ts, "hit harder").
    expect(lines.some((l) => /enemies are harder to fight|is harder to fight|hits? harder now/.test(l))).toBe(true);
    // Counts of things may appear ("7 enemies are harder to fight"); amounts of change never do.
    for (const l of lines.filter((x) => /easier|harder/.test(x))) {
      expect(l, l).not.toMatch(/\b(tiers?|toughness|power|percent)\b|%|[+-]\d/);
      if (/ is (easier|harder)/.test(l)) expect(l, l).not.toMatch(/\d/);
    }
  });

  it("tells changed steps of a mission and the words of changed dialogue", () => {
    const m = city.quests.find((q) => q.mission?.kind === "story" && q.stages.length > 1)!;
    const after = edit(city, (s) => {
      const q = s.quests.find((x) => x.id === m.id)!;
      q.stages = q.stages.slice(0, 1);
      const d = s.dialogues[0]!;
      d.nodes[0]!.text = "Something new to say.";
    });
    const lines = diffSpecs(city, after);
    // Steps were only dropped: the one left is not called new (issue #200).
    expect(lines).toContain(`The mission "${m.title}" now has 1 step: ${m.stages[0]!.text.replace(/[.!]+$/, "")}.`);
    expect(lines.join(" ")).not.toMatch(/new steps/);
    expect(lines.some((l) => /^Rewrote what .+ says?/.test(l))).toBe(true);
  });

  it("names only the quest steps that changed (issue #200: the nine waves edit of the 2026-12-14 study)", () => {
    const dir = "docs/study/2026-12-14-b/data/pumpkin-watch/";
    const v1 = JSON.parse(readFileSync(new URL(`${dir}bundle.json`, ROOT), "utf8")).spec as GameSpec;
    const v2 = JSON.parse(readFileSync(new URL(`${dir}bundle-v2.json`, ROOT), "utf8")).spec as GameSpec;
    const lines = diffSpecs(v1, v2);
    expect(lines).toContain(`The quest "Guard the Pumpkin Patch" has a changed step: Survive 9 waves in the Pumpkin Patch.`);
    expect(lines.join(" ")).not.toMatch(/new steps|Reach Stag Hill through/);
    // A step added keeps the old ones out of the "new" list.
    const add = edit(v1, (s) => { s.quests[0]!.stages.push({ ...clone(s.quests[0]!.stages[0]!), text: "Light every lantern", objective: { ...s.quests[0]!.stages[0]!.objective, n: 2 } }); });
    expect(diffSpecs(v1, add)).toContain(`The quest "Guard the Pumpkin Patch" now has 4 steps, one of them new: Light every lantern.`);
  });

  it("tells look changes and keeps the most important lines first", () => {
    const after = edit(side, (s) => {
      s.meta.title = "Ember Rising";
      s.regions[0]!.palette = s.regions[0]!.palette === "dusk" ? "dawn" : "dusk";
      s.look.music.boss = s.look.music.boss === "tense" ? "epic" : "tense";
      s.bosses[0]!.look.tags = "a towering glass golem";
    });
    const lines = diffSpecs(side, after);
    expect(lines[0]).toBe('The game is now called "Ember Rising".');
    expect(lines.some((l) => l.startsWith("New colours for"))).toBe(true);
    expect(lines).toContain("New music.");
    expect(lines.some((l) => /looks different\.$/.test(l))).toBe(true);
  });

  it("stays short and deterministic however much changed", () => {
    const after = edit(city, (s) => {
      s.meta.title = "Another City";
      for (const r of s.regions) (r.name = `${r.name} Two`), (r.palette = "neon");
      for (const e of s.enemies) e.name = `${e.name} Prime`;
      for (const n of s.npcs) n.name = `${n.name} Junior`;
      for (const q of s.quests) q.stages = q.stages.slice(0, 1);
    });
    const a = diffSpecs(city, after);
    expect(a).toEqual(diffSpecs(city, after));
    expect(a.length).toBeLessThanOrEqual(12);
    for (const l of a) expect(l.length).toBeLessThanOrEqual(REVISION_LIMITS.changeChars);
    expect(a[0]).toBe('The game is now called "Another City".');
  });

  it("says one line per biased boss, in the bias's direction, and never puts an article before a person's name", () => {
    const boss = side.bosses[0]!;
    // Tiers say harder (a rebuild drift), the bias says easier: the bias is what the player feels.
    const after = edit(side, (s) => { s.bosses[0]!.toughness = Math.min(5, boss.toughness + 1); });
    const lines = diffSpecs(side, after, { bossFeel: { [boss.id]: "easier" } });
    expect(lines.filter((l) => l.includes("to beat"))).toHaveLength(1);
    expect(lines.join(" ")).toMatch(/easier to beat/);
    expect(lines.join(" ")).not.toMatch(/harder/);
    // A boss who is also a character of the game is a person: "Silas Crane", not "the Silas Crane".
    const person = edit(side, (s) => { s.bosses[0]!.name = "Silas Crane"; s.npcs[0]!.name = "Silas Crane"; });
    const harder = edit(person, (s) => { s.bosses[0]!.toughness = Math.min(5, boss.toughness + 1); });
    expect(diffSpecs(person, harder, { bossFeel: { [boss.id]: "harder" } })).toContain("Silas Crane is harder to beat.");
  });
});
