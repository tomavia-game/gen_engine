import { describe, expect, it } from "vitest";
import { TEST_PLAYER, TEST_PLAYER_NOTE, type Job } from "@gen/spec";
import { cleanLines, jobNotes, NOTE_GROUP_CAP, NOTE_SOURCES, NOTE_TOTAL_CAP, type NoteSource } from "./notes";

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
    expect(changes!.lines).toHaveLength(NOTE_GROUP_CAP);
    expect(changes!.lines.at(-1)).toBe("And 4 more changes like these.");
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
    expect(total).toBe(NOTE_TOTAL_CAP);
    expect(groups.map((g) => g.id)).toEqual(["changes", "revision", "reuse"]);
    expect(groups.map((g) => g.lines.length)).toEqual([NOTE_GROUP_CAP, NOTE_GROUP_CAP, NOTE_TOTAL_CAP - 2 * NOTE_GROUP_CAP]);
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
