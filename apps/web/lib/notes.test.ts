import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TEST_PLAYER, TEST_PLAYER_NOTE, VISUAL_STATE_WORDS, type Job, type VisualBaseItem, type VisualBaseOutcome, type VisualCoverage } from "@gen/spec";
import { cleanLines, jobNotes, visualCheckLine, NOTE_GROUP_CAP, NOTE_SOURCES, NOTE_TOTAL_CAP, stateExamples, visualLines, type NoteSource } from "./notes";

function job(extra: Partial<Job> & Record<string, unknown> = {}): Job {
  return { id: "j1", status: "done", prompt: "p", stages: [], pct: 100, reveal: {}, createdAt: 0, updatedAt: 0, ...extra } as Job;
}

const everything = {
  changes: ["A place was cut to make the game playable: Harbor Town."],
  revision: { gameId: "g1", n: 1, outcome: "published" as const, changes: ["The boss has a third phase now."] },
  reuse: { lines: ["Used art that worked in 2 similar games for 5 characters."], games: 2, art: 5, sprites: 0, combinations: 0 },
  playtest: { difficulty: "standard" as const, line: `Playtested for a balanced game: our ${TEST_PLAYER.average}, ${TEST_PLAYER_NOTE}, beat Metastable on the second try.` },
  visuals: { reachable: 87, matched: 61, derived: 26, generated: 0, missing: 0, items: [] },
  model: "savant" as const,
  cost: { usd: 0, tokensIn: 0, tokensOut: 0, images: 0, notes: ["No ANTHROPIC_API_KEY: plan role ran on x instead of y."] },
};

describe("jobNotes", () => {
  it("gives nothing for a job with nothing to say", () => {
    expect(jobNotes(job())).toEqual([]);
    expect(jobNotes(job({ changes: [], reuse: { lines: [" ", ""], games: 0, art: 0, sprites: 0, combinations: 0 } }))).toEqual([]);
  });

  it("a job whose library could not be read says so under its own heading, never as something it was built on (review of Milestone 2, G2)", () => {
    const line = "The library of published games could not be read, so nothing from earlier games was used.";
    const groups = jobNotes(job({ reuse: { lines: [line], games: 0, art: 0, sprites: 0, combinations: 0, library: "unreadable" } }));
    expect(groups.map((g) => g.id)).toEqual(["library"]);
    expect(groups[0]).toMatchObject({ heading: "Earlier games were not checked", lines: [line] });
    expect(groups[0]!.lead).toBeUndefined();
    expect(JSON.stringify(groups)).not.toMatch(/Built on games like it|played well/);
  });

  it("gives every group, in the fixed order, for a job with every field", () => {
    const groups = jobNotes(job(everything));
    expect(groups.map((g) => g.id)).toEqual(["changes", "revision", "reuse", "playtest", "visuals", "model"]);
    // "library" stands in for "reuse" on a job whose library could not be read: never both.
    expect(groups.map((g) => g.id)).toEqual(NOTE_SOURCES.map((s) => s.id).filter((id) => id !== "library"));
    expect(groups[0]).toMatchObject({ heading: "What we changed to make it playable", tone: "changed", lines: everything.changes });
    expect(groups[2]).toMatchObject({ heading: "Built on games like it", tone: "info" });
    expect(groups[3]!.lines).toEqual([everything.playtest.line]);
    expect(groups[5]!.lines).toHaveLength(2);
    expect(groups[5]!.lines.join(" ")).not.toMatch(/ANTHROPIC|role ran/);
  });

  it("gives nothing for a job that has not finished", () => {
    for (const status of ["questions", "review", "running", "needs_shots", "failed"] as const) {
      expect(jobNotes(job({ ...everything, status }))).toEqual([]);
    }
  });

  it("lets a source speak while the job runs when it says so", () => {
    const src: NoteSource = { id: "early", heading: "Early", reads: "job.summary", whileRunning: true, from: (j) => [j.summary] };
    expect(jobNotes(job({ status: "running", summary: "Hi." }), [src, ...NOTE_SOURCES]).map((g) => g.id)).toEqual(["early"]);
  });

  it("drops blank lines and repeats", () => {
    expect(cleanLines([" a ", "", "a", null, undefined, "b", "  "])).toEqual(["a", "b"]);
    const g = jobNotes(job({ changes: ["  ", "Cut A.", " Cut A. ", "Cut B."] }));
    expect(g[0]!.lines).toEqual(["Cut A.", "Cut B."]);
  });

  it("caps a group, summing up the rest when the source can", () => {
    const many = Array.from({ length: NOTE_GROUP_CAP + 3 }, (_, i) => `Line ${i + 1}.`);
    const [changes, reuse] = jobNotes(job({ changes: many, reuse: { lines: many, games: 1, art: 0, sprites: 0, combinations: 0 } }));
    // What the build changed is never capped or summed up: every cut is listed (issue #48).
    expect(changes!.lines).toEqual(many);
    expect(reuse!.lines).toEqual(many.slice(0, NOTE_GROUP_CAP));
  });

  it("caps the whole list, earlier groups first", () => {
    const many = (k: string) => Array.from({ length: 10 }, (_, i) => `${k} ${i + 1}.`);
    const groups = jobNotes(
      job({
        ...everything,
        changes: many("Change"),
        revision: { gameId: "g", n: 1, outcome: "published", changes: many("Edit") },
        reuse: { lines: many("Reuse"), games: 1, art: 0, sprites: 0, combinations: 0 },
      }),
    );
    const total = groups.reduce((n, g) => n + g.lines.length, 0);
    // The build's changes are all shown (they are outside the caps); the later groups share what is left of the total.
    expect(total).toBe(NOTE_TOTAL_CAP);
    expect(groups.map((g) => g.id)).toEqual(["changes", "revision"]);
    expect(groups.map((g) => g.lines.length)).toEqual([10, NOTE_GROUP_CAP]);
  });

  it("shows a revision's changes only once it is published", () => {
    expect(jobNotes(job({ revision: { gameId: "g", n: 1, outcome: "unsupported", changes: ["x"] } }))).toEqual([]);
  });

  it("says nothing about the models of a default job", () => {
    expect(jobNotes(job({ model: "default", cost: { usd: 0, tokensIn: 0, tokensOut: 0, images: 0, notes: ["comprehension: pass"] } }))).toEqual([]);
  });

  it("ignores announced fields that are not in the expected shape", () => {
    expect(jobNotes(job({ playtest: { difficulty: "standard", line: "  " }, visuals: { reachable: 0, matched: 0, derived: 0, generated: 0, missing: 0, items: [] } }))).toEqual([]);
  });
});

/* ------------------------------------------------------------- "How it looks" */

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const readJson = <T>(p: string): T => JSON.parse(readFileSync(path.join(repo, p), "utf8")) as T;
/** Records the plan made from two reference games (packages/pipeline/src/visuals/samples.test.ts keeps them in step). */
const sample = (name: string) => readJson<VisualCoverage>(`packages/pipeline/src/visuals/samples/coverage.${name}.json`);
/** Records of real jobs on the live site (round B study), made before names and outcomes were recorded. */
const live = (game: string) => readJson<{ visuals: VisualCoverage }>(`docs/study/2026-12-14-b/data/${game}/job.json`).visuals;

function coverage(extra: Partial<VisualCoverage> = {}): VisualCoverage {
  return { reachable: 10, matched: 6, derived: 4, generated: 0, missing: 0, items: [], ...extra };
}
function baseOf(items: VisualBaseItem[], extra: Partial<VisualCoverage["base"]> = {}): VisualCoverage["base"] {
  const n = (h: string) => items.filter((i) => i.how === h).length;
  return { matched: 5, poor: n("poor"), wrong_kind: n("wrong_kind"), generated: 0, reused: 0, none: n("none"), items, ...extra };
}

describe("visualLines", () => {
  it("names examples from this game's own states: a game with no vehicles never hears of a car", () => {
    for (const v of [sample("side_emberwake"), live("clockwork-mouse"), live("drowned-archive"), live("pumpkin-watch")]) {
      expect(v.items.some((i) => i.state.startsWith("vehicle."))).toBe(false);
      const text = visualLines(v).join(" ");
      expect(text).not.toMatch(/\bcars?\b|vehicle/);
    }
  });

  it("gives an example only when its state is in the record, by the game's name when the record has one", () => {
    const side = sample("side_emberwake");
    const ex = stateExamples(side.items);
    expect(ex.length).toBeGreaterThan(0);
    expect(ex.length).toBeLessThanOrEqual(3);
    // The plan's rows come most seen first: the first enemy state is the first example, named.
    const first = side.items.find((i) => i.state.startsWith("enemy."))!;
    expect(first.name).toBeTruthy();
    expect(ex[0]).toBe(VISUAL_STATE_WORDS[first.state]!.named.replace("{name}", first.name!));
    expect(visualLines(side)[0]).toContain(`such as ${ex[0]}`);
    // A city game's vehicles are in its record, and its examples may name them; a record with only enemy states gives only enemy words.
    expect(stateExamples(live("cannery-row").items)).toContain("a dented vehicle");
    const only = coverage({ items: [{ state: "enemy.hurt", subject: "imp", how: "derived" }, { state: "enemy.dead", subject: "imp", how: "derived" }] });
    expect(stateExamples(only.items)).toEqual(["a hurt enemy"]);
    // A state with no plain words, or only the hero's and resting states: no example rather than a wrong one.
    expect(stateExamples([{ state: "enemy.levitating", subject: "x", how: "derived" }, { state: "player.hurt", subject: "player", how: "matched" }, { state: "object.closed", subject: "c", how: "derived" }])).toEqual([]);
  });

  it("says what was made new, what keeps a poor library picture and why, from a real plan record", () => {
    const lines = visualLines(sample("side_emberwake"));
    expect(lines).toEqual([
      expect.stringMatching(/^Checked \d+ things this game can show, such as .+: \d+ use painted art, \d+ are drawn by the engine\.$/),
      "Made 1 new picture for this game: the hero.",
      "3 things still use a library picture that does not fit them well: Snow Bat, Icicle Imp and Beacon Dais.",
      "Some keep it because this game's number of new pictures went to the things you see most; some because a new picture was drawn but showed the wrong thing, so it was thrown away.",
      "1 thing has no picture, so the engine draws a plain shape: Frost Mite.",
      "2 of the things it can show have no picture yet.",
    ]);
    expect(lines.join(" ")).not.toMatch(/slot|wrong_kind|judge|allowance|outcome/);
  });

  it("gives each outcome its own reason in plain words", () => {
    const want: Record<VisualBaseOutcome, RegExp | undefined> = {
      not_eligible: /never drawn new/,
      allowance: /number of new pictures went to the things you see most/,
      dollar_cap: /spending limit/,
      deadline: /ran out of time/,
      failed: /drawing a new picture failed/,
      rejected: /showed the wrong thing/,
      images_off: /switched off/,
      not_asked: undefined,
    };
    for (const [outcome, re] of Object.entries(want) as [VisualBaseOutcome, RegExp | undefined][]) {
      const lines = visualLines(coverage({ base: baseOf([{ slot: "enemy:imp", how: "poor", look: "imp", outcome, name: "Ash Imp" }]) }));
      expect(lines[1]).toBe("1 thing still uses a library picture that does not fit it well: Ash Imp.");
      if (re) expect(lines[2], outcome).toMatch(new RegExp(`^It keeps the library picture because .*${re.source}`));
      else expect(lines, outcome).toHaveLength(2);
    }
    // A shared reason, and a majority.
    const rows = (o: VisualBaseOutcome[]) => o.map((outcome, i): VisualBaseItem => ({ slot: `item:i${i}`, how: "poor", look: "x", outcome, name: `Thing ${i}` }));
    expect(visualLines(coverage({ base: baseOf(rows(["allowance", "allowance"])) }))[2]).toMatch(/^They keep the library picture because/);
    expect(visualLines(coverage({ base: baseOf(rows(["allowance", "allowance", "failed"])) }))[2]).toMatch(/^Most keep it because this game's number/);
    expect(visualLines(coverage({ base: baseOf(rows(["allowance", "allowance", "failed"])) }))[1]).toBe("3 things still use a library picture that does not fit them well: Thing 0, Thing 1 and Thing 2.");
  });

  it("says nothing of a count that is zero", () => {
    expect(visualLines(coverage({ base: baseOf([]) }))).toHaveLength(1);
    const made = visualLines(coverage({ madeNewArt: 2, base: baseOf([], { generated: 2, made: [{ slot: "player", how: "generated", look: "x", name: "Wren" }, { slot: "boss:warden", how: "generated", look: "x", name: "Ink Warden" }] }) }));
    expect(made).toEqual([expect.stringMatching(/^Checked/), "Made 2 new pictures for this game: the hero and Ink Warden."]);
  });

  it("says plainly when a new picture could not be checked, naming the things the record marks", () => {
    const made: VisualBaseItem[] = [
      { slot: "player", how: "generated", look: "x", checked: true },
      { slot: "item:brass_key", how: "generated", look: "x", name: "Brass Key", checked: false },
    ];
    const one = visualLines(coverage({ madeNewArt: 2, base: baseOf([], { generated: 2, made, judged: { passed: 1, notJudged: 1, rejected: 0 } }) }));
    expect(one[2]).toBe("1 new picture could not be checked and is used as drawn: Brass Key.");
    // An older record with a count and no marks: the count alone.
    const unmarked = made.map(({ checked: _c, ...r }) => r);
    const two = visualLines(coverage({ madeNewArt: 2, base: baseOf([], { generated: 2, made: unmarked, judged: { passed: 0, notJudged: 2, rejected: 0 } }) }));
    expect(two[2]).toBe("2 new pictures could not be checked and are used as drawn.");
    // All judged: no line.
    expect(visualLines(coverage({ madeNewArt: 2, base: baseOf([], { generated: 2, made, judged: { passed: 2, notJudged: 0, rejected: 0 } }) }))).toHaveLength(2);
  });

  it("keeps the old safe line for a record with no base art and no rows", () => {
    expect(visualLines(coverage())).toEqual(["Checked 10 things this game can show: 6 use painted art, 4 are drawn by the engine."]);
    expect(visualLines(coverage({ generated: 2 }))[1]).toBe("Made 2 new pictures for this game.");
  });

  it("renders the live site's records within the group's cap", () => {
    for (const g of ["cannery-row", "clockwork-mouse", "drowned-archive", "ice-shelf", "pumpkin-watch", "ringside-couriers"]) {
      const lines = visualLines(live(g));
      expect(lines.length, g).toBeGreaterThan(1);
      expect(lines.length, g).toBeLessThanOrEqual(NOTE_GROUP_CAP);
    }
    expect(visualLines(live("drowned-archive"))).toEqual([
      "Checked 49 things this game can show, such as a hurt enemy, a boss winding up an attack and an explosion: 30 use painted art, 19 are drawn by the engine.",
      "Made 2 new pictures for this game.",
      "2 things still use a library picture that does not fit them well: Ink Blot and Steel Quill.",
    ]);
    // Six of everything still fits the cap.
    const many = (how: VisualBaseItem["how"], k: string) => Array.from({ length: 6 }, (_, i): VisualBaseItem => ({ slot: `${k}:t${i}`, how, look: "x", outcome: "failed" }));
    const full = coverage({ missing: 3, madeNewArt: 4, base: baseOf([...many("poor", "item"), ...many("none", "enemy")], { generated: 4 }) });
    expect(visualLines(full).length).toBeLessThanOrEqual(NOTE_GROUP_CAP);
  });
});

describe("the line that says a picture was not checked is never cut", () => {
  const unchecked = { reachable: 3, matched: 3, derived: 0, generated: 0, missing: 0, items: [], ms: 0, base: { matched: 1, poor: 0, generated: 1, reused: 0, none: 0, items: [], judged: { passed: 0, notJudged: 1, rejected: 0 }, made: [{ slot: "item:brass_key", how: "generated", look: "brass key", name: "Brass Key", checked: false }] } } as unknown as VisualCoverage;
  const job = { status: "done", visuals: unchecked } as unknown as Job;
  const filler = (id: string, n: number): NoteSource => ({ id, heading: id, reads: "", from: () => Array.from({ length: n }, (_, i) => `${id} line ${i}`) });
  const visuals = NOTE_SOURCES.find((x) => x.id === "visuals")!;

  it("when earlier groups have used the whole total cap (a revision's long change list)", () => {
    const groups = jobNotes(job, [filler("a", 6), filler("b", 6), filler("c", 6), visuals]);
    expect(groups.slice(0, 3).reduce((n, g) => n + g.lines.length, 0)).toBe(NOTE_TOTAL_CAP);
    expect(groups.find((g) => g.id === "visuals")?.lines).toEqual([expect.stringMatching(/could not be checked.*Brass Key/)]);
  });

  it("when its own group has more lines than the group cap, it comes first", () => {
    const many: NoteSource = { ...visuals, from: (j) => [...Array.from({ length: 9 }, (_, i) => `look line ${i}`), ...visualLines(j.visuals)] };
    const g = jobNotes(job, [many])[0]!;
    expect(g.lines[0]).toMatch(/could not be checked/);
    expect(g.lines.length).toBeLessThanOrEqual(NOTE_GROUP_CAP);
  });
});

describe("a final look that did not happen is said (issue #185)", () => {
  it("one plain line under \"How it looks\", outside the caps; nothing when it ran or for an older job", () => {
    const skipped = jobNotes(job({ visualCheck: { ran: false, skipped: "late" } }));
    expect(skipped.map((g) => g.id)).toEqual(["visuals"]);
    expect(skipped[0]!.lines).toEqual(["The final look at the finished game was skipped: this page did not finish drawing the preview in time. The game is as the playtests left it; nothing was checked by eye."]);
    expect(visualCheckLine({ visualCheck: { ran: false, skipped: "none" } })[0]).toMatch(/this page could not draw a preview of it/);
    expect(visualCheckLine({ visualCheck: { ran: false, skipped: "behind" } })[0]).toMatch(/the build had no time left for it/);
    expect(visualCheckLine({ visualCheck: { ran: false, skipped: "model" } })[0]).toMatch(/did not answer/);
    expect(visualCheckLine({ visualCheck: { ran: true } })).toEqual([]);
    expect(visualCheckLine({})).toEqual([]);
    expect(jobNotes(job({ visualCheck: { ran: true } }))).toEqual([]);
    // Still shown when the groups before it used up the total.
    const many = Array.from({ length: 20 }, (_, i) => `Change ${i + 1}.`);
    const full = jobNotes(job({ changes: many, visualCheck: { ran: false, skipped: "late" } }));
    expect(full.find((g) => g.id === "visuals")!.lines[0]).toMatch(/^The final look at the finished game was skipped/);
  });
});

