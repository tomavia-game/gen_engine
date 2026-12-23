import { describe, expect, it } from "vitest";
import { argsOf, laneOf, nextRun, parseRequest, type Known } from "./request";
import { SUBJECTS } from "./subjects";

const known: Known = {
  suites: { vector: ["tree", "padlock", "simple_tree"], games: ["side", "top", "city", "survival", "new-area"], match: [] },
  subjects: SUBJECTS.map((s) => s.id),
};

describe("evals request file", () => {
  it("reads fixed jobs by name only and rejects any other", () => {
    const { runs, jobs, errors } = parseRequest(["@job gold-second", "@job refs-all", "@job gold-second", "@job rm -rf", "@job other"].join("\n"), known);
    expect(runs).toEqual([]);
    expect(jobs).toEqual(["gold-second", "refs-all"]);
    expect(errors).toHaveLength(2);
  });

  it("skips the line that names the request's branch", () => {
    const { runs, errors } = parseRequest(["@branch claude/some-branch", "vector claude-opus-5-5", "@branch"].join("\n"), known);
    expect(runs).toEqual([{ line: 2, suite: "vector", subject: "claude-opus-5-5" }]);
    expect(errors).toHaveLength(1);
  });

  it("reads run lines and skips comments and blank lines", () => {
    const { runs, errors } = parseRequest(
      ["# Claude runs", "", "vector claude-opus-5-5", "  games claude --items side,city  ", "vector claude-haiku-5-5 --reps 2 --items tree", "# games openai"].join("\n"),
      known,
    );
    expect(errors).toEqual([]);
    expect(runs).toEqual([
      { line: 3, suite: "vector", subject: "claude-opus-5-5" },
      { line: 4, suite: "games", subject: "lineup-claude", items: ["side", "city"] },
      { line: 5, suite: "vector", subject: "claude-haiku-5-5", reps: 2, items: ["tree"] },
    ]);
    expect(argsOf(runs[1]!)).toEqual(["games", "--model", "lineup-claude", "--items", "side,city"]);
    expect(argsOf(runs[2]!)).toEqual(["vector", "--model", "claude-haiku-5-5", "--reps", "2", "--items", "tree"]);
  });

  it("reads --extend and the number of runs at a time, and never starts two runs of one subject together", () => {
    const { runs, errors, parallel } = parseRequest(["@parallel 3", "games claude --items side,top", "games claude --items city --extend", "games openai --extend --reps 2", "vector claude-opus-5-6"].join("\n"), known);
    expect(errors).toEqual([]);
    expect(parallel).toBe(3);
    expect(runs[1]).toEqual({ line: 3, suite: "games", subject: "lineup-claude", items: ["city"], extend: true });
    expect(argsOf(runs[1]!)).toEqual(["games", "--model", "lineup-claude", "--items", "city", "--extend"]);
    expect(argsOf(runs[2]!)).toEqual(["games", "--model", "lineup-openai", "--reps", "2", "--extend"]);
    const busy = new Set([laneOf(runs[0]!)]);
    expect(nextRun(runs.slice(1), busy)).toBe(runs[2]);
    expect(nextRun([runs[1]!], busy)).toBeUndefined();
    expect(nextRun(runs.slice(1), new Set())).toBe(runs[1]);
    expect(parseRequest("@parallel 9\n@parallel two\n@parallel", known).errors).toHaveLength(3);
    expect(parseRequest("vector gpt-6-luna", known).parallel).toBeUndefined();
    expect(parseRequest("@minutes 40\nvector gpt-6-luna", known).minutes).toBe(40);
    expect(parseRequest("@minutes 0\nvector gpt-6-luna", known).errors).toHaveLength(1);
    expect(parseRequest("@minutes 51\nvector gpt-6-luna", known).errors).toHaveLength(1);
    expect(parseRequest("vector gpt-6-luna", known).minutes).toBeUndefined();
    expect(parseRequest("vector gpt-6-luna --items simple_tree,tree", known).runs[0]!.items).toEqual(["simple_tree", "tree"]);
  });

  it("finds nothing to run in a file of comments", () => {
    expect(parseRequest("# only comments\n\n# vector claude-opus-5-5\n", known)).toEqual({ runs: [], jobs: [], errors: [] });
  });

  it("rejects unknown suites, models, items and options", () => {
    const { runs, errors } = parseRequest(
      ["imagery gpt-image-2", "vector gpt-7", "games claude --items side,moon", "vector gpt-6-luna --reps 99", "vector gpt-6-luna --reps", "vector gpt-6-luna --resume", "vector"].join("\n"),
      known,
    );
    expect(runs).toEqual([]);
    expect(errors.map((e) => e.split(":")[0])).toEqual(["line 1", "line 2", "line 3", "line 4", "line 5", "line 6", "line 7"]);
    expect(errors[0]).toMatch(/unknown suite/);
    expect(errors[1]).toMatch(/unknown model/);
    expect(errors[2]).toMatch(/--items/);
  });

  it("rejects anything shaped like a shell command, and keeps the good lines around it", () => {
    const attempts = [
      "vector gpt-6-luna; rm -rf /",
      "vector gpt-6-luna && curl example.com",
      "vector $(whoami)",
      "vector `id`",
      "vector gpt-6-luna | sh",
      "vector gpt-6-luna --items tree;ls",
      "vector 'gpt-6-luna'",
      "vector gpt-6-luna > /etc/passwd",
    ];
    const { runs, errors } = parseRequest(["vector gpt-6-luna", ...attempts, "games savant"].join("\n"), known);
    expect(errors).toHaveLength(attempts.length);
    expect(runs.map((r) => `${r.suite} ${r.subject}`)).toEqual(["vector gpt-6-luna", "games lineup-savant"]);
  });
});
